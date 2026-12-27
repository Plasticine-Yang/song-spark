import { describe, expect, it, vi } from 'vitest';
import type { LoopConfig } from '../loopMath';
import {
  RECORDING_MIME_CANDIDATES,
  SelfCheckRecorder,
  getRecordingAudioConstraints,
  pickSupportedRecordingMimeType,
  type AudioEngineLike,
  type AudioSessionLike,
} from '../selfCheckRecorder';

function createFakeAudioBuffer(duration = 3.2): AudioBuffer {
  return {
    duration,
    length: Math.round(duration * 44100),
    numberOfChannels: 1,
    sampleRate: 44100,
    getChannelData: () => new Float32Array(1),
    copyFromChannel: () => {},
    copyToChannel: () => {},
  } as unknown as AudioBuffer;
}

function createFakeAudioContext() {
  const createdSources: Array<{
    buffer: AudioBuffer | null;
    connect: ReturnType<typeof vi.fn>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
    onended: (() => void) | null;
  }> = [];

  const ctx = {
    currentTime: 10,
    state: 'running' as AudioContextState,
    destination: {} as AudioDestinationNode,
    resume: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
    decodeAudioData: vi.fn(async (_buf: ArrayBuffer) => createFakeAudioBuffer(4.5)),
    createBufferSource: vi.fn(() => {
      const source = {
        buffer: null as AudioBuffer | null,
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        disconnect: vi.fn(),
        onended: null as (() => void) | null,
      };
      createdSources.push(source);
      return source;
    }),
  };

  return { ctx: ctx as unknown as AudioContext, raw: ctx, createdSources };
}

function createFakeEngine(ctx: AudioContext | null, initialLoop: LoopConfig = { mode: 'sequence' }) {
  let registeredStop: (() => void) | null = null;
  let currentLoop: LoopConfig = { ...initialLoop };
  const engine: AudioEngineLike = {
    getAudioContext: vi.fn(() => ctx),
    registerExclusiveAudio: vi.fn((_channelId: string, onStop: () => void) => {
      registeredStop = onStop;
      return () => {
        if (registeredStop === onStop) {
          registeredStop = null;
        }
      };
    }),
    claimAudioFocus: vi.fn((channelId: string) => {
      if (channelId === 'main' && registeredStop) {
        registeredStop();
      }
    }),
    play: vi.fn(async () => {
      engine.claimAudioFocus('main');
    }),
    pause: vi.fn(),
    setLoop: vi.fn((loop: LoopConfig) => {
      currentLoop = { ...loop };
    }),
    getSnapshot: vi.fn(() => ({
      status: 'ready' as const,
      isPlaying: false,
      loop: { ...currentLoop },
    })),
  };
  return {
    engine,
    getLoop: () => ({ ...currentLoop }),
    triggerExternalStop: () => registeredStop?.(),
  };
}

class FakeMediaRecorder {
  static instances: FakeMediaRecorder[] = [];
  readonly stream: MediaStream;
  readonly mimeType: string;
  state: 'inactive' | 'recording' | 'paused' = 'inactive';
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: ((event: { error?: Error }) => void) | null = null;

  constructor(stream: MediaStream, options?: MediaRecorderOptions) {
    this.stream = stream;
    this.mimeType = options?.mimeType ?? '';
    FakeMediaRecorder.instances.push(this);
  }

  start(): void {
    this.state = 'recording';
  }

  stop(): void {
    this.state = 'inactive';
    const chunk = new Blob([new Uint8Array([1, 2, 3, 4])], {
      type: this.mimeType || 'audio/webm',
    });
    this.ondataavailable?.({ data: chunk });
    this.onstop?.();
  }
}

function createFakeStream() {
  const track = {
    stop: vi.fn(),
  };
  const stream = {
    getTracks: () => [track],
  } as unknown as MediaStream;
  return { stream, track };
}

describe('pickSupportedRecordingMimeType', () => {
  it('follows the exact priority order and picks the first supported MIME type', () => {
    expect(RECORDING_MIME_CANDIDATES).toEqual([
      'audio/mp4',
      'audio/mp4;codecs=mp4a.40.2',
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
    ]);

    expect(pickSupportedRecordingMimeType((m) => m === 'audio/mp4' || m === 'audio/webm')).toBe(
      'audio/mp4',
    );
    expect(
      pickSupportedRecordingMimeType((m) => m === 'audio/webm;codecs=opus' || m === 'audio/webm'),
    ).toBe('audio/webm;codecs=opus');
    expect(pickSupportedRecordingMimeType((m) => m === 'audio/ogg;codecs=opus')).toBe(
      'audio/ogg;codecs=opus',
    );
  });

  it('returns undefined when no candidate MIME type is supported', () => {
    expect(pickSupportedRecordingMimeType(() => false)).toBeUndefined();
    expect(pickSupportedRecordingMimeType(undefined)).toBeUndefined();
  });
});

