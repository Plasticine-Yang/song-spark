import { clampRecordingOffsetMs } from '../domain/persistence';
import type { EngineStatus } from './DualStemAudioEngine';
import { getAudioEngine } from './engineInstance';
import type { LoopConfig } from './loopMath';

export const RECORDING_MIME_CANDIDATES = [
  'audio/mp4',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
] as const;

export type SelfCheckPlaybackMode = 'original' | 'recording' | 'overlay';

export type SelfCheckRecorderStatus =
  | 'idle'
  | 'recording'
  | 'decoding'
  | 'ready'
  | 'playing'
  | 'error';

export type SelfCheckErrorKind =
  | 'insecure-context'
  | 'unsupported'
  | 'permission-denied'
  | 'device-error'
  | 'decode-error';

export interface RecordingRange {
  startSec: number;
  endSec: number;
}

export interface SelfCheckRecorderSnapshot {
  status: SelfCheckRecorderStatus;
  hasRecording: boolean;
  durationSec: number;
  mimeType: string | null;
  playbackMode: SelfCheckPlaybackMode;
  range: RecordingRange | null;
  errorMessage: string | null;
  errorKind: SelfCheckErrorKind | null;
  audioSessionSwitched: boolean;
}

export interface AudioSessionLike {
  type: string;
}

export interface MediaDevicesLike {
  getUserMedia: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
}

export interface AudioEngineLike {
  getAudioContext: () => AudioContext | null;
  registerExclusiveAudio: (channelId: string, onStop: () => void) => () => void;
  claimAudioFocus: (channelId: string) => void;
  play: (offsetSec?: number) => Promise<void>;
  pause: () => void;
  setLoop: (loop: LoopConfig) => void;
  getSnapshot: () => { status: EngineStatus; isPlaying: boolean; loop?: LoopConfig };
}

export interface SelfCheckRecorderDeps {
  audioEngine?: AudioEngineLike;
  getMediaDevices?: () => MediaDevicesLike | undefined;
  getIsSecureContext?: () => boolean;
  getAudioSession?: () => AudioSessionLike | undefined;
  isTypeSupported?: (mimeType: string) => boolean;
  createMediaRecorder?: (stream: MediaStream, options?: MediaRecorderOptions) => MediaRecorder;
  createFallbackAudioContext?: () => AudioContext;
}

export interface StartRecordingOptions {
  headphoneMode: boolean;
  range?: RecordingRange;
  monitorOriginal?: boolean;
}

export interface PlayOptions {
  offsetMs?: number;
}

type SnapshotListener = (snapshot: SelfCheckRecorderSnapshot) => void;

const EXCLUSIVE_CHANNEL_ID = 'self-check';

export function pickSupportedRecordingMimeType(
  isTypeSupported?: (mimeType: string) => boolean,
): string | undefined {
  if (typeof isTypeSupported !== 'function') {
    return undefined;
  }
  for (const candidate of RECORDING_MIME_CANDIDATES) {
    try {
      if (isTypeSupported(candidate)) {
        return candidate;
      }
    } catch {
      // Skip candidates that throw in older browsers
    }
  }
  return undefined;
}

export function getRecordingAudioConstraints(headphoneMode: boolean): MediaStreamConstraints {
  const enableProcessing = !headphoneMode;
  return {
    audio: {
      echoCancellation: enableProcessing,
      noiseSuppression: enableProcessing,
      autoGainControl: enableProcessing,
    },
  };
}

function defaultIsSecureContext(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  if (window.isSecureContext) {
    return true;
  }
  const host = window.location?.hostname ?? '';
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

function defaultGetAudioSession(): AudioSessionLike | undefined {
  if (typeof navigator === 'undefined') {
    return undefined;
  }
  return (navigator as Navigator & { audioSession?: AudioSessionLike }).audioSession;
}

function defaultCreateFallbackAudioContext(): AudioContext {
  const AudioCtx =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('当前浏览器不支持 Web Audio API。');
  }
  return new AudioCtx();
}

