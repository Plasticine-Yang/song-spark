import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import recipeFixture from '../../test/fixtures/recipe-fixture-pack.json';
import type { SongPackV1 } from '../../domain/types';
import { GlobalPlayerBar } from '../../features/player/GlobalPlayerBar';
import { DualStemAudioEngine } from '../DualStemAudioEngine';
import { useActiveLineId } from '../useActiveLineId';

const pack = recipeFixture as SongPackV1;

function createFakeEngine() {
  let time = 0;
  const timeListeners = new Set<(t: number) => void>();
  const stateListeners = new Set<(s: ReturnType<DualStemAudioEngine['getSnapshot']>) => void>();

  let snapshot: ReturnType<DualStemAudioEngine['getSnapshot']> = {
    status: 'ready',
    songId: pack.id,
    durationSec: pack.durationSec,
    isPlaying: false,
    listeningMode: 'full',
    playbackRate: 1.0,
    loop: { mode: 'sequence' },
    degradedReason: null,
    errorMessage: null,
    loadProgress: null,
    pendingPlay: false,
    audioSource: null,
  };

  const emitState = () => {
    for (const cb of stateListeners) {
      cb({ ...snapshot, loop: { ...snapshot.loop } });
    }
  };

  const engine = {
    getSnapshot: () => ({ ...snapshot, loop: { ...snapshot.loop } }),
    getCurrentTime: () => time,
    subscribeState: (cb: (s: typeof snapshot) => void) => {
      stateListeners.add(cb);
      return () => stateListeners.delete(cb);
    },
    subscribeTime: (cb: (t: number) => void) => {
      timeListeners.add(cb);
      return () => timeListeners.delete(cb);
    },
    loadSong: vi.fn(async () => undefined),
    loadFromBuffers: vi.fn(async () => undefined),
    unload: vi.fn(() => undefined),
    togglePlay: vi.fn(async () => {
      if (snapshot.status === 'loading') {
        snapshot = { ...snapshot, pendingPlay: !snapshot.pendingPlay };
      } else {
        snapshot = { ...snapshot, isPlaying: !snapshot.isPlaying };
      }
      emitState();
    }),
    seek: vi.fn((t: number) => {
      time = t;
      for (const cb of timeListeners) {
        cb(t);
      }
    }),
    setListeningMode: vi.fn((mode: typeof snapshot.listeningMode) => {
      snapshot = { ...snapshot, listeningMode: mode };
      emitState();
    }),
    setPlaybackRate: vi.fn((rate: number) => {
      snapshot = { ...snapshot, playbackRate: rate };
      emitState();
    }),
    setLoop: vi.fn((loop: typeof snapshot.loop) => {
      snapshot = { ...snapshot, loop: { ...loop } };
      emitState();
    }),
    emitTime: (t: number) => {
      time = t;
      for (const cb of timeListeners) {
        cb(t);
      }
    },
    setDegraded: (reason: string) => {
      snapshot = { ...snapshot, status: 'degraded', degradedReason: reason };
      emitState();
    },
    setError: (errorMessage: string) => {
      snapshot = { ...snapshot, status: 'error', errorMessage, loadProgress: null, pendingPlay: false };
      emitState();
    },
    setLoading: (
      loadProgress: NonNullable<ReturnType<DualStemAudioEngine['getSnapshot']>['loadProgress']>,
      pendingPlay = false,
    ) => {
      snapshot = { ...snapshot, status: 'loading', loadProgress, pendingPlay };
      emitState();
    },
  };

  return engine;
}

