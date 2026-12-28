import type { SignalsmithStretchNode } from 'signalsmith-stretch';
import { resolveAppAssetUrl, resolveSongMediaUrl } from '../domain/assets';
import type { ListeningMode, SongPackV1 } from '../domain/types';
import {
  AudioHttpError,
  createBrowserAudioCache,
  loadAudioBufferWithCache,
  type AudioCacheStore,
  type AudioFetchProgress,
} from './audioCache';
import {
  clampPlaybackRate,
  CROSSFADE_DURATION_SEC,
  getGainsForListeningMode,
  semitonesForRate,
} from './gainMap';
import {
  computeCompensatedTime,
  resolveLoopBounds,
  wrapLoopTime,
  type LoopBounds,
  type LoopConfig,
} from './loopMath';

export type EngineStatus = 'idle' | 'loading' | 'ready' | 'degraded' | 'error';

export type AudioLoadPhase = 'initializing' | 'downloading' | 'decoding';

export type AudioSourceKind = 'network' | 'cache' | 'buffer';

export interface AudioLoadProgress {
  phase: AudioLoadPhase;
  ratio: number | null;
  loadedBytes: number;
  totalBytes: number | null;
  fromCache: boolean;
}

export interface EngineSnapshot {
  status: EngineStatus;
  songId: string | null;
  durationSec: number;
  isPlaying: boolean;
  listeningMode: ListeningMode;
  playbackRate: number;
  loop: LoopConfig;
  degradedReason: string | null;
  errorMessage: string | null;
  loadProgress: AudioLoadProgress | null;
  pendingPlay: boolean;
  audioSource: AudioSourceKind | null;
}

export interface EngineDeps {
  createAudioContext?: () => AudioContext;
  createStretchNode?: (ctx: AudioContext) => Promise<SignalsmithStretchNode>;
  createFallbackAudio?: () => HTMLAudioElement;
  fetchFn?: typeof fetch;
  audioCache?: AudioCacheStore;
  requestAnimationFrameFn?: (cb: FrameRequestCallback) => number;
  cancelAnimationFrameFn?: (id: number) => void;
  stretchInitTimeoutMs?: number;
}

type StateListener = (snapshot: EngineSnapshot) => void;
type TimeListener = (timeSec: number) => void;

const DEFAULT_DEGRADED_REASON =
  '当前浏览器不支持 AudioWorklet，已降级为单轨变速不变调播放（暂无法切换人声轨/伴奏轨）。';

function defaultCreateAudioContext(): AudioContext {
  const AudioCtx =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('当前浏览器不支持 Web Audio API。');
  }
  return new AudioCtx();
}

const STRETCH_INIT_TIMEOUT_MS = 5000;

async function defaultCreateStretchNode(ctx: AudioContext): Promise<SignalsmithStretchNode> {
  if (typeof AudioWorkletNode === 'undefined' || !ctx.audioWorklet) {
    throw new Error('AudioWorklet is not supported in this browser.');
  }
  const { default: SignalsmithStretch } = await import('signalsmith-stretch');
  const workletUrl = new URL(
    resolveAppAssetUrl('vendor/SignalsmithStretch.mjs'),
    window.location.href,
  ).href;
  (SignalsmithStretch as unknown as { moduleUrl?: string }).moduleUrl = workletUrl;
  return SignalsmithStretch(ctx, {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    outputChannelCount: [2],
  });
}

function defaultCreateFallbackAudio(): HTMLAudioElement {
  return new Audio();
}

function readOutputLatency(ctx: AudioContext): number | undefined {
  const candidate = (ctx as AudioContext & { outputLatency?: number }).outputLatency;
  return typeof candidate === 'number' ? candidate : undefined;
}

function setAudioPreservesPitch(audio: HTMLAudioElement, enabled: boolean): void {
  const withVendor = audio as HTMLAudioElement & {
    preservesPitch?: boolean;
    mozPreservesPitch?: boolean;
    webkitPreservesPitch?: boolean;
  };
  withVendor.preservesPitch = enabled;
  withVendor.mozPreservesPitch = enabled;
  withVendor.webkitPreservesPitch = enabled;
}