function mapMediaError(err: unknown): { kind: SelfCheckErrorKind; message: string } {
  const name = err instanceof Error || (typeof err === 'object' && err !== null && 'name' in err)
    ? String((err as { name?: unknown }).name ?? '')
    : '';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return {
      kind: 'permission-denied',
      message: '麦克风权限被拒绝。请在浏览器地址栏或系统设置中允许访问麦克风后重试。',
    };
  }
  if (
    name === 'NotFoundError' ||
    name === 'DevicesNotFoundError' ||
    name === 'NotReadableError' ||
    name === 'TrackStartError' ||
    name === 'OverconstrainedError'
  ) {
    return {
      kind: 'device-error',
      message: '未能打开麦克风设备，请确认设备已连接且未被其他应用占用后重试。',
    };
  }
  return {
    kind: 'device-error',
    message: err instanceof Error && err.message ? `录音启动失败：${err.message}` : '录音启动失败，请检查麦克风后重试。',
  };
}

function readBlobArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') {
    return blob.arrayBuffer();
  }
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read blob as ArrayBuffer'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('FileReader error'));
    reader.readAsArrayBuffer(blob);
  });
}

export class SelfCheckRecorder {
  private readonly deps: SelfCheckRecorderDeps;
  private readonly audioEngine: AudioEngineLike;
  private readonly unregisterExclusive: () => void;
  private readonly listeners = new Set<SnapshotListener>();

  private ownedFallbackCtx: AudioContext | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private recordedChunks: Blob[] = [];
  private recordedBuffer: AudioBuffer | null = null;
  private playbackSource: AudioBufferSourceNode | null = null;
  private stopPromiseResolver: (() => void) | null = null;
  private discardOnStop = false;
  private suppressExternalStop = false;
  private savedLoopConfig: LoopConfig | null = null;

  private status: SelfCheckRecorderStatus = 'idle';
  private durationSec = 0;
  private mimeType: string | null = null;
  private playbackMode: SelfCheckPlaybackMode = 'recording';
  private range: RecordingRange | null = null;
  private errorMessage: string | null = null;
  private errorKind: SelfCheckErrorKind | null = null;
  private audioSessionSwitched = false;

  constructor(deps: SelfCheckRecorderDeps = {}) {
    this.deps = deps;
    this.audioEngine = deps.audioEngine ?? getAudioEngine();
    this.unregisterExclusive = this.audioEngine.registerExclusiveAudio(
      EXCLUSIVE_CHANNEL_ID,
      () => {
        if (this.suppressExternalStop) {
          return;
        }
        this.stopPlayback();
      },
    );
  }

  getSnapshot(): SelfCheckRecorderSnapshot {
    return {
      status: this.status,
      hasRecording: this.recordedBuffer !== null,
      durationSec: this.durationSec,
      mimeType: this.mimeType,
      playbackMode: this.playbackMode,
      range: this.range ? { ...this.range } : null,
      errorMessage: this.errorMessage,
      errorKind: this.errorKind,
      audioSessionSwitched: this.audioSessionSwitched,
    };
  }

  /**
   * Read-only accessor for the in-memory decoded recording buffer.
   * Never persisted to localStorage, IndexedDB, or uploaded anywhere.
   */
  getRecordedBuffer(): AudioBuffer | null {
    return this.recordedBuffer;
  }

  subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  private getOrCreateAudioContext(): AudioContext {
    const engineCtx = this.audioEngine.getAudioContext();
    if (engineCtx) {
      return engineCtx;
    }
    if (!this.ownedFallbackCtx) {
      const factory = this.deps.createFallbackAudioContext ?? defaultCreateFallbackAudioContext;
      this.ownedFallbackCtx = factory();
    }
    return this.ownedFallbackCtx;
  }

  private switchAudioSessionToPlayAndRecord(): void {
    const getSession = this.deps.getAudioSession ?? defaultGetAudioSession;
    const session = getSession();
    if (!session || typeof session.type !== 'string') {
      this.audioSessionSwitched = false;
      return;
    }
    try {
      session.type = 'play-and-record';
      this.audioSessionSwitched = true;
    } catch {
      this.audioSessionSwitched = false;
    }
  }

