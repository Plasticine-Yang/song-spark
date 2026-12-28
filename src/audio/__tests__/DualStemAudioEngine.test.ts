import { describe, expect, it, vi } from 'vitest';
import type { SignalsmithStretchNode } from 'signalsmith-stretch';
import { DualStemAudioEngine } from '../DualStemAudioEngine';
import { createSyntheticDualStemWavBuffers } from '../syntheticWav';

interface ParamCall {
  method: 'setValueAtTime' | 'linearRampToValueAtTime' | 'cancelScheduledValues';
  value?: number;
  time: number;
}

class MockAudioParam {
  value: number;
  calls: ParamCall[] = [];

  constructor(initial = 0) {
    this.value = initial;
  }

  setValueAtTime(value: number, startTime: number) {
    this.value = value;
    this.calls.push({ method: 'setValueAtTime', value, time: startTime });
    return this;
  }

  linearRampToValueAtTime(value: number, endTime: number) {
    this.value = value;
    this.calls.push({ method: 'linearRampToValueAtTime', value, time: endTime });
    return this;
  }

  cancelScheduledValues(cancelTime: number) {
    this.calls.push({ method: 'cancelScheduledValues', time: cancelTime });
    return this;
  }
}

class MockAudioNode {
  connections: unknown[] = [];
  disconnected = false;

  connect(dest: unknown) {
    this.connections.push(dest);
    return dest;
  }

  disconnect() {
    this.disconnected = true;
    this.connections = [];
  }
}

class MockGainNode extends MockAudioNode {
  gain = new MockAudioParam(1);
}

class MockBufferSourceNode extends MockAudioNode {
  buffer: AudioBuffer | null = null;
  playbackRate = new MockAudioParam(1);
  loop = false;
  loopStart = 0;
  loopEnd = 0;
  onended: (() => void) | null = null;
  startedAt: { when: number; offset: number } | null = null;
  stopped = false;

  start(when = 0, offset = 0) {
    this.startedAt = { when, offset };
  }

  stop() {
    this.stopped = true;
  }
}

function createMockAudioEnv(options?: {
  stretchLatencySec?: number;
  baseLatency?: number;
  outputLatency?: number;
  durationSec?: number;
  sampleRate?: number;
}) {
  let currentTime = 0;
  let rafId = 0;
  const rafQueue = new Map<number, FrameRequestCallback>();

  const gainNodes: MockGainNode[] = [];
  const sourceNodes: MockBufferSourceNode[] = [];
  const stretchSchedules: Array<Record<string, unknown>> = [];
  const destination = new MockAudioNode();
  const sampleRate = options?.sampleRate ?? 8000;
  const fallbackDuration = options?.durationSec ?? 20;

  let ctxState: AudioContextState = 'running';
  const ctx = {
    get state() {
      return ctxState;
    },
    get currentTime() {
      return currentTime;
    },
    sampleRate,
    baseLatency: options?.baseLatency ?? 0.01,
    outputLatency: options?.outputLatency ?? 0.02,
    destination,
    audioWorklet: { addModule: vi.fn().mockResolvedValue(undefined) },
    resume: vi.fn(async () => {
      ctxState = 'running';
    }),
    close: vi.fn(async () => {
      ctxState = 'closed';
    }),
    createGain: vi.fn(() => {
      const g = new MockGainNode();
      gainNodes.push(g);
      return g as unknown as GainNode;
    }),
    createBufferSource: vi.fn(() => {
      const s = new MockBufferSourceNode();
      sourceNodes.push(s);
      return s as unknown as AudioBufferSourceNode;
    }),
    decodeAudioData: vi.fn(async (buf: ArrayBuffer) => {
      const view = new DataView(buf);
      const byteRate = view.byteLength >= 32 ? view.getUint32(28, true) : 0;
      const dataBytes = view.byteLength >= 44 ? view.getUint32(40, true) : 0;
      const computedDuration = byteRate > 0 ? dataBytes / byteRate : fallbackDuration;
      return {
        duration: computedDuration || fallbackDuration,
        sampleRate,
        numberOfChannels: 1,
        length: Math.round((computedDuration || fallbackDuration) * sampleRate),
      } as AudioBuffer;
    }),
  } as unknown as AudioContext;

  const stretchNode = Object.assign(new MockAudioNode(), {
    inputTime: 0,
    configure: vi.fn(async () => undefined),
    latency: vi.fn(async () => options?.stretchLatencySec ?? 0.12),
    schedule: vi.fn(async (opts: Record<string, unknown>) => {
      stretchSchedules.push(opts);
      return opts;
    }),
    start: vi.fn(async (opts: Record<string, unknown>) => opts),
    stop: vi.fn(async () => ({})),
    setUpdateInterval: vi.fn(async () => undefined),
    addBuffers: vi.fn(async () => 0),
    dropBuffers: vi.fn(async () => ({ start: 0, end: 0 })),
  }) as unknown as SignalsmithStretchNode;

  const advanceTime = (deltaSec: number) => {
    currentTime += deltaSec;
    const pending = [...rafQueue.entries()];
    rafQueue.clear();
    for (const [, cb] of pending) {
      cb(currentTime * 1000);
    }
  };

  return {
    ctx,
    stretchNode,
    gainNodes,
    sourceNodes,
    stretchSchedules,
    advanceTime,
    requestAnimationFrameFn: (cb: FrameRequestCallback) => {
      rafId += 1;
      rafQueue.set(rafId, cb);
      return rafId;
    },
    cancelAnimationFrameFn: (id: number) => {
      rafQueue.delete(id);
    },
  };
}