describe('GlobalPlayerBar', () => {
  it('renders play/pause, speed presets, 4 listening modes, and loop selector and dispatches commands', async () => {
    const user = userEvent.setup();
    const fake = createFakeEngine();

    render(<GlobalPlayerBar pack={pack} engine={fake as unknown as DualStemAudioEngine} />);

    // Play/pause
    await user.click(screen.getByRole('button', { name: '播放' }));
    expect(fake.togglePlay).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: '暂停' })).toBeInTheDocument();

    // Speed presets
    for (const label of ['0.6x', '0.75x', '0.9x', '1.0x']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }
    await user.click(screen.getByRole('button', { name: '0.75x' }));
    expect(fake.setPlaybackRate).toHaveBeenCalledWith(0.75);

    // 4 listening modes
    for (const label of ['原唱', '人声', '微人声', '伴奏']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }
    await user.click(screen.getByRole('button', { name: '伴奏' }));
    expect(fake.setListeningMode).toHaveBeenCalledWith('inst');

    // Loop selector
    for (const label of ['顺序', '单句', '乐段', 'A–B']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }
    await user.click(screen.getByRole('button', { name: '乐段' }));
    expect(fake.setLoop).toHaveBeenCalledWith(
      expect.objectContaining({ mode: 'segment' }),
    );
  });

  it('updates scrubber and time readout without re-rendering parent component on frame ticks', () => {
    const fake = createFakeEngine();
    const parentRenderSpy = vi.fn();

    function ParentWrapper() {
      parentRenderSpy();
      return <GlobalPlayerBar pack={pack} engine={fake as unknown as DualStemAudioEngine} />;
    }

    render(<ParentWrapper />);
    const initialRenders = parentRenderSpy.mock.calls.length;

    act(() => {
      fake.emitTime(12.4);
      fake.emitTime(12.8);
      fake.emitTime(13.2);
    });

    expect(screen.getByTestId('player-current-time')).toHaveTextContent('0:13');
    expect(parentRenderSpy).toHaveBeenCalledTimes(initialRenders);
  });

  it('surfaces degradedReason notice when running in AudioWorklet fallback mode', () => {
    const fake = createFakeEngine();
    render(<GlobalPlayerBar pack={pack} engine={fake as unknown as DualStemAudioEngine} />);

    act(() => {
      fake.setDegraded('当前浏览器不支持 AudioWorklet，已降级为单轨变速不变调播放。');
    });

    expect(screen.getByRole('status')).toHaveTextContent(/AudioWorklet/);
  });

  it('shows determinate loading progress, cache-hit decoding message, and arms/cancels autoplay on click', async () => {
    const user = userEvent.setup();
    const fake = createFakeEngine();
    render(<GlobalPlayerBar pack={pack} engine={fake as unknown as DualStemAudioEngine} />);

    act(() => {
      fake.setLoading({
        phase: 'downloading',
        ratio: 0.42,
        loadedBytes: 2.8 * 1024 * 1024,
        totalBytes: 6.8 * 1024 * 1024,
        fromCache: false,
      });
    });

    expect(screen.getByTestId('player-loading-status')).toHaveTextContent('2.8 MB / 6.8 MB');
    expect(screen.getByTestId('player-loading-status')).toHaveTextContent('42%');
    expect(screen.getByRole('progressbar', { name: '音频加载进度' })).toHaveAttribute('aria-valuenow', '42');

    const loadingBtn = screen.getByRole('button', { name: '音频加载中 42%，点击预约就绪后自动播放' });
    expect(loadingBtn).toBeEnabled();
    expect(loadingBtn).toHaveAttribute('aria-busy', 'true');

    await user.click(loadingBtn);
    expect(fake.togglePlay).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('player-loading-status')).toHaveTextContent('就绪后自动播放');

    const armedBtn = screen.getByRole('button', { name: '音频加载中，已预约就绪后自动播放，点击取消' });
    await user.click(armedBtn);
    expect(screen.getByTestId('player-loading-status')).not.toHaveTextContent('就绪后自动播放');

    act(() => {
      fake.setLoading({
        phase: 'decoding',
        ratio: 1,
        loadedBytes: 6.8 * 1024 * 1024,
        totalBytes: 6.8 * 1024 * 1024,
        fromCache: true,
      });
    });
    expect(screen.getByTestId('player-loading-status')).toHaveTextContent('已从本地缓存读取，正在解码');
    expect(screen.getByTestId('player-loading-status')).toHaveTextContent('解码中');
  });

  it('guards synthetic demo loader behind DEV while keeping retry button visible in production', async () => {
    const user = userEvent.setup();
    const fake = createFakeEngine();
    const { rerender } = render(
      <GlobalPlayerBar pack={pack} engine={fake as unknown as DualStemAudioEngine} />,
    );

    act(() => {
      fake.setError('未能加载双轨音频');
    });
    expect(screen.getByRole('alert')).toHaveTextContent('未能加载双轨音频');
    expect(screen.getByRole('button', { name: '加载演示音轨' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '重新加载' })).toBeInTheDocument();

    vi.stubEnv('DEV', false);
    try {
      rerender(<GlobalPlayerBar pack={pack} engine={fake as unknown as DualStemAudioEngine} />);
      expect(screen.getByRole('alert')).toHaveTextContent('未能加载双轨音频');
      expect(screen.queryByRole('button', { name: '加载演示音轨' })).not.toBeInTheDocument();
      const retryBtn = screen.getByRole('button', { name: '重新加载' });
      expect(retryBtn).toBeInTheDocument();
      await user.click(retryBtn);
      expect(fake.loadSong).toHaveBeenCalledTimes(2);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('unloads song audio on unmount', () => {
    const fake = createFakeEngine();
    const { unmount } = render(
      <GlobalPlayerBar pack={pack} engine={fake as unknown as DualStemAudioEngine} />,
    );
    expect(fake.loadSong).toHaveBeenCalledWith(pack);
    unmount();
    expect(fake.unload).toHaveBeenCalledTimes(1);
  });

  it('renders a compact collapsible mini-player on mobile viewports and expands controls on demand', async () => {
    const origMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    try {
      const user = userEvent.setup();
      const fake = createFakeEngine();
      render(<GlobalPlayerBar pack={pack} engine={fake as unknown as DualStemAudioEngine} />);

      const expandBtn = screen.getByRole('button', { name: '展开播放设置' });
      expect(expandBtn).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByTestId('mobile-player-expanded')).not.toBeInTheDocument();
      expect(screen.getByTestId('player-progress-thumb')).toBeInTheDocument();

      await user.click(expandBtn);
      expect(screen.getByTestId('mobile-player-expanded')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '收起播放设置' })).toHaveAttribute(
        'aria-expanded',
        'true',
      );

      await user.click(screen.getByRole('button', { name: '微人声' }));
      expect(fake.setListeningMode).toHaveBeenCalledWith('guide');

      await user.click(screen.getByRole('button', { name: '收起播放设置' }));
      expect(screen.queryByTestId('mobile-player-expanded')).not.toBeInTheDocument();
    } finally {
      window.matchMedia = origMatchMedia;
    }
  });
});