  private restoreAudioSessionToPlayback(): void {
    if (!this.audioSessionSwitched) {
      return;
    }
    const getSession = this.deps.getAudioSession ?? defaultGetAudioSession;
    const session = getSession();
    if (session && typeof session.type === 'string') {
      try {
        session.type = 'playback';
      } catch {
        // Ignore read-only or unsupported audioSession transitions
      }
    }
    this.audioSessionSwitched = false;
  }

  private releaseMediaStream(): void {
    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore track stop failures
        }
      }
      this.mediaStream = null;
    }
  }

  private setError(kind: SelfCheckErrorKind, message: string): void {
    this.errorKind = kind;
    this.errorMessage = message;
    this.status = 'error';
    this.emit();
  }

  private restoreSavedLoop(): void {
    if (!this.savedLoopConfig) {
      return;
    }
    const previous = this.savedLoopConfig;
    this.savedLoopConfig = null;
    this.audioEngine.setLoop({ ...previous });
  }

  private async playEngineManaged(offsetSec: number | undefined, range: RecordingRange | null): Promise<void> {
    const snapshot = this.audioEngine.getSnapshot();
    if (snapshot.status !== 'ready' && snapshot.status !== 'degraded') {
      return;
    }
    if (range) {
      if (this.savedLoopConfig === null && snapshot.loop) {
        this.savedLoopConfig = { ...snapshot.loop };
      }
      this.audioEngine.setLoop({ mode: 'ab', startSec: range.startSec, endSec: range.endSec });
    }
    this.suppressExternalStop = true;
    try {
      await this.audioEngine.play(offsetSec);
    } finally {
      this.suppressExternalStop = false;
    }
  }

  async startRecording(options: StartRecordingOptions): Promise<boolean> {
    this.stopPlayback();

    const isSecure = (this.deps.getIsSecureContext ?? defaultIsSecureContext)();
    if (!isSecure) {
      this.setError(
        'insecure-context',
        '当前页面非安全上下文（需 HTTPS 或 localhost），浏览器禁止开启麦克风。请切换到安全连接后重试。',
      );
      return false;
    }

    const mediaDevices = (this.deps.getMediaDevices ?? (() => navigator.mediaDevices))();
    const hasCustomRecorder = typeof this.deps.createMediaRecorder === 'function';
    if (!mediaDevices?.getUserMedia || (!hasCustomRecorder && typeof MediaRecorder === 'undefined')) {
      this.setError(
        'unsupported',
        '当前浏览器不支持本地自查录音（MediaRecorder API 不可用）。',
      );
      return false;
    }

    // Stop TTS or any other exclusive audio channel before capturing mic input
    this.audioEngine.claimAudioFocus(EXCLUSIVE_CHANNEL_ID);
    this.switchAudioSessionToPlayAndRecord();

    let stream: MediaStream;
    try {
      const constraints = getRecordingAudioConstraints(options.headphoneMode);
      stream = await mediaDevices.getUserMedia(constraints);
    } catch (err) {
      this.restoreAudioSessionToPlayback();
      const mapped = mapMediaError(err);
      this.setError(mapped.kind, mapped.message);
      return false;
    }

    this.mediaStream = stream;
    this.recordedChunks = [];
    this.discardOnStop = false;
    this.errorMessage = null;
    this.errorKind = null;
    this.range = options.range ? { ...options.range } : null;

    const isTypeSupported =
      this.deps.isTypeSupported ??
      ((mime: string) =>
        typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function'
          ? MediaRecorder.isTypeSupported(mime)
          : false);
    const chosenMime = pickSupportedRecordingMimeType(isTypeSupported);
    const recorderOptions: MediaRecorderOptions | undefined = chosenMime
      ? { mimeType: chosenMime }
      : undefined;

    let recorder: MediaRecorder;
    try {
      recorder = this.deps.createMediaRecorder
        ? this.deps.createMediaRecorder(stream, recorderOptions)
        : new MediaRecorder(stream, recorderOptions);
    } catch (err) {
      this.releaseMediaStream();
      this.restoreAudioSessionToPlayback();
      const mapped = mapMediaError(err);
      this.setError(mapped.kind, mapped.message);
      return false;
    }

    this.mediaRecorder = recorder;
    this.mimeType = chosenMime ?? (recorder.mimeType || null);

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) {
        this.recordedChunks.push(event.data);
      }
    };

    recorder.onerror = () => {
      this.releaseMediaStream();
      this.restoreAudioSessionToPlayback();
      this.mediaRecorder = null;
      this.setError('device-error', '录音过程中发生设备异常，请重试。');
      const resolve = this.stopPromiseResolver;
      this.stopPromiseResolver = null;
      resolve?.();
    };

    recorder.onstop = () => {
      void this.handleRecorderStop(chosenMime ?? (recorder.mimeType || undefined));
    };

    try {
      recorder.start();
    } catch (err) {
      this.releaseMediaStream();
      this.restoreAudioSessionToPlayback();
      this.mediaRecorder = null;
      const mapped = mapMediaError(err);
      this.setError(mapped.kind, mapped.message);
      return false;
    }

    this.status = 'recording';
    this.emit();

    if (options.monitorOriginal && this.range) {
      await this.playEngineManaged(this.range.startSec, this.range);
    }

    return true;
  }

  private async handleRecorderStop(blobMimeType: string | undefined): Promise<void> {
    this.releaseMediaStream();
    this.restoreAudioSessionToPlayback();
    this.restoreSavedLoop();
    this.mediaRecorder = null;

    const shouldDiscard = this.discardOnStop;
    this.discardOnStop = false;
    const chunks = this.recordedChunks;
    this.recordedChunks = [];

    if (shouldDiscard) {
      this.finishStopPromise();
      return;
    }

    if (chunks.length === 0) {
      this.setError('decode-error', '未采集到有效音频，请再试一次并确认麦克风音量正常。');
      this.finishStopPromise();
      return;
    }

    this.status = 'decoding';
    this.emit();

    try {
      const blob = new Blob(chunks, blobMimeType ? { type: blobMimeType } : undefined);
      const arrayBuffer = await readBlobArrayBuffer(blob);
      const ctx = this.getOrCreateAudioContext();
      const decoded = await ctx.decodeAudioData(arrayBuffer);
      this.recordedBuffer = decoded;
      this.durationSec = Number.isFinite(decoded.duration) ? decoded.duration : 0;
      this.status = 'ready';
      this.errorMessage = null;
      this.errorKind = null;
      this.emit();
    } catch {
      this.setError('decode-error', '录音解码失败，请切换环境或重新录制一次。');
    } finally {
      this.finishStopPromise();
    }
  }

  private finishStopPromise(): void {
    const resolve = this.stopPromiseResolver;
    this.stopPromiseResolver = null;
    resolve?.();
  }

  async stopRecording(): Promise<void> {
    if (!this.mediaRecorder) {
      this.releaseMediaStream();
      this.restoreAudioSessionToPlayback();
      this.restoreSavedLoop();
      return;
    }

    if (this.audioEngine.getSnapshot().isPlaying) {
      this.audioEngine.pause();
    }
    this.restoreSavedLoop();

    const done = new Promise<void>((resolve) => {
      this.stopPromiseResolver = resolve;
    });

    try {
      if (this.mediaRecorder.state !== 'inactive') {
        this.mediaRecorder.stop();
      } else {
        this.finishStopPromise();
      }
    } catch {
      this.releaseMediaStream();
      this.restoreAudioSessionToPlayback();
      this.mediaRecorder = null;
      this.finishStopPromise();
    }

    await done;
  }

  setPlaybackMode(mode: SelfCheckPlaybackMode): void {
    if (this.playbackMode === mode) {
      return;
    }
    this.playbackMode = mode;
    this.emit();
  }

  private stopRecordingSource(): void {
    if (this.playbackSource) {
      this.playbackSource.onended = null;
      try {
        this.playbackSource.stop();
      } catch {
        // Source may already be stopped
      }
      this.playbackSource.disconnect();
      this.playbackSource = null;
    }
  }

  stopPlayback(): void {
    const hadSource = this.playbackSource !== null;
    this.stopRecordingSource();
    const hadSavedLoop = this.savedLoopConfig !== null;
    if (this.status === 'playing' || hadSource || hadSavedLoop) {
      if (this.audioEngine.getSnapshot().isPlaying && this.playbackMode !== 'recording') {
        this.audioEngine.pause();
      }
      this.restoreSavedLoop();
      if (this.status === 'playing' || hadSource) {
        this.status = this.recordedBuffer ? 'ready' : 'idle';
        this.emit();
      }
    }
  }

  async play(mode: SelfCheckPlaybackMode = this.playbackMode, options: PlayOptions = {}): Promise<void> {
    if (this.status === 'recording') {
      await this.stopRecording();
    }

    this.playbackMode = mode;
    this.stopRecordingSource();

    if (mode === 'original') {
      const startSec = this.range?.startSec ?? 0;
      await this.playEngineManaged(startSec, this.range);
      this.status = this.recordedBuffer ? 'ready' : 'idle';
      this.emit();
      return;
    }

    if (!this.recordedBuffer) {
      this.status = 'idle';
      this.emit();
      return;
    }

    const offsetMs = clampRecordingOffsetMs(options.offsetMs);
    const offsetSec = offsetMs / 1000;
    const ctx = this.getOrCreateAudioContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if (mode === 'recording') {
      this.audioEngine.claimAudioFocus(EXCLUSIVE_CHANNEL_ID);
      this.restoreSavedLoop();
    } else if (mode === 'overlay') {
      const startSec = this.range?.startSec ?? 0;
      await this.playEngineManaged(startSec, this.range);
    }

    const source = ctx.createBufferSource();
    source.buffer = this.recordedBuffer;
    source.connect(ctx.destination);
    source.onended = () => {
      if (this.playbackSource === source) {
        source.disconnect();
        this.playbackSource = null;
        this.restoreSavedLoop();
        if (this.status === 'playing') {
          this.status = this.recordedBuffer ? 'ready' : 'idle';
          this.emit();
        }
      }
    };

    const delaySec = mode === 'overlay' && offsetSec < 0 ? Math.abs(offsetSec) : 0;
    const maxBufferOffset = Math.max(0, this.recordedBuffer.duration - 0.01);
    const bufferOffsetSec =
      mode === 'overlay' && offsetSec > 0 ? Math.min(offsetSec, maxBufferOffset) : 0;

    this.playbackSource = source;
    source.start(ctx.currentTime + delaySec, bufferOffsetSec);
    this.status = 'playing';
    this.emit();
  }

  clear(): void {
    if (this.mediaRecorder) {
      this.discardOnStop = true;
      try {
        if (this.mediaRecorder.state !== 'inactive') {
          this.mediaRecorder.stop();
        }
      } catch {
        // Ignore stop errors while clearing
      }
      this.mediaRecorder = null;
    }
    this.stopRecordingSource();
    this.releaseMediaStream();
    this.restoreAudioSessionToPlayback();
    this.restoreSavedLoop();
    this.recordedChunks = [];
    this.recordedBuffer = null;
    this.durationSec = 0;
    this.mimeType = null;
    this.errorMessage = null;
    this.errorKind = null;
    this.status = 'idle';
    this.emit();
  }

  dispose(): void {
    this.clear();
    this.unregisterExclusive();
    if (this.ownedFallbackCtx) {
      const ctx = this.ownedFallbackCtx;
      this.ownedFallbackCtx = null;
      if (ctx.state !== 'closed') {
        void ctx.close();
      }
    }
    this.listeners.clear();
  }
}