describe('DualStemAudioEngine', () => {
  it('routes dual aligned stems through gain crossfades into a single SignalsmithStretch node', async () => {
    const env = createMockAudioEnv();
    const engine = new DualStemAudioEngine({
      createAudioContext: () => env.ctx,
      createStretchNode: async () => env.stretchNode,
      requestAnimationFrameFn: env.requestAnimationFrameFn,
      cancelAnimationFrameFn: env.cancelAnimationFrameFn,
    });

    const { vocal, inst } = createSyntheticDualStemWavBuffers({ durationSec: 12, sampleRate: 8000 });
    await engine.loadFromBuffers('recipe-fixture', vocal, inst);

    expect(engine.getSnapshot().status).toBe('ready');
    expect(engine.getSnapshot().durationSec).toBeCloseTo(12, 3);
    expect(engine.getDecodedBuffers().vocal).not.toBeNull();
    expect(engine.getDecodedBuffers().inst).not.toBeNull();

    // Gain nodes: [vocalGain, instGain, mixBus, masterGain]
    expect(env.gainNodes).toHaveLength(4);
    const [vocalGain, instGain, mixBus, masterGain] = env.gainNodes;
    expect(vocalGain.connections).toContain(mixBus);
    expect(instGain.connections).toContain(mixBus);
    expect(mixBus.connections).toContain(env.stretchNode);
    expect((env.stretchNode as unknown as MockAudioNode).connections).toContain(masterGain);

    await engine.play(2.5);
    expect(env.sourceNodes).toHaveLength(2);
    const [vocalSource, instSource] = env.sourceNodes;
    expect(vocalSource.startedAt).toEqual({ when: 0, offset: 2.5 });
    expect(instSource.startedAt).toEqual({ when: 0, offset: 2.5 });
    expect(vocalSource.playbackRate.value).toBe(1.0);
    expect(instSource.playbackRate.value).toBe(1.0);
    expect(env.stretchSchedules.at(-1)).toMatchObject({ active: true, semitones: 0, output: 0 });
  });

  it('crossfades vocal and instrumental gains over 30 ms when switching listening modes', async () => {
    const env = createMockAudioEnv();
    const engine = new DualStemAudioEngine({
      createAudioContext: () => env.ctx,
      createStretchNode: async () => env.stretchNode,
      requestAnimationFrameFn: env.requestAnimationFrameFn,
      cancelAnimationFrameFn: env.cancelAnimationFrameFn,
    });
    const { vocal, inst } = createSyntheticDualStemWavBuffers({ durationSec: 10, sampleRate: 8000 });
    await engine.loadFromBuffers('song-1', vocal, inst);

    const [vocalGain, instGain] = env.gainNodes;

    engine.setListeningMode('guide');
    expect(engine.getSnapshot().listeningMode).toBe('guide');
    expect(vocalGain.gain.calls.at(-1)).toEqual({
      method: 'linearRampToValueAtTime',
      value: 0.3,
      time: 0.03,
    });
    expect(instGain.gain.calls.at(-1)).toEqual({
      method: 'linearRampToValueAtTime',
      value: 0.9,
      time: 0.03,
    });

    engine.setListeningMode('inst');
    expect(vocalGain.gain.value).toBe(0);
    expect(instGain.gain.value).toBe(1);
  });

  it('preserves pitch via SignalsmithStretch semitones when changing playback rate', async () => {
    const env = createMockAudioEnv();
    const engine = new DualStemAudioEngine({
      createAudioContext: () => env.ctx,
      createStretchNode: async () => env.stretchNode,
      requestAnimationFrameFn: env.requestAnimationFrameFn,
      cancelAnimationFrameFn: env.cancelAnimationFrameFn,
    });
    const { vocal, inst } = createSyntheticDualStemWavBuffers({ durationSec: 20, sampleRate: 8000 });
    await engine.loadFromBuffers('song-1', vocal, inst);

    await engine.play(0);
    env.advanceTime(1.0);

    engine.setPlaybackRate(0.75);
    expect(engine.getSnapshot().playbackRate).toBe(0.75);

    const [vocalSource, instSource] = env.sourceNodes;
    expect(vocalSource.playbackRate.value).toBe(0.75);
    expect(instSource.playbackRate.value).toBe(0.75);

    const lastSchedule = env.stretchSchedules.at(-1);
    expect(lastSchedule?.active).toBe(true);
    expect(lastSchedule?.semitones).toBeCloseTo(4.98045, 4);
    expect(lastSchedule?.output).toBeCloseTo(1.0, 5);
  });

  it('applies synchronized loop bounds and reports latency-compensated time via subscribeTime', async () => {
    const env = createMockAudioEnv({ stretchLatencySec: 0.12, baseLatency: 0.01, outputLatency: 0.02 });
    const engine = new DualStemAudioEngine({
      createAudioContext: () => env.ctx,
      createStretchNode: async () => env.stretchNode,
      requestAnimationFrameFn: env.requestAnimationFrameFn,
      cancelAnimationFrameFn: env.cancelAnimationFrameFn,
    });
    const { vocal, inst } = createSyntheticDualStemWavBuffers({ durationSec: 20, sampleRate: 8000 });
    await engine.loadFromBuffers('song-1', vocal, inst);

    const reportedTimes: number[] = [];
    const unsubscribeTime = engine.subscribeTime((t) => reportedTimes.push(t));
    const stateEvents: number[] = [];
    const unsubscribeState = engine.subscribeState(() => stateEvents.push(1));

    engine.setLoop({ mode: 'ab', startSec: 4, endSec: 6 });
    await engine.play(4);

    const [vocalSource, instSource] = env.sourceNodes;
    expect(vocalSource.loop).toBe(true);
    expect(vocalSource.loopStart).toBe(4);
    expect(vocalSource.loopEnd).toBe(6);
    expect(instSource.loop).toBe(true);
    expect(instSource.loopStart).toBe(4);
    expect(instSource.loopEnd).toBe(6);

    const stateCountAfterPlay = stateEvents.length;
    env.advanceTime(0.5);
    // 4 + 0.5 - (0.12 + 0.01 + 0.02) = 4.35
    expect(reportedTimes.at(-1)).toBeCloseTo(4.35, 4);

    // Advance past loopEnd (6.0): wraps inside [4, 6)
    env.advanceTime(2.0);
    // raw = 4 + 2.5 = 6.5 -> compensated = 6.35 -> wrapped = 4.35
    expect(reportedTimes.at(-1)).toBeCloseTo(4.35, 4);

    // High-frequency ticks must NOT emit discrete state events
    expect(stateEvents.length).toBe(stateCountAfterPlay);

    unsubscribeTime();
    unsubscribeState();
  });

  it('never drops sequence-mode getCurrentTime below anchorOffsetSec during initial latency priming', async () => {
    const env = createMockAudioEnv({ stretchLatencySec: 0.15, baseLatency: 0.02, outputLatency: 0.03 });
    const engine = new DualStemAudioEngine({
      createAudioContext: () => env.ctx,
      createStretchNode: async () => env.stretchNode,
      requestAnimationFrameFn: env.requestAnimationFrameFn,
      cancelAnimationFrameFn: env.cancelAnimationFrameFn,
    });
    const { vocal, inst } = createSyntheticDualStemWavBuffers({ durationSec: 20, sampleRate: 8000 });
    await engine.loadFromBuffers('song-seq', vocal, inst);

    await engine.play(10.0);
    // Immediately after starting (elapsed = 0.05 < total latency 0.20), must stay at anchorOffsetSec (10.0)
    env.advanceTime(0.05);
    expect(engine.getCurrentTime()).toBe(10.0);
    // Once elapsed exceeds latency (elapsed = 0.50), advances smoothly
    env.advanceTime(0.45);
    expect(engine.getCurrentTime()).toBeCloseTo(10.3, 4);
  });

  it('releases source nodes and nulls AudioBuffers on unload()', async () => {
    const env = createMockAudioEnv();
    const engine = new DualStemAudioEngine({
      createAudioContext: () => env.ctx,
      createStretchNode: async () => env.stretchNode,
      requestAnimationFrameFn: env.requestAnimationFrameFn,
      cancelAnimationFrameFn: env.cancelAnimationFrameFn,
    });
    const { vocal, inst } = createSyntheticDualStemWavBuffers({ durationSec: 10, sampleRate: 8000 });
    await engine.loadFromBuffers('song-1', vocal, inst);
    await engine.play(0);

    const [vocalSource, instSource] = env.sourceNodes;
    engine.unload();

    expect(vocalSource.stopped).toBe(true);
    expect(instSource.stopped).toBe(true);
    expect(vocalSource.disconnected).toBe(true);
    expect(instSource.disconnected).toBe(true);
    expect(engine.getDecodedBuffers()).toEqual({ vocal: null, inst: null });
    expect(engine.getSnapshot().songId).toBeNull();
    expect(engine.getSnapshot().isPlaying).toBe(false);
    expect(engine.getSnapshot().status).toBe('idle');
  });

  it('enforces mutual audio focus across registered channels', async () => {
    const env = createMockAudioEnv();
    const engine = new DualStemAudioEngine({
      createAudioContext: () => env.ctx,
      createStretchNode: async () => env.stretchNode,
      requestAnimationFrameFn: env.requestAnimationFrameFn,
      cancelAnimationFrameFn: env.cancelAnimationFrameFn,
    });
    const { vocal, inst } = createSyntheticDualStemWavBuffers({ durationSec: 10, sampleRate: 8000 });
    await engine.loadFromBuffers('song-1', vocal, inst);

    const stopTts = vi.fn();
    const stopRec = vi.fn();
    const unregTts = engine.registerExclusiveAudio('tts', stopTts);
    engine.registerExclusiveAudio('recording', stopRec);

    // Main play stops other channels
    await engine.play(0);
    expect(stopTts).toHaveBeenCalledTimes(1);
    expect(stopRec).toHaveBeenCalledTimes(1);
    expect(engine.getSnapshot().isPlaying).toBe(true);

    // External channel claiming focus pauses main engine
    engine.claimAudioFocus('recording');
    expect(engine.getSnapshot().isPlaying).toBe(false);
    expect(stopTts).toHaveBeenCalledTimes(2);
    expect(stopRec).toHaveBeenCalledTimes(1);

    // Unregistered channel is no longer notified
    unregTts();
    engine.claimAudioFocus('main');
    expect(stopTts).toHaveBeenCalledTimes(2);
  });

  it('falls back to single-track <audio preservesPitch> when AudioWorklet init fails', async () => {
    const env = createMockAudioEnv();
    let audioPaused = true;
    const fakeAudio = {
      src: '',
      currentTime: 0,
      duration: 15,
      playbackRate: 1,
      preservesPitch: false,
      get paused() {
        return audioPaused;
      },
      play: vi.fn(async () => {
        audioPaused = false;
      }),
      pause: vi.fn(() => {
        audioPaused = true;
      }),
      load: vi.fn(),
      removeAttribute: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as HTMLAudioElement;

    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-vocal');
    URL.revokeObjectURL = vi.fn();

    try {
      const engine = new DualStemAudioEngine({
        createAudioContext: () => env.ctx,
        createStretchNode: async () => {
          throw new Error('AudioWorklet unsupported');
        },
        createFallbackAudio: () => fakeAudio,
        requestAnimationFrameFn: env.requestAnimationFrameFn,
        cancelAnimationFrameFn: env.cancelAnimationFrameFn,
      });

      const { vocal, inst } = createSyntheticDualStemWavBuffers({ durationSec: 15, sampleRate: 8000 });
      await engine.loadFromBuffers('song-1', vocal, inst);

      expect(engine.getSnapshot().status).toBe('degraded');
      expect(engine.getSnapshot().durationSec).toBeCloseTo(15, 2);
      expect(engine.getSnapshot().degradedReason).toMatch(/AudioWorklet|降级/);
      expect(fakeAudio.preservesPitch).toBe(true);
      expect(fakeAudio.src).toBe('blob:mock-vocal');

      engine.setPlaybackRate(0.75);
      expect(fakeAudio.playbackRate).toBe(0.75);

      await engine.play(0);
      expect(fakeAudio.play).toHaveBeenCalledTimes(1);

      engine.unload();
      expect(fakeAudio.pause).toHaveBeenCalled();
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-vocal');
    } finally {
      URL.createObjectURL = origCreateObjectURL;
      URL.revokeObjectURL = origRevokeObjectURL;
    }
  });

  it('times out and falls back to <audio preservesPitch> if AudioWorklet init hangs', async () => {
    const env = createMockAudioEnv();
    const fakeAudio = {
      src: '',
      currentTime: 0,
      duration: 10,
      playbackRate: 1,
      preservesPitch: false,
      paused: true,
      play: vi.fn(async () => {}),
      pause: vi.fn(),
      load: vi.fn(),
      removeAttribute: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as HTMLAudioElement;

    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-timeout');
    URL.revokeObjectURL = vi.fn();

    try {
      const engine = new DualStemAudioEngine({
        createAudioContext: () => env.ctx,
        createStretchNode: () => new Promise(() => {}),
        createFallbackAudio: () => fakeAudio,
        stretchInitTimeoutMs: 25,
        requestAnimationFrameFn: env.requestAnimationFrameFn,
        cancelAnimationFrameFn: env.cancelAnimationFrameFn,
      });

      const { vocal, inst } = createSyntheticDualStemWavBuffers({ durationSec: 10, sampleRate: 8000 });
      await engine.loadFromBuffers('song-timeout', vocal, inst);

      expect(engine.getSnapshot().status).toBe('degraded');
      expect(engine.getSnapshot().durationSec).toBeCloseTo(10, 2);
      expect(fakeAudio.preservesPitch).toBe(true);
      expect(fakeAudio.src).toBe('blob:mock-timeout');

      engine.unload();
    } finally {
      URL.createObjectURL = origCreateObjectURL;
      URL.revokeObjectURL = origRevokeObjectURL;
    }
  });

  it('emits loading progress phases, reuses cache on second load, and queues autoplay while loading', async () => {
    const env = createMockAudioEnv();
    const cacheMap = new Map<string, ArrayBuffer>();
    const memoryCache = {
      get: vi.fn(async (url: string, version?: string) => {
        const hit = cacheMap.get(`${url}?v=${version ?? ''}`);
        return hit ? hit.slice(0) : null;
      }),
      put: vi.fn(async (url: string, buffer: ArrayBuffer, opts?: { version?: string }) => {
        cacheMap.set(`${url}?v=${opts?.version ?? ''}`, buffer.slice(0));
      }),
    };

    const { vocal, inst } = createSyntheticDualStemWavBuffers({ durationSec: 8, sampleRate: 8000 });
    let releaseFetch!: () => void;
    const fetchGate = new Promise<void>((resolve) => {
      releaseFetch = resolve;
    });
    const fetchFn = vi.fn(async (input: RequestInfo | URL) => {
      await fetchGate;
      const bytes = String(input).includes('vocal') ? vocal : inst;
      return new Response(bytes.slice(0), {
        status: 200,
        headers: {
          'Content-Type': 'audio/wav',
          'Content-Length': String(bytes.byteLength),
        },
      });
    }) as unknown as typeof fetch;

    const engine = new DualStemAudioEngine({
      createAudioContext: () => env.ctx,
      createStretchNode: async () => env.stretchNode,
      fetchFn,
      audioCache: memoryCache,
      requestAnimationFrameFn: env.requestAnimationFrameFn,
      cancelAnimationFrameFn: env.cancelAnimationFrameFn,
    });

    const phases: Array<string | undefined> = [];
    const pendingFlags: boolean[] = [];
    engine.subscribeState((snap) => {
      phases.push(snap.loadProgress?.phase);
      pendingFlags.push(snap.pendingPlay);
    });

    const loadPromise = engine.loadFromUrls('song-cache', './vocal.wav', './inst.wav', {
      cacheVersion: 'sha-1',
    });
    await Promise.resolve();

    // Queue play while still loading
    await engine.play(2.0);
    expect(engine.getSnapshot().status).toBe('loading');
    expect(engine.getSnapshot().pendingPlay).toBe(true);

    // Release fetch and finish loading
    releaseFetch();
    await loadPromise;
    await Promise.resolve();

    expect(phases).toContain('initializing');
    expect(phases).toContain('downloading');
    expect(phases).toContain('decoding');
    expect(pendingFlags).toContain(true);
    expect(engine.getSnapshot().status).toBe('ready');
    expect(engine.getSnapshot().audioSource).toBe('network');
    expect(engine.getSnapshot().pendingPlay).toBe(false);
    expect(engine.getSnapshot().isPlaying).toBe(true);
    expect(env.sourceNodes[0].startedAt?.offset).toBeCloseTo(2.0, 2);
    expect(fetchFn).toHaveBeenCalledTimes(2);

    // Second load hits cache with zero extra fetch calls
    await engine.loadFromUrls('song-cache', './vocal.wav', './inst.wav', {
      cacheVersion: 'sha-1',
    });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(engine.getSnapshot().audioSource).toBe('cache');
    expect(engine.getSnapshot().status).toBe('ready');
  });

  it('cancels queued autoplay on second togglePlay or unload during loading', async () => {
    const env = createMockAudioEnv();
    let releaseFetch!: () => void;
    const fetchGate = new Promise<void>((resolve) => {
      releaseFetch = resolve;
    });
    const { vocal, inst } = createSyntheticDualStemWavBuffers({ durationSec: 6, sampleRate: 8000 });
    const fetchFn = vi.fn(async (input: RequestInfo | URL) => {
      await fetchGate;
      return new Response((String(input).includes('vocal') ? vocal : inst).slice(0), {
        status: 200,
      });
    }) as unknown as typeof fetch;

    const engine = new DualStemAudioEngine({
      createAudioContext: () => env.ctx,
      createStretchNode: async () => env.stretchNode,
      fetchFn,
      audioCache: { get: async () => null, put: async () => undefined },
      requestAnimationFrameFn: env.requestAnimationFrameFn,
      cancelAnimationFrameFn: env.cancelAnimationFrameFn,
    });

    const loadPromise = engine.loadFromUrls('song-cancel', './vocal.wav', './inst.wav');
    await Promise.resolve();

    await engine.togglePlay();
    expect(engine.getSnapshot().pendingPlay).toBe(true);

    await engine.togglePlay();
    expect(engine.getSnapshot().pendingPlay).toBe(false);

    releaseFetch();
    await loadPromise;
    await Promise.resolve();
    expect(engine.getSnapshot().isPlaying).toBe(false);

    // Verify unload clears pendingPlay
    const loadPromise2 = engine.loadFromUrls('song-cancel', './vocal.wav', './inst.wav');
    await Promise.resolve();
    await engine.play(1);
    expect(engine.getSnapshot().pendingPlay).toBe(true);
    engine.unload();
    expect(engine.getSnapshot().pendingPlay).toBe(false);
    await loadPromise2;
  });
});
