import { describe, expect, it, vi } from 'vitest';
import type { SignalsmithStretchNode } from 'signalsmith-stretch';
import { DualStemAudioEngine } from '../DualStemAudioEngine';
import { createSyntheticDualStemWavBuffers } from '../syntheticWav';
import { makeTtsKey, TtsPlayer } from '../ttsPlayer';

class MockAudioParam {
  value = 1;
  setValueAtTime(v: number) {
    this.value = v;
    return this;
  }
  linearRampToValueAtTime(v: number) {
    this.value = v;
    return this;
  }
  cancelScheduledValues() {
    return this;
  }
}

class MockNode {
  connect(dest: unknown) {
    return dest;
  }
  disconnect() {}
}

class MockGainNode extends MockNode {
  gain = new MockAudioParam();
}

class MockSourceNode extends MockNode {
  buffer: AudioBuffer | null = null;
  playbackRate = new MockAudioParam();
  loop = false;
  loopStart = 0;
  loopEnd = 0;
  onended: (() => void) | null = null;
  start() {}
  stop() {}
}

function createFakeAudioEnv() {
  let currentTime = 0;
  const ctx = {
    state: 'running' as AudioContextState,
    get currentTime() {
      return currentTime;
    },
    sampleRate: 8000,
    baseLatency: 0.01,
    outputLatency: 0.02,
    destination: new MockNode(),
    audioWorklet: { addModule: vi.fn().mockResolvedValue(undefined) },
    resume: vi.fn(async () => undefined),
    close: vi.fn(async () => undefined),
    createGain: () => new MockGainNode() as unknown as GainNode,
    createBufferSource: () => new MockSourceNode() as unknown as AudioBufferSourceNode,
    decodeAudioData: vi.fn(async () => ({
      duration: 10,
      sampleRate: 8000,
      numberOfChannels: 1,
      length: 80000,
    }) as AudioBuffer),
  } as unknown as AudioContext;

  const stretchNode = Object.assign(new MockNode(), {
    latency: vi.fn(async () => 0),
    schedule: vi.fn(async () => ({})),
  }) as unknown as SignalsmithStretchNode;

  return new DualStemAudioEngine({
    createAudioContext: () => ctx,
    createStretchNode: async () => stretchNode,
    requestAnimationFrameFn: () => 1,
    cancelAnimationFrameFn: () => undefined,
  });
}

function createFakeHtmlAudio(options?: { failPlay?: Error }) {
  const instance = {
    src: '',
    currentTime: 0,
    paused: true,
    onended: null as (() => void) | null,
    onerror: null as (() => void) | null,
    onplaying: null as (() => void) | null,
    play: vi.fn(async () => {
      if (options?.failPlay) {
        throw options.failPlay;
      }
      instance.paused = false;
      instance.onplaying?.();
    }),
    pause: vi.fn(() => {
      instance.paused = true;
    }),
    load: vi.fn(),
    removeAttribute: vi.fn((attr: string) => {
      if (attr === 'src') instance.src = '';
    }),
  };
  return instance;
}