describe('getRecordingAudioConstraints', () => {
  it('disables AEC/NS/AGC in headphone mode and enables them in speaker mode', () => {
    expect(getRecordingAudioConstraints(true)).toEqual({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
    expect(getRecordingAudioConstraints(false)).toEqual({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  });
});

describe('SelfCheckRecorder', () => {
  it('returns a clear recoverable error on insecure context without requesting mic', async () => {
    const { ctx } = createFakeAudioContext();
    const { engine } = createFakeEngine(ctx);
    const getUserMedia = vi.fn();

    const recorder = new SelfCheckRecorder({
      audioEngine: engine,
      getIsSecureContext: () => false,
      getMediaDevices: () => ({ getUserMedia }),
    });

    const ok = await recorder.startRecording({ headphoneMode: true });
    expect(ok).toBe(false);
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(recorder.getSnapshot().status).toBe('error');
    expect(recorder.getSnapshot().errorKind).toBe('insecure-context');
    expect(recorder.getSnapshot().errorMessage).toContain('HTTPS');
    recorder.dispose();
  });

  it('maps permission denial to a clear recoverable error', async () => {
    const { ctx } = createFakeAudioContext();
    const { engine } = createFakeEngine(ctx);
    const denied = Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' });
    const getUserMedia = vi.fn(async () => {
      throw denied;
    });

    const recorder = new SelfCheckRecorder({
      audioEngine: engine,
      getIsSecureContext: () => true,
      getMediaDevices: () => ({ getUserMedia }),
      createMediaRecorder: (s, o) => new FakeMediaRecorder(s, o) as unknown as MediaRecorder,
    });

    const ok = await recorder.startRecording({ headphoneMode: false });
    expect(ok).toBe(false);
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    expect(recorder.getSnapshot().errorKind).toBe('permission-denied');
    expect(recorder.getSnapshot().errorMessage).toContain('麦克风权限');
    recorder.dispose();
  });

  it('switches navigator.audioSession, decodes into memory AudioBuffer, supports offset overlay, and clears cleanly', async () => {
    FakeMediaRecorder.instances = [];
    const { ctx, raw, createdSources } = createFakeAudioContext();
    const { engine } = createFakeEngine(ctx);
    const { stream, track } = createFakeStream();
    const audioSession: AudioSessionLike = { type: 'playback' };
    const getUserMedia = vi.fn(async () => stream);

    const recorder = new SelfCheckRecorder({
      audioEngine: engine,
      getIsSecureContext: () => true,
      getMediaDevices: () => ({ getUserMedia }),
      getAudioSession: () => audioSession,
      isTypeSupported: (mime) => mime === 'audio/webm;codecs=opus',
      createMediaRecorder: (s, o) => new FakeMediaRecorder(s, o) as unknown as MediaRecorder,
    });

    const started = await recorder.startRecording({
      headphoneMode: true,
      range: { startSec: 12, endSec: 15.5 },
    });
    expect(started).toBe(true);
    expect(engine.claimAudioFocus).toHaveBeenCalledWith('self-check');
    expect(audioSession.type).toBe('play-and-record');
    expect(FakeMediaRecorder.instances[0].mimeType).toBe('audio/webm;codecs=opus');
    expect(recorder.getSnapshot().status).toBe('recording');

    await recorder.stopRecording();
    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(audioSession.type).toBe('playback');
    expect(raw.decodeAudioData).toHaveBeenCalledTimes(1);
    expect(recorder.getSnapshot().status).toBe('ready');
    expect(recorder.getSnapshot().hasRecording).toBe(true);
    expect(recorder.getSnapshot().durationSec).toBe(4.5);

    // Play recording alone claims audio focus
    await recorder.play('recording', { offsetMs: 0 });
    expect(createdSources).toHaveLength(1);
    expect(createdSources[0].start).toHaveBeenCalledWith(10, 0);
    expect(recorder.getSnapshot().status).toBe('playing');

    // Play overlay with positive offset skips into recording buffer and starts backing track
    await recorder.play('overlay', { offsetMs: 250 });
    expect(engine.play).toHaveBeenCalledWith(12);
    expect(createdSources).toHaveLength(2);
    expect(createdSources[1].start).toHaveBeenCalledWith(10, 0.25);
    expect(recorder.getSnapshot().playbackMode).toBe('overlay');

    // Play overlay with negative offset delays user recording buffer start
    await recorder.play('overlay', { offsetMs: -200 });
    expect(createdSources).toHaveLength(3);
    expect(createdSources[2].start).toHaveBeenCalledWith(10.2, 0);

    // Clear releases buffer reference and resets status without touching storage
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    recorder.clear();
    expect(recorder.getSnapshot().hasRecording).toBe(false);
    expect(recorder.getSnapshot().durationSec).toBe(0);
    expect(recorder.getSnapshot().status).toBe('idle');
    expect(recorder.getRecordedBuffer()).toBeNull();
    expect(setItemSpy).not.toHaveBeenCalled();
    setItemSpy.mockRestore();

    recorder.dispose();
  });

  it('stops active recording playback when an external audio channel claims focus', async () => {
    const { ctx, createdSources } = createFakeAudioContext();
    const { engine, triggerExternalStop } = createFakeEngine(ctx);
    const { stream } = createFakeStream();

    const recorder = new SelfCheckRecorder({
      audioEngine: engine,
      getIsSecureContext: () => true,
      getMediaDevices: () => ({ getUserMedia: vi.fn(async () => stream) }),
      createMediaRecorder: (s, o) => new FakeMediaRecorder(s, o) as unknown as MediaRecorder,
    });

    await recorder.startRecording({ headphoneMode: true });
    await recorder.stopRecording();
    await recorder.play('recording');
    expect(recorder.getSnapshot().status).toBe('playing');

    triggerExternalStop();
    expect(createdSources[0].stop).toHaveBeenCalledTimes(1);
    expect(recorder.getSnapshot().status).toBe('ready');
    recorder.dispose();
  });

  it('saves and restores previous audioEngine loop config around temporary ab loops', async () => {
    const { ctx, createdSources } = createFakeAudioContext();
    const previousLoop: LoopConfig = { mode: 'segment', startSec: 10, endSec: 25 };
    const { engine, getLoop } = createFakeEngine(ctx, previousLoop);
    const { stream } = createFakeStream();

    const recorder = new SelfCheckRecorder({
      audioEngine: engine,
      getIsSecureContext: () => true,
      getMediaDevices: () => ({ getUserMedia: vi.fn(async () => stream) }),
      createMediaRecorder: (s, o) => new FakeMediaRecorder(s, o) as unknown as MediaRecorder,
    });

    // 1. Recording with monitorOriginal temporarily sets ab loop, then stopRecording restores previousLoop
    await recorder.startRecording({
      headphoneMode: true,
      range: { startSec: 12, endSec: 15.5 },
      monitorOriginal: true,
    });
    expect(getLoop()).toEqual({ mode: 'ab', startSec: 12, endSec: 15.5 });

    await recorder.stopRecording();
    expect(getLoop()).toEqual(previousLoop);

    // 2. Playing original sets ab loop; switching directly to overlay keeps the saved previousLoop;
    //    stopping playback restores previousLoop
    await recorder.play('original');
    expect(getLoop()).toEqual({ mode: 'ab', startSec: 12, endSec: 15.5 });
    await recorder.play('overlay', { offsetMs: 0 });
    expect(getLoop()).toEqual({ mode: 'ab', startSec: 12, endSec: 15.5 });

    recorder.stopPlayback();
    expect(getLoop()).toEqual(previousLoop);

    // 3. Natural end of overlay playback restores previousLoop
    await recorder.play('overlay', { offsetMs: 0 });
    expect(getLoop()).toEqual({ mode: 'ab', startSec: 12, endSec: 15.5 });
    createdSources.at(-1)?.onended?.();
    expect(getLoop()).toEqual(previousLoop);

    // 4. Switching from original to recording restores previousLoop
    await recorder.play('original');
    expect(getLoop()).toEqual({ mode: 'ab', startSec: 12, endSec: 15.5 });
    await recorder.play('recording');
    expect(getLoop()).toEqual(previousLoop);

    // 5. clear() and dispose() restore previousLoop
    await recorder.play('original');
    expect(getLoop()).toEqual({ mode: 'ab', startSec: 12, endSec: 15.5 });
    recorder.clear();
    expect(getLoop()).toEqual(previousLoop);

    recorder.dispose();
  });
});