describe('useActiveLineId', () => {
  it('only re-renders when the active lyric line ID actually changes', () => {
    const fake = createFakeEngine();
    const lines = [
      { id: 'l1', startSec: 1, endSec: 5 },
      { id: 'l2', startSec: 5, endSec: 9 },
    ];
    const renderSpy = vi.fn();

    function Probe() {
      const id = useActiveLineId(lines, fake as unknown as DualStemAudioEngine);
      renderSpy(id);
      return <div data-testid="active-line">{id ?? 'none'}</div>;
    }

    render(<Probe />);
    expect(screen.getByTestId('active-line')).toHaveTextContent('none');
    expect(renderSpy).toHaveBeenCalledTimes(1);

    act(() => {
      fake.emitTime(0.2);
      fake.emitTime(0.8);
    });
    expect(renderSpy).toHaveBeenCalledTimes(1);

    act(() => {
      fake.emitTime(1.5);
    });
    expect(screen.getByTestId('active-line')).toHaveTextContent('l1');
    expect(renderSpy).toHaveBeenCalledTimes(2);

    act(() => {
      fake.emitTime(2.0);
      fake.emitTime(3.5);
      fake.emitTime(4.9);
    });
    expect(renderSpy).toHaveBeenCalledTimes(2);

    act(() => {
      fake.emitTime(5.1);
    });
    expect(screen.getByTestId('active-line')).toHaveTextContent('l2');
    expect(renderSpy).toHaveBeenCalledTimes(3);
  });

  it('holds the finished lyric line across inter-line gaps instead of resetting to null', () => {
    const fake = createFakeEngine();
    const lines = [
      { id: 'l1', startSec: 1, endSec: 5 },
      { id: 'l2', startSec: 5.5, endSec: 9 },
      { id: 'l3', startSec: 9.5, endSec: 13 },
      { id: 'l4', startSec: 13.5, endSec: 17 },
    ];

    function Probe() {
      const id = useActiveLineId(lines, fake as unknown as DualStemAudioEngine);
      return <div data-testid="held-line">{id ?? 'none'}</div>;
    }

    render(<Probe />);

    act(() => {
      fake.emitTime(10.0);
    });
    expect(screen.getByTestId('held-line')).toHaveTextContent('l3');

    act(() => {
      fake.emitTime(13.2);
    });
    expect(screen.getByTestId('held-line')).toHaveTextContent('l3');

    act(() => {
      fake.emitTime(13.6);
    });
    expect(screen.getByTestId('held-line')).toHaveTextContent('l4');
  });
});