describe('TtsPlayer mutual exclusion with DualStemAudioEngine', () => {
  it('pauses main song when TTS starts and stops TTS when main song or recording claims focus', async () => {
    const engine = createFakeAudioEnv();
    const { vocal, inst } = createSyntheticDualStemWavBuffers({ durationSec: 10, sampleRate: 8000 });
    await engine.loadFromBuffers('recipe-fixture', vocal, inst);

    const createdAudios: Array<ReturnType<typeof createFakeHtmlAudio>> = [];
    const player = new TtsPlayer({
      engine,
      createAudio: () => {
        const audio = createFakeHtmlAudio();
        createdAudios.push(audio);
        return audio as unknown as HTMLAudioElement;
      },
    });

    const snapshots: Array<{ status: string; activeKey: string | null }> = [];
    player.subscribe((snap) => snapshots.push({ status: snap.status, activeKey: snap.activeKey }));

    // 1. Start main song first
    await engine.play(0);
    expect(engine.getSnapshot().isPlaying).toBe(true);

    // 2. Starting TTS claims 'tts' focus -> main song pauses immediately
    await player.play('recipe-fixture', { id: 'expr-tsukurou', ttsFile: 'tts/expr-tsukurou.m4a' });
    expect(engine.getSnapshot().isPlaying).toBe(false);
    expect(player.getSnapshot()).toEqual({
      status: 'playing',
      activeKey: makeTtsKey('recipe-fixture', 'expr-tsukurou'),
      errorMessage: null,
    });
    expect(createdAudios[0].src).toContain('media/recipe-fixture/tts/expr-tsukurou.m4a');
    expect(createdAudios[0].play).toHaveBeenCalledTimes(1);

    // 3. Main song starting claims 'main' focus -> TTS stops immediately
    await engine.play(1);
    expect(engine.getSnapshot().isPlaying).toBe(true);
    expect(createdAudios[0].pause).toHaveBeenCalledTimes(1);
    expect(player.getSnapshot()).toEqual({
      status: 'idle',
      activeKey: null,
      errorMessage: null,
    });

    // 4. Start TTS again, then self-check recording claims focus -> TTS stops immediately
    await player.play('recipe-fixture', { id: 'expr-natteru', ttsFile: 'tts/expr-natteru.m4a' });
    expect(engine.getSnapshot().isPlaying).toBe(false);
    expect(player.getSnapshot().status).toBe('playing');

    engine.claimAudioFocus('recording');
    expect(createdAudios[1].pause).toHaveBeenCalledTimes(1);
    expect(player.getSnapshot().status).toBe('idle');
    expect(snapshots.length).toBeGreaterThanOrEqual(4);

    player.dispose();
  });

  it('transitions to idle on ended and handles playback errors gracefully without throwing', async () => {
    const engine = createFakeAudioEnv();
    const audioOk = createFakeHtmlAudio();
    const playerOk = new TtsPlayer({
      engine,
      createAudio: () => audioOk as unknown as HTMLAudioElement,
    });

    await playerOk.play('recipe-fixture', { id: 'expr-uchini', ttsFile: 'tts/expr-uchini.m4a' });
    expect(playerOk.getSnapshot().status).toBe('playing');

    audioOk.onended?.();
    expect(playerOk.getSnapshot()).toEqual({
      status: 'idle',
      activeKey: null,
      errorMessage: null,
    });
    playerOk.dispose();

    const playerErr = new TtsPlayer({
      engine,
      createAudio: () =>
        createFakeHtmlAudio({ failPlay: new Error('NotSupportedError') }) as unknown as HTMLAudioElement,
    });

    await expect(
      playerErr.play('recipe-fixture', { id: 'expr-uchini', ttsFile: 'tts/expr-uchini.m4a' }),
    ).resolves.toBeUndefined();
    expect(playerErr.getSnapshot().status).toBe('error');
    expect(playerErr.getSnapshot().activeKey).toBe(makeTtsKey('recipe-fixture', 'expr-uchini'));
    expect(playerErr.getSnapshot().errorMessage).toBeTruthy();

    // Unsafe path also fails gracefully
    await playerErr.play('recipe-fixture', { id: 'bad', ttsFile: '../secret.m4a' });
    expect(playerErr.getSnapshot().status).toBe('error');
    playerErr.dispose();
  });

  it('ignores stale play rejection if stopped before play() settles', async () => {
    const engine = createFakeAudioEnv();
    let rejectPlay!: (err: Error) => void;
    const pendingAudio = {
      src: '',
      currentTime: 0,
      paused: true,
      onended: null as (() => void) | null,
      onerror: null as (() => void) | null,
      onplaying: null as (() => void) | null,
      play: vi.fn(
        () =>
          new Promise<void>((_resolve, reject) => {
            rejectPlay = reject;
          }),
      ),
      pause: vi.fn(),
      load: vi.fn(),
      removeAttribute: vi.fn(),
    };

    const player = new TtsPlayer({
      engine,
      createAudio: () => pendingAudio as unknown as HTMLAudioElement,
    });

    const playPromise = player.play('recipe-fixture', {
      id: 'expr-tsukurou',
      ttsFile: 'tts/expr-tsukurou.m4a',
    });
    player.stop();
    rejectPlay(new Error('AbortError'));
    await playPromise;

    expect(player.getSnapshot()).toEqual({
      status: 'idle',
      activeKey: null,
      errorMessage: null,
    });
    player.dispose();
  });
});