function readWavDurationSec(buffer: ArrayBuffer): number {
  if (buffer.byteLength < 12) {
    return 0;
  }
  const view = new DataView(buffer);
  const readFourCC = (offset: number) =>
    String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3),
    );
  if (readFourCC(0) !== 'RIFF' || readFourCC(8) !== 'WAVE') {
    return 0;
  }

  let byteRate = 0;
  let dataSize = 0;
  let offset = 12;
  while (offset + 8 <= view.byteLength) {
    const chunkId = readFourCC(offset);
    const chunkSize = view.getUint32(offset + 4, true);
    const chunkDataOffset = offset + 8;
    if (chunkId === 'fmt ' && chunkSize >= 12 && chunkDataOffset + 12 <= view.byteLength) {
      byteRate = view.getUint32(chunkDataOffset + 8, true);
    } else if (chunkId === 'data') {
      dataSize = Math.min(chunkSize, Math.max(0, view.byteLength - chunkDataOffset));
    }
    if (byteRate > 0 && dataSize > 0) {
      return dataSize / byteRate;
    }
    offset = chunkDataOffset + chunkSize + (chunkSize % 2);
  }
  return byteRate > 0 && dataSize > 0 ? dataSize / byteRate : 0;
}

export class DualStemAudioEngine {
  private readonly deps: EngineDeps;
  private ctx: AudioContext | null = null;
  private vocalGain: GainNode | null = null;
  private instGain: GainNode | null = null;
  private mixBus: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private stretchNode: SignalsmithStretchNode | null = null;
  private stretchLatencySec = 0;

  private vocalBuffer: AudioBuffer | null = null;
  private instBuffer: AudioBuffer | null = null;
  private vocalSource: AudioBufferSourceNode | null = null;
  private instSource: AudioBufferSourceNode | null = null;

  private fallbackAudio: HTMLAudioElement | null = null;
  private fallbackObjectUrl: string | null = null;
  private isDegraded = false;

  private status: EngineStatus = 'idle';
  private songId: string | null = null;
  private durationSec = 0;
  private isPlaying = false;
  private listeningMode: ListeningMode = 'full';
  private playbackRate = 1.0;
  private loop: LoopConfig = { mode: 'sequence' };
  private degradedReason: string | null = null;
  private errorMessage: string | null = null;
  private loadProgress: AudioLoadProgress | null = null;
  private audioSource: AudioSourceKind | null = null;
  private pendingPlayOffsetSec: number | null = null;

  private anchorCtxTime = 0;
  private anchorOffsetSec = 0;
  private rafId: number | null = null;
  private loadToken = 0;
  private activeAbort: AbortController | null = null;

  private readonly stateListeners = new Set<StateListener>();
  private readonly timeListeners = new Set<TimeListener>();
  private readonly exclusiveChannels = new Map<string, () => void>();

  constructor(deps: EngineDeps = {}) {
    this.deps = deps;
  }

  private get raf(): (cb: FrameRequestCallback) => number {
    return this.deps.requestAnimationFrameFn ?? ((cb) => window.requestAnimationFrame(cb));
  }

  private get cancelRaf(): (id: number) => void {
    return this.deps.cancelAnimationFrameFn ?? ((id) => window.cancelAnimationFrame(id));
  }

  getSnapshot(): EngineSnapshot {
    return {
      status: this.status,
      songId: this.songId,
      durationSec: this.durationSec,
      isPlaying: this.isPlaying,
      listeningMode: this.listeningMode,
      playbackRate: this.playbackRate,
      loop: { ...this.loop },
      degradedReason: this.degradedReason,
      errorMessage: this.errorMessage,
      loadProgress: this.loadProgress ? { ...this.loadProgress } : null,
      pendingPlay: this.pendingPlayOffsetSec !== null,
      audioSource: this.audioSource,
    };
  }

  subscribeState(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  subscribeTime(listener: TimeListener): () => void {
    this.timeListeners.add(listener);
    return () => {
      this.timeListeners.delete(listener);
    };
  }

  getAudioContext(): AudioContext | null {
    return this.ctx;
  }

  getDecodedBuffers(): { vocal: AudioBuffer | null; inst: AudioBuffer | null } {
    return { vocal: this.vocalBuffer, inst: this.instBuffer };
  }

  registerExclusiveAudio(channelId: string, onStop: () => void): () => void {
    this.exclusiveChannels.set(channelId, onStop);
    return () => {
      if (this.exclusiveChannels.get(channelId) === onStop) {
        this.exclusiveChannels.delete(channelId);
      }
    };
  }

  claimAudioFocus(channelId: string): void {
    for (const [id, onStop] of this.exclusiveChannels.entries()) {
      if (id !== channelId) {
        onStop();
      }
    }
    if (channelId !== 'main' && this.isPlaying) {
      this.pause();
    }
  }

  private emitState(): void {
    const snapshot = this.getSnapshot();
    for (const listener of this.stateListeners) {
      listener(snapshot);
    }
  }

  private emitTime(timeSec: number): void {
    for (const listener of this.timeListeners) {
      listener(timeSec);
    }
  }

  private getActiveLoopBounds(): LoopBounds | null {
    return resolveLoopBounds(this.loop, this.durationSec);
  }

  private getRawPlaybackTime(): number {
    if (this.isDegraded && this.fallbackAudio) {
      return Number.isFinite(this.fallbackAudio.currentTime) ? this.fallbackAudio.currentTime : 0;
    }
    if (!this.isPlaying || !this.ctx) {
      return this.anchorOffsetSec;
    }
    const elapsed = Math.max(0, this.ctx.currentTime - this.anchorCtxTime);
    return this.anchorOffsetSec + elapsed * this.playbackRate;
  }

  getCurrentTime(): number {
    const bounds = this.getActiveLoopBounds();
    if (this.isDegraded && this.fallbackAudio) {
      const current = Number.isFinite(this.fallbackAudio.currentTime)
        ? this.fallbackAudio.currentTime
        : 0;
      return this.isPlaying ? wrapLoopTime(current, bounds) : Math.max(0, Math.min(this.durationSec, current));
    }
    if (!this.isPlaying || !this.ctx) {
      return Math.max(0, Math.min(this.durationSec, this.anchorOffsetSec));
    }
    const raw = this.getRawPlaybackTime();
    const compensated = computeCompensatedTime(
      raw,
      this.stretchLatencySec,
      this.ctx.baseLatency,
      readOutputLatency(this.ctx),
      bounds ? Number.POSITIVE_INFINITY : this.durationSec,
    );
    return bounds ? wrapLoopTime(compensated, bounds) : Math.max(this.anchorOffsetSec, compensated);
  }

  private ensureAudioContext(): AudioContext {
    if (!this.ctx) {
      const createCtx = this.deps.createAudioContext ?? defaultCreateAudioContext;
      this.ctx = createCtx();
    }
    return this.ctx;
  }

  private async ensureGraph(): Promise<void> {
    const ctx = this.ensureAudioContext();
    if (this.vocalGain && this.instGain && this.mixBus && this.stretchNode && this.masterGain) {
      return;
    }

    const createStretch = this.deps.createStretchNode ?? defaultCreateStretchNode;
    const timeoutMs = this.deps.stretchInitTimeoutMs ?? STRETCH_INIT_TIMEOUT_MS;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stretch = await Promise.race([
      createStretch(ctx),
      new Promise<SignalsmithStretchNode>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`AudioWorklet initialization timed out after ${timeoutMs}ms.`));
        }, timeoutMs);
      }),
    ]).finally(() => {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    });
    const vocalGain = ctx.createGain();
    const instGain = ctx.createGain();
    const mixBus = ctx.createGain();
    const masterGain = ctx.createGain();

    const gains = getGainsForListeningMode(this.listeningMode);
    vocalGain.gain.setValueAtTime(gains.vocal, ctx.currentTime);
    instGain.gain.setValueAtTime(gains.inst, ctx.currentTime);
    mixBus.gain.setValueAtTime(1.0, ctx.currentTime);
    masterGain.gain.setValueAtTime(1.0, ctx.currentTime);

    vocalGain.connect(mixBus);
    instGain.connect(mixBus);
    mixBus.connect(stretch);
    stretch.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.vocalGain = vocalGain;
    this.instGain = instGain;
    this.mixBus = mixBus;
    this.stretchNode = stretch;
    this.masterGain = masterGain;

    try {
      const latency = await stretch.latency();
      this.stretchLatencySec = Number.isFinite(latency) && latency > 0 ? latency : 0;
    } catch {
      this.stretchLatencySec = 0;
    }
  }

  private setupFallbackAudio(src: string, durationSec: number, reason: string): void {
    this.teardownFallbackAudio();
    const createAudio = this.deps.createFallbackAudio ?? defaultCreateFallbackAudio;
    const audio = createAudio();
    setAudioPreservesPitch(audio, true);
    audio.playbackRate = this.playbackRate;
    audio.src = src;
    this.fallbackAudio = audio;
    this.isDegraded = true;
    this.degradedReason = reason;
    this.durationSec = durationSec;
    this.status = 'degraded';
  }

  private teardownFallbackAudio(): void {
    if (this.fallbackAudio) {
      try {
        this.fallbackAudio.pause();
        this.fallbackAudio.removeAttribute('src');
        this.fallbackAudio.load();
      } catch {
        // Ignore cleanup errors on mocked or detached elements
      }
      this.fallbackAudio = null;
    }
    if (this.fallbackObjectUrl) {
      URL.revokeObjectURL(this.fallbackObjectUrl);
      this.fallbackObjectUrl = null;
    }
  }

  private stopSources(): void {
    if (this.vocalSource) {
      this.vocalSource.onended = null;
      try {
        this.vocalSource.stop();
      } catch {
        // Source may not have started or already stopped
      }
      this.vocalSource.disconnect();
      this.vocalSource = null;
    }
    if (this.instSource) {
      this.instSource.onended = null;
      try {
        this.instSource.stop();
      } catch {
        // Source may not have started or already stopped
      }
      this.instSource.disconnect();
      this.instSource = null;
    }
  }

  private stopRaf(): void {
    if (this.rafId !== null) {
      this.cancelRaf(this.rafId);
      this.rafId = null;
    }
  }

  private startRaf(): void {
    this.stopRaf();
    const tick = () => {
      if (!this.isPlaying) {
        this.rafId = null;
        return;
      }
      const bounds = this.getActiveLoopBounds();
      if (this.isDegraded && this.fallbackAudio) {
        const current = this.fallbackAudio.currentTime;
        if (bounds && current >= bounds.endSec) {
          this.fallbackAudio.currentTime = bounds.startSec;
          this.emitTime(bounds.startSec);
        } else if (!bounds && this.durationSec > 0 && current >= this.durationSec) {
          this.pause();
          this.anchorOffsetSec = this.durationSec;
          this.emitTime(this.durationSec);
          return;
        } else {
          this.emitTime(Math.max(0, Math.min(this.durationSec || current, current)));
        }
      } else {
        const raw = this.getRawPlaybackTime();
        if (!bounds && this.durationSec > 0 && raw >= this.durationSec) {
          this.stopRaf();
          this.stopSources();
          this.isPlaying = false;
          this.anchorOffsetSec = this.durationSec;
          if (this.stretchNode && this.ctx) {
            void this.stretchNode.schedule({ active: false, output: this.ctx.currentTime });
          }
          this.emitTime(this.durationSec);
          this.emitState();
          return;
        }
        this.emitTime(this.getCurrentTime());
      }
      this.rafId = this.raf(tick);
    };
    this.rafId = this.raf(tick);
  }

  private applyLoopToSources(bounds: LoopBounds | null): void {
    const apply = (source: AudioBufferSourceNode | null) => {
      if (!source) {
        return;
      }
      if (bounds) {
        source.loop = true;
        source.loopStart = bounds.startSec;
        source.loopEnd = bounds.endSec;
      } else {
        source.loop = false;
        source.loopStart = 0;
        source.loopEnd = 0;
      }
    };
    apply(this.vocalSource);
    apply(this.instSource);
  }

  async loadFromBuffers(
    songId: string,
    vocalArrayBuffer: ArrayBuffer,
    instArrayBuffer: ArrayBuffer,
  ): Promise<void> {
    this.unload();
    const token = ++this.loadToken;
    const totalBytes = vocalArrayBuffer.byteLength + instArrayBuffer.byteLength;
    this.songId = songId;
    this.status = 'loading';
    this.errorMessage = null;
    this.degradedReason = null;
    this.isDegraded = false;
    this.audioSource = null;
    this.pendingPlayOffsetSec = null;
    this.loadProgress = {
      phase: 'decoding',
      ratio: null,
      loadedBytes: totalBytes,
      totalBytes,
      fromCache: false,
    };
    this.emitState();

    // Preserve a copy of vocal audio bytes and compute fallback duration in case AudioWorklet init fails
    const vocalBackup = vocalArrayBuffer.slice(0);
    const fallbackDurationSec = Math.max(
      readWavDurationSec(vocalBackup),
      readWavDurationSec(instArrayBuffer),
    );

    try {
      await this.ensureGraph();
    } catch {
      if (token !== this.loadToken) {
        return;
      }
      const blob = new Blob([vocalBackup], { type: 'audio/wav' });
      const objectUrl = URL.createObjectURL(blob);
      this.fallbackObjectUrl = objectUrl;
      this.setupFallbackAudio(objectUrl, fallbackDurationSec, DEFAULT_DEGRADED_REASON);
      this.loadProgress = null;
      this.audioSource = 'buffer';
      const queuedOffset = this.pendingPlayOffsetSec;
      this.pendingPlayOffsetSec = null;
      this.emitState();
      this.emitTime(0);
      if (queuedOffset !== null) {
        void this.play(queuedOffset);
      }
      return;
    }

    if (token !== this.loadToken || !this.ctx) {
      return;
    }

    try {
      const [decodedVocal, decodedInst] = await Promise.all([
        this.ctx.decodeAudioData(vocalArrayBuffer),
        this.ctx.decodeAudioData(instArrayBuffer),
      ]);
      if (token !== this.loadToken) {
        return;
      }
      this.vocalBuffer = decodedVocal;
      this.instBuffer = decodedInst;
      this.durationSec = Math.max(decodedVocal.duration, decodedInst.duration);
      this.anchorOffsetSec = 0;
      this.anchorCtxTime = this.ctx.currentTime;
      this.status = 'ready';
      this.errorMessage = null;
      this.loadProgress = null;
      this.audioSource = 'buffer';
      const queuedOffset = this.pendingPlayOffsetSec;
      this.pendingPlayOffsetSec = null;
      this.emitState();
      this.emitTime(0);
      if (queuedOffset !== null) {
        void this.play(queuedOffset);
      }
    } catch (err) {
      if (token !== this.loadToken) {
        return;
      }
      this.vocalBuffer = null;
      this.instBuffer = null;
      this.status = 'error';
      this.loadProgress = null;
      this.pendingPlayOffsetSec = null;
      this.errorMessage = err instanceof Error ? err.message : '音频解码失败。';
      this.emitState();
    }
  }

  async loadFromUrls(
    songId: string,
    vocalUrl: string,
    instUrl: string,
    options?: { fallbackDurationSec?: number; cacheVersion?: string },
  ): Promise<void> {
    this.unload();
    const token = ++this.loadToken;
    const abortController = new AbortController();
    this.activeAbort = abortController;
    this.songId = songId;
    this.status = 'loading';
    this.errorMessage = null;
    this.degradedReason = null;
    this.isDegraded = false;
    this.audioSource = null;
    this.pendingPlayOffsetSec = null;
    this.loadProgress = {
      phase: 'initializing',
      ratio: null,
      loadedBytes: 0,
      totalBytes: null,
      fromCache: false,
    };
    this.emitState();

    try {
      await this.ensureGraph();
    } catch {
      if (token !== this.loadToken) {
        return;
      }
      this.setupFallbackAudio(
        vocalUrl,
        options?.fallbackDurationSec ?? 0,
        DEFAULT_DEGRADED_REASON,
      );
      this.loadProgress = null;
      this.audioSource = 'network';
      const queuedOffset = this.pendingPlayOffsetSec;
      this.pendingPlayOffsetSec = null;
      this.emitState();
      this.emitTime(0);
      if (queuedOffset !== null) {
        void this.play(queuedOffset);
      }
      return;
    }

    if (token !== this.loadToken || abortController.signal.aborted) {
      return;
    }

    this.loadProgress = {
      phase: 'downloading',
      ratio: null,
      loadedBytes: 0,
      totalBytes: null,
      fromCache: false,
    };
    this.emitState();

    const fetchImpl = this.deps.fetchFn ?? fetch;
    const cacheStore = this.deps.audioCache ?? createBrowserAudioCache();

    let vocalProg: AudioFetchProgress = { loadedBytes: 0, totalBytes: null };
    let instProg: AudioFetchProgress = { loadedBytes: 0, totalBytes: null };
    let lastEmitAt = 0;

    const emitDownloadProgress = (force = false) => {
      if (token !== this.loadToken || abortController.signal.aborted) {
        return;
      }
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (!force && now - lastEmitAt < 50) {
        return;
      }
      lastEmitAt = now;
      const loadedBytes = vocalProg.loadedBytes + instProg.loadedBytes;
      const totalBytes =
        vocalProg.totalBytes !== null && instProg.totalBytes !== null
          ? vocalProg.totalBytes + instProg.totalBytes
          : null;
      const ratio = totalBytes !== null && totalBytes > 0 ? Math.min(1, loadedBytes / totalBytes) : null;
      this.loadProgress = {
        phase: 'downloading',
        ratio,
        loadedBytes,
        totalBytes,
        fromCache: false,
      };
      this.emitState();
    };

    try {
      const [vocalResult, instResult] = await Promise.all([
        loadAudioBufferWithCache(vocalUrl, {
          version: options?.cacheVersion,
          fetchFn: fetchImpl,
          cache: cacheStore,
          signal: abortController.signal,
          onProgress: (p) => {
            vocalProg = p;
            emitDownloadProgress(false);
          },
        }),
        loadAudioBufferWithCache(instUrl, {
          version: options?.cacheVersion,
          fetchFn: fetchImpl,
          cache: cacheStore,
          signal: abortController.signal,
          onProgress: (p) => {
            instProg = p;
            emitDownloadProgress(false);
          },
        }),
      ]);
      if (token !== this.loadToken || !this.ctx || abortController.signal.aborted) {
        return;
      }

      const fromCache = vocalResult.fromCache && instResult.fromCache;
      const totalBytes = vocalResult.buffer.byteLength + instResult.buffer.byteLength;
      this.loadProgress = {
        phase: 'decoding',
        ratio: 1,
        loadedBytes: totalBytes,
        totalBytes,
        fromCache,
      };
      this.emitState();

      const [decodedVocal, decodedInst] = await Promise.all([
        this.ctx.decodeAudioData(vocalResult.buffer),
        this.ctx.decodeAudioData(instResult.buffer),
      ]);
      if (token !== this.loadToken) {
        return;
      }
      this.vocalBuffer = decodedVocal;
      this.instBuffer = decodedInst;
      this.durationSec = Math.max(decodedVocal.duration, decodedInst.duration);
      this.anchorOffsetSec = 0;
      this.anchorCtxTime = this.ctx.currentTime;
      this.status = 'ready';
      this.errorMessage = null;
      this.loadProgress = null;
      this.audioSource = fromCache ? 'cache' : 'network';
      const queuedOffset = this.pendingPlayOffsetSec;
      this.pendingPlayOffsetSec = null;
      this.emitState();
      this.emitTime(0);
      if (queuedOffset !== null) {
        void this.play(queuedOffset);
      }
    } catch (err) {
      if (token !== this.loadToken || abortController.signal.aborted) {
        return;
      }
      this.vocalBuffer = null;
      this.instBuffer = null;
      this.status = 'error';
      this.loadProgress = null;
      this.pendingPlayOffsetSec = null;
      if (err instanceof AudioHttpError) {
        this.errorMessage = `未能加载双轨音频（HTTP ${err.status}）。请检查网络或稍后重试。`;
      } else {
        this.errorMessage = err instanceof Error ? err.message : '音频加载失败。';
      }
      this.emitState();
    } finally {
      if (this.activeAbort === abortController) {
        this.activeAbort = null;
      }
    }
  }

  async loadSong(pack: SongPackV1): Promise<void> {
    const vocalUrl = resolveSongMediaUrl(pack.id, pack.media.vocalFile);
    const instUrl = resolveSongMediaUrl(pack.id, pack.media.instFile);
    await this.loadFromUrls(pack.id, vocalUrl, instUrl, {
      fallbackDurationSec: pack.durationSec,
      cacheVersion: pack.media.sha256,
    });
  }

  async play(offsetSec?: number): Promise<void> {
    if (this.status === 'loading') {
      const target = typeof offsetSec === 'number' ? Math.max(0, offsetSec) : this.anchorOffsetSec;
      this.pendingPlayOffsetSec = target;
      if (typeof offsetSec === 'number') {
        this.anchorOffsetSec = target;
      }
      // Unlock AudioContext synchronously within the user gesture so auto-play succeeds once decoded.
      try {
        const ctx = this.ensureAudioContext();
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }
      } catch {
        // Ignore unlock errors; ensureGraph/loadFromUrls will surface fallback or error.
      }
      this.emitState();
      return;
    }

    if (this.status === 'idle' || this.status === 'error') {
      return;
    }

    this.claimAudioFocus('main');

    const bounds = this.getActiveLoopBounds();
    const rawTarget = typeof offsetSec === 'number' ? offsetSec : this.anchorOffsetSec;
    const clampedTarget =
      bounds !== null
        ? wrapLoopTime(rawTarget, bounds)
        : Math.max(0, Math.min(this.durationSec || rawTarget, rawTarget >= this.durationSec && this.durationSec > 0 ? 0 : rawTarget));

    if (this.isDegraded && this.fallbackAudio) {
      this.fallbackAudio.playbackRate = this.playbackRate;
      this.fallbackAudio.currentTime = clampedTarget;
      this.anchorOffsetSec = clampedTarget;
      await this.fallbackAudio.play();
      this.isPlaying = true;
      this.startRaf();
      this.emitState();
      this.emitTime(clampedTarget);
      return;
    }

    if (!this.ctx || !this.vocalBuffer || !this.instBuffer || !this.vocalGain || !this.instGain) {
      return;
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    this.stopSources();

    const vocalSource = this.ctx.createBufferSource();
    const instSource = this.ctx.createBufferSource();
    vocalSource.buffer = this.vocalBuffer;
    instSource.buffer = this.instBuffer;
    vocalSource.connect(this.vocalGain);
    instSource.connect(this.instGain);

    this.vocalSource = vocalSource;
    this.instSource = instSource;
    this.applyLoopToSources(bounds);

    const when = this.ctx.currentTime;
    vocalSource.playbackRate.setValueAtTime(this.playbackRate, when);
    instSource.playbackRate.setValueAtTime(this.playbackRate, when);

    if (this.stretchNode) {
      void this.stretchNode.schedule({
        active: true,
        semitones: semitonesForRate(this.playbackRate),
        output: when,
      });
    }

    vocalSource.start(when, clampedTarget);
    instSource.start(when, clampedTarget);

    this.anchorCtxTime = when;
    this.anchorOffsetSec = clampedTarget;
    this.isPlaying = true;
    this.startRaf();
    this.emitState();
    this.emitTime(clampedTarget);
  }

  pause(): void {
    if (!this.isPlaying) {
      if (this.pendingPlayOffsetSec !== null) {
        this.pendingPlayOffsetSec = null;
        this.emitState();
      }
      return;
    }
    this.pendingPlayOffsetSec = null;
    const pausedTime = this.getCurrentTime();
    this.stopRaf();

    if (this.isDegraded && this.fallbackAudio) {
      this.fallbackAudio.pause();
    } else {
      this.stopSources();
      if (this.stretchNode && this.ctx) {
        void this.stretchNode.schedule({ active: false, output: this.ctx.currentTime });
      }
    }

    this.isPlaying = false;
    this.anchorOffsetSec = pausedTime;
    this.emitState();
    this.emitTime(pausedTime);
  }

  async togglePlay(): Promise<void> {
    if (this.status === 'loading') {
      if (this.pendingPlayOffsetSec !== null) {
        this.pendingPlayOffsetSec = null;
        this.emitState();
      } else {
        await this.play();
      }
      return;
    }
    if (this.isPlaying) {
      this.pause();
    } else {
      await this.play();
    }
  }

  seek(timeSec: number): void {
    const safeMax = this.durationSec > 0 ? this.durationSec : Math.max(0, timeSec);
    const clamped = Math.max(0, Math.min(safeMax, Number.isFinite(timeSec) ? timeSec : 0));
    this.anchorOffsetSec = clamped;

    if (this.isDegraded && this.fallbackAudio) {
      this.fallbackAudio.currentTime = clamped;
      this.emitTime(clamped);
      return;
    }

    if (this.isPlaying) {
      void this.play(clamped);
      return;
    }

    this.emitTime(clamped);
  }

  setListeningMode(mode: ListeningMode): void {
    this.listeningMode = mode;
    if (this.ctx && this.vocalGain && this.instGain) {
      const gains = getGainsForListeningMode(mode);
      const now = this.ctx.currentTime;
      const end = now + CROSSFADE_DURATION_SEC;

      this.vocalGain.gain.cancelScheduledValues(now);
      this.vocalGain.gain.setValueAtTime(this.vocalGain.gain.value, now);
      this.vocalGain.gain.linearRampToValueAtTime(gains.vocal, end);

      this.instGain.gain.cancelScheduledValues(now);
      this.instGain.gain.setValueAtTime(this.instGain.gain.value, now);
      this.instGain.gain.linearRampToValueAtTime(gains.inst, end);
    }
    this.emitState();
  }

  setPlaybackRate(rate: number): void {
    const clamped = clampPlaybackRate(rate);
    const prevRate = this.playbackRate;

    if (this.isDegraded && this.fallbackAudio) {
      this.playbackRate = clamped;
      this.fallbackAudio.playbackRate = clamped;
      if (clamped !== prevRate) {
        this.emitState();
      }
      return;
    }

    if (this.isPlaying && this.ctx) {
      const bounds = this.getActiveLoopBounds();
      const rawNow = this.getRawPlaybackTime();
      this.anchorOffsetSec = bounds ? wrapLoopTime(rawNow, bounds) : Math.max(0, Math.min(this.durationSec, rawNow));
      this.anchorCtxTime = this.ctx.currentTime;
      const when = this.ctx.currentTime;

      this.vocalSource?.playbackRate.setValueAtTime(clamped, when);
      this.instSource?.playbackRate.setValueAtTime(clamped, when);

      if (this.stretchNode) {
        void this.stretchNode.schedule({
          active: true,
          semitones: semitonesForRate(clamped),
          output: when,
        });
      }
    }

    this.playbackRate = clamped;
    if (clamped !== prevRate) {
      this.emitState();
    }
  }

  setLoop(loop: LoopConfig): void {
    this.loop = { ...loop };
    const bounds = this.getActiveLoopBounds();
    this.applyLoopToSources(bounds);

    if (this.isPlaying && bounds) {
      const current = this.getRawPlaybackTime();
      if (current < bounds.startSec || current >= bounds.endSec) {
        void this.play(bounds.startSec);
        return;
      }
    }
    this.emitState();
  }

  unload(): void {
    this.loadToken += 1;
    if (this.activeAbort) {
      this.activeAbort.abort();
      this.activeAbort = null;
    }
    this.stopRaf();
    this.stopSources();
    this.teardownFallbackAudio();

    if (this.stretchNode && this.ctx) {
      void this.stretchNode.schedule({ active: false, output: this.ctx.currentTime });
    }

    // Explicitly release large decoded PCM AudioBuffers (ADR-0001)
    this.vocalBuffer = null;
    this.instBuffer = null;

    this.isPlaying = false;
    this.isDegraded = false;
    this.songId = null;
    this.durationSec = 0;
    this.anchorOffsetSec = 0;
    this.anchorCtxTime = 0;
    this.status = 'idle';
    this.degradedReason = null;
    this.errorMessage = null;
    this.loadProgress = null;
    this.audioSource = null;
    this.pendingPlayOffsetSec = null;
    this.emitState();
    this.emitTime(0);
  }

  dispose(): void {
    this.unload();
    this.vocalGain?.disconnect();
    this.instGain?.disconnect();
    this.mixBus?.disconnect();
    this.stretchNode?.disconnect();
    this.masterGain?.disconnect();

    this.vocalGain = null;
    this.instGain = null;
    this.mixBus = null;
    this.stretchNode = null;
    this.masterGain = null;

    if (this.ctx) {
      const closingCtx = this.ctx;
      this.ctx = null;
      if (closingCtx.state !== 'closed') {
        void closingCtx.close();
      }
    }

    this.stateListeners.clear();
    this.timeListeners.clear();
    this.exclusiveChannels.clear();
  }
}
