import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import recipeFixture from '../../../test/fixtures/recipe-fixture-pack.json';
import * as engineInstance from '../../../audio/engineInstance';
import type { DualStemAudioEngine, EngineSnapshot } from '../../../audio/DualStemAudioEngine';
import type { LoopConfig } from '../../../audio/loopMath';
import type { SongPackV1 } from '../../../domain/types';
import {
  getReadingAidVisibility,
  getSegmentProgressKey,
  getTranslationDisplay,
  orderSegmentsForNavigation,
} from '../../../domain/segments';
import { useAppStore } from '../../../store/useAppStore';
import { TokenLine } from '../components/TokenLine';
import { Step1HearCard } from '../steps/Step1HearCard';
import { StudyWorkbench } from '../StudyWorkbench';

const fixturePack = recipeFixture as SongPackV1;
const chorus1 = fixturePack.segments.find((s) => s.id === 'chorus-1')!;
const atejiLine = chorus1.lines[0];

function resetStore() {
  useAppStore.setState({
    route: { name: 'study', songId: fixturePack.id },
    loadedPacks: { [fixturePack.id]: fixturePack },
    activeSegmentId: null,
    activeLineId: null,
    stage: 'hear',
    viewMode: 'guided',
    selectedTokenKey: null,
    peekedLineIds: [],
    readingAid: 'starter',
    translationMode: 'natural',
    progress: {},
    collections: { expressions: [], lines: [] },
    takeawayModalOpen: false,
    collectionDrawerOpen: false,
  });
}

describe('segment navigation and reading aid rules', () => {
  it('pins the recommended chorus first regardless of JSON array position and preserves remaining order', () => {
    const ordered = orderSegmentsForNavigation(fixturePack.segments, fixturePack.defaultSegmentId);
    expect(ordered.map((s) => s.id)).toEqual(['chorus-1', 'verse-1', 'bridge', 'chorus-2']);

    // Fallback: when no segment is marked recommended, defaultSegmentId is pinned first
    const withoutRecommended = fixturePack.segments.map((s) => ({ ...s, recommended: false }));
    const fallbackOrdered = orderSegmentsForNavigation(withoutRecommended, 'bridge');
    expect(fallbackOrdered.map((s) => s.id)).toEqual(['bridge', 'verse-1', 'chorus-1', 'chorus-2']);

    // Tie-break: when multiple segments are recommended, defaultSegmentId comes first among them
    const multiRecommended = fixturePack.segments.map((s) =>
      s.id === 'bridge' || s.id === 'chorus-1' ? { ...s, recommended: true } : { ...s, recommended: false },
    );
    const tieOrdered = orderSegmentsForNavigation(multiRecommended, 'chorus-1');
    expect(tieOrdered.map((s) => s.id)).toEqual(['chorus-1', 'bridge', 'verse-1', 'chorus-2']);
  });

  it('uses sharedProgressGroup when present and falls back to segment id', () => {
    const chorus1 = fixturePack.segments.find((s) => s.id === 'chorus-1')!;
    const chorus2 = fixturePack.segments.find((s) => s.id === 'chorus-2')!;
    const verse1 = fixturePack.segments.find((s) => s.id === 'verse-1')!;

    expect(getSegmentProgressKey(chorus1)).toBe('chorus');
    expect(getSegmentProgressKey(chorus2)).toBe('chorus');
    expect(getSegmentProgressKey(verse1)).toBe('verse-1');
  });

  it('computes reading aid visibility and translation display for starter, intermediate, native, and peek', () => {
    expect(getReadingAidVisibility('starter', false)).toEqual({ showFurigana: true, showRomaji: true });
    expect(getReadingAidVisibility('intermediate', false)).toEqual({ showFurigana: true, showRomaji: false });
    expect(getReadingAidVisibility('native', false)).toEqual({ showFurigana: false, showRomaji: false });
    expect(getReadingAidVisibility('intermediate', true)).toEqual({ showFurigana: true, showRomaji: true });
    expect(getReadingAidVisibility('native', true)).toEqual({ showFurigana: true, showRomaji: true });

    const sampleLine = fixturePack.segments[1].lines[0];
    expect(getTranslationDisplay(sampleLine, 'natural', false)).toEqual({
      text: sampleLine.naturalZh,
      label: '自然意译',
      revealedByPeek: false,
    });
    expect(getTranslationDisplay(sampleLine, 'literal', false)).toEqual({
      text: sampleLine.literalZh,
      label: '结构直译',
      revealedByPeek: false,
    });
    expect(getTranslationDisplay(sampleLine, 'hidden', false)).toEqual({
      text: null,
      label: null,
      revealedByPeek: false,
    });
    expect(getTranslationDisplay(sampleLine, 'hidden', true)).toEqual({
      text: sampleLine.literalZh,
      label: '结构直译（偷看）',
      revealedByPeek: true,
    });
  });
});

describe('TokenLine and Step1HearCard reading aid scaffolding', () => {
  beforeEach(() => {
    resetStore();
  });

  it('renders semantic ruby/rt and romaji accurately across starter, intermediate, and native levels', () => {
    const { container, rerender } = render(
      <TokenLine tokens={atejiLine.tokens} showFurigana={true} showRomaji={true} />,
    );

    const rtTexts = Array.from(container.querySelectorAll('rt')).map((el) => el.textContent);
    expect(rtTexts).toEqual(['レシピ', 'つくろう']);
    expect(container).toHaveTextContent('futari');
    expect(container).toHaveTextContent('reshipi');
    expect(container).toHaveTextContent('tsukurō');

    rerender(<TokenLine tokens={atejiLine.tokens} showFurigana={true} showRomaji={false} />);
    expect(Array.from(container.querySelectorAll('rt')).map((el) => el.textContent)).toEqual([
      'レシピ',
      'つくろう',
    ]);
    expect(container).not.toHaveTextContent('reshipi');
    expect(container).not.toHaveTextContent('futari');

    rerender(<TokenLine tokens={atejiLine.tokens} showFurigana={false} showRomaji={false} />);
    expect(container.querySelectorAll('rt')).toHaveLength(0);
    expect(container).not.toHaveTextContent('reshipi');
    expect(container).toHaveTextContent('魔法');
    expect(container).toHaveTextContent('作ろう');
  });

  it('supports switching global reading aid, translation mode, per-line Peek, and advancing to Step 2 in Step1HearCard', async () => {
    const user = userEvent.setup();
    const onPlayLine = vi.fn();

    const { rerender } = render(
      <Step1HearCard pack={fixturePack} segment={chorus1} onPlayLine={onPlayLine} />,
    );

    const firstLine = screen.getByTestId(`hear-line-${atejiLine.id}`);
    expect(firstLine.querySelectorAll('rt')).toHaveLength(2);
    expect(firstLine).toHaveTextContent('reshipi');
    expect(firstLine).toHaveTextContent(atejiLine.naturalZh);
    expect(screen.queryByText(/Step 1 ·/)).not.toBeInTheDocument();
    expect(screen.queryByText(/本段进度/)).not.toBeInTheDocument();

    // Switch global reading aid to native and translation mode to hidden
    act(() => {
      useAppStore.setState({ readingAid: 'native' });
    });
    rerender(<Step1HearCard pack={fixturePack} segment={chorus1} onPlayLine={onPlayLine} />);
    await user.click(screen.getByRole('button', { name: '隐藏' }));

    expect(firstLine.querySelectorAll('rt')).toHaveLength(0);
    expect(firstLine).not.toHaveTextContent('reshipi');
    expect(firstLine).not.toHaveTextContent(atejiLine.naturalZh);
    expect(firstLine).not.toHaveTextContent(atejiLine.literalZh);

    // Peek temporarily reveals furigana, romaji, and literal translation for that line only
    const secondLine = screen.getByTestId(`hear-line-${chorus1.lines[1].id}`);
    await user.click(within(firstLine).getByRole('button', { name: /偷看/ }));

    expect(Array.from(firstLine.querySelectorAll('rt')).map((el) => el.textContent)).toEqual([
      'レシピ',
      'つくろう',
    ]);
    expect(firstLine).toHaveTextContent('reshipi');
    expect(firstLine).toHaveTextContent('结构直译（偷看）');
    expect(firstLine).toHaveTextContent(atejiLine.literalZh);
    expect(secondLine.querySelectorAll('rt')).toHaveLength(0);
    expect(secondLine).not.toHaveTextContent(chorus1.lines[1].literalZh);

    // Clicking line play triggers callback and sets activeLineId
    await user.click(within(secondLine).getByRole('button', { name: /播放本句/ }));
    expect(onPlayLine).toHaveBeenCalledWith(chorus1.lines[1]);
    expect(useAppStore.getState().activeLineId).toBe(chorus1.lines[1].id);

    // Primary CTA moves stage to breakdown
    await user.click(screen.getByRole('button', { name: /下一步：学/ }));
    expect(useAppStore.getState().stage).toBe('breakdown');
  });
});

describe('StudyWorkbench Variant C navigation, stages, FreeLyricsView, and shared progress', () => {
  beforeEach(() => {
    resetStore();
  });

  it('initializes on defaultSegmentId, pins recommended chorus first, and jumps freely across all 4 stages', async () => {
    const user = userEvent.setup();
    useAppStore.setState({ activeSegmentId: 'non-existent-seg', activeLineId: null });

    render(<StudyWorkbench pack={fixturePack} />);

    expect(useAppStore.getState().activeSegmentId).toBe('chorus-1');
    expect(useAppStore.getState().activeLineId).toBe('c1-l1');

    const rail = screen.getByTestId('segment-rail');
    expect(rail).toHaveAttribute('aria-label', '乐段导航');
    const segmentButtons = within(rail).getAllByTestId(/^segment-nav-/);
    expect(segmentButtons.map((el) => el.getAttribute('data-testid'))).toEqual([
      'segment-nav-chorus-1',
      'segment-nav-verse-1',
      'segment-nav-bridge',
      'segment-nav-chorus-2',
    ]);
    expect(segmentButtons[0]).toHaveTextContent('推荐首学');

    expect(screen.getByTestId('step1-hear-card')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /4.*验/ }));
    expect(useAppStore.getState().stage).toBe('sing');
    expect(screen.getByTestId('step4-sing-card')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /2.*学/ }));
    expect(useAppStore.getState().stage).toBe('breakdown');
    expect(screen.getByTestId('step2-breakdown-card')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /3.*测/ }));
    expect(useAppStore.getState().stage).toBe('recall');
    expect(screen.getByTestId('step3-recall-card')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /1.*听/ }));
    expect(useAppStore.getState().stage).toBe('hear');
    expect(screen.getByTestId('step1-hear-card')).toBeInTheDocument();

    // Pinned global ReadingAidControl stays mounted in the exact same position across all stages
    expect(screen.getByTestId('reading-aid-control')).toBeInTheDocument();
  });

  it('toggles between Guided flow and Free Lyrics workbench and opens TokenDetailPopover on token click', async () => {
    const user = userEvent.setup();
    render(<StudyWorkbench pack={fixturePack} />);

    await user.click(screen.getByRole('button', { name: /自由练习/ }));
    expect(useAppStore.getState().viewMode).toBe('free');

    const freeView = screen.getByTestId('free-lyrics-view');
    const sections = within(freeView).getAllByTestId(/^free-segment-/);
    expect(sections.map((el) => el.getAttribute('data-testid'))).toEqual([
      'free-segment-verse-1',
      'free-segment-chorus-1',
      'free-segment-bridge',
      'free-segment-chorus-2',
    ]);

    const chorusSection = screen.getByTestId('free-segment-chorus-1');
    const line1 = within(chorusSection).getByTestId('free-line-c1-l1');
    await user.click(within(line1).getByRole('button', { name: /魔法/ }));

    const popover = screen.getByTestId('token-detail-popover');
    expect(popover).toHaveTextContent('魔法');
    expect(popover).toHaveTextContent('レシピ');
    expect(popover).toHaveTextContent('reshipi');
    expect(popover).toHaveTextContent('原型');
    expect(popover).toHaveTextContent('词性');
    expect(popover).toHaveTextContent('名词');
    expect(popover).toHaveTextContent('食谱（义训唱音）');
    expect(popover).toHaveTextContent('当て字');

    await user.click(within(popover).getByRole('button', { name: /关闭/ }));
    expect(screen.queryByTestId('token-detail-popover')).not.toBeInTheDocument();

    // Return to guided flow via 四步走
    const backButtons = screen.getAllByRole('button', { name: /四步走/ });
    await user.click(backButtons[0]);
    expect(useAppStore.getState().viewMode).toBe('guided');
    expect(screen.getByTestId('step1-hear-card')).toBeInTheDocument();
  });

  it('wires Step1HearCard and FreeLyricsView inside StudyWorkbench directly to audioEngine playback, loop state, and live useActiveLineId', async () => {
    const user = userEvent.setup();
    let currentTime = 0;
    let snapshot: EngineSnapshot = {
      status: 'ready',
      songId: fixturePack.id,
      durationSec: fixturePack.durationSec,
      isPlaying: true,
      listeningMode: 'full',
      playbackRate: 1.0,
      loop: { mode: 'sequence' },
      degradedReason: null,
      errorMessage: null,
      loadProgress: null,
      pendingPlay: false,
      audioSource: null,
    };
    const stateListeners = new Set<(s: EngineSnapshot) => void>();
    const timeListeners = new Set<(t: number) => void>();
    const emitState = () => {
      for (const cb of stateListeners) {
        cb({ ...snapshot, loop: { ...snapshot.loop } });
      }
    };
    const emitTime = (t: number) => {
      currentTime = t;
      for (const cb of timeListeners) {
        cb(t);
      }
    };

    const fakeEngine = {
      getSnapshot: () => ({ ...snapshot, loop: { ...snapshot.loop } }),
      getCurrentTime: () => currentTime,
      subscribeState: (cb: (s: EngineSnapshot) => void) => {
        stateListeners.add(cb);
        return () => stateListeners.delete(cb);
      },
      subscribeTime: (cb: (t: number) => void) => {
        timeListeners.add(cb);
        return () => timeListeners.delete(cb);
      },
      play: vi.fn(async (offsetSec?: number) => {
        if (typeof offsetSec === 'number') {
          emitTime(offsetSec);
        }
      }),
      seek: vi.fn((t: number) => emitTime(t)),
      setLoop: vi.fn((loop: LoopConfig) => {
        snapshot = { ...snapshot, loop: { ...loop } };
        emitState();
      }),
    };

    const spy = vi
      .spyOn(engineInstance, 'getAudioEngine')
      .mockReturnValue(fakeEngine as unknown as DualStemAudioEngine);

    try {
      render(<StudyWorkbench pack={fixturePack} />);

      // Step 1: clicking play line calls audioEngine.play with line.startSec
      const line2 = chorus1.lines[1];
      const line3 = chorus1.lines[2];
      const hearLine2 = screen.getByTestId(`hear-line-${line2.id}`);
      await user.click(within(hearLine2).getByRole('button', { name: /播放本句/ }));
      expect(fakeEngine.play).toHaveBeenCalledWith(line2.startSec);
      expect(useAppStore.getState().activeLineId).toBe(line2.id);

      // Step 1: live playing-line highlight follows useActiveLineId
      act(() => {
        emitTime(line3.startSec + 0.2);
      });
      expect(screen.getByTestId(`hear-line-${line3.id}`)).toHaveAttribute('data-active', 'true');
      expect(screen.getByTestId(`hear-line-${line2.id}`)).toHaveAttribute('data-active', 'false');

      // Switch to FreeLyricsView
      await user.click(screen.getByRole('button', { name: /自由练习/ }));
      const verse1 = fixturePack.segments.find((s) => s.id === 'verse-1')!;
      const v1Line1 = verse1.lines[0];
      const freeV1Line1 = screen.getByTestId(`free-line-${v1Line1.id}`);

      // Clicking play line in FreeLyricsView invokes audioEngine.play and updates store
      fakeEngine.play.mockClear();
      await user.click(within(freeV1Line1).getByRole('button', { name: '播放本句' }));
      expect(fakeEngine.play).toHaveBeenCalledWith(v1Line1.startSec);
      expect(useAppStore.getState().activeSegmentId).toBe(verse1.id);
      expect(useAppStore.getState().activeLineId).toBe(v1Line1.id);

      // Live playing-line highlight in FreeLyricsView follows useActiveLineId
      act(() => {
        emitTime(line2.startSec + 0.1);
      });
      expect(screen.getByTestId(`free-line-${line2.id}`)).toHaveAttribute('data-active', 'true');
      expect(screen.getByTestId(`free-line-${v1Line1.id}`)).toHaveAttribute('data-active', 'false');

      // Toggling line loop updates audioEngine loop config and reflects engine state
      const loopBtn = within(freeV1Line1).getByRole('button', { name: '单句循环' });
      await user.click(loopBtn);
      expect(fakeEngine.setLoop).toHaveBeenLastCalledWith({
        mode: 'line',
        startSec: v1Line1.startSec,
        endSec: v1Line1.endSec,
      });
      expect(within(freeV1Line1).getByRole('button', { name: '循环中' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );

      // External engine loop change immediately updates FreeLyricsView (no drifting local state)
      act(() => {
        fakeEngine.setLoop({ mode: 'sequence' });
      });
      expect(within(freeV1Line1).getByRole('button', { name: '单句循环' })).toHaveAttribute(
        'aria-pressed',
        'false',
      );

      // Re-enable and click again to toggle off back to sequence
      await user.click(within(freeV1Line1).getByRole('button', { name: '单句循环' }));
      expect(within(freeV1Line1).getByRole('button', { name: '循环中' })).toBeInTheDocument();
      await user.click(within(freeV1Line1).getByRole('button', { name: '循环中' }));
      expect(fakeEngine.setLoop).toHaveBeenLastCalledWith({ mode: 'sequence' });
    } finally {
      spy.mockRestore();
    }
  });

  it('shows completion badge on both chorus-1 and chorus-2 via sharedProgressGroup', () => {
    useAppStore.getState().completeSegment(fixturePack.id, 'chorus', '去罗马音 · 纯伴奏通关');

    render(<StudyWorkbench pack={fixturePack} />);

    const chorus1Nav = screen.getByTestId('segment-nav-chorus-1');
    const chorus2Nav = screen.getByTestId('segment-nav-chorus-2');
    const verse1Nav = screen.getByTestId('segment-nav-verse-1');
    const bridgeNav = screen.getByTestId('segment-nav-bridge');

    expect(chorus1Nav).toHaveTextContent('已通关');
    expect(chorus1Nav).toHaveTextContent('去罗马音 · 纯伴奏通关');
    expect(chorus2Nav).toHaveTextContent('已通关');
    expect(chorus2Nav).toHaveTextContent('去罗马音 · 纯伴奏通关');
    expect(verse1Nav).not.toHaveTextContent('已通关');
    expect(bridgeNav).not.toHaveTextContent('已通关');
  });

  it('holds highlight smoothly from line 3 through inter-line gap into line 4 without flickering back to line 1', async () => {
    const user = userEvent.setup();
    const gappedPack: SongPackV1 = {
      ...fixturePack,
      defaultSegmentId: 'gapped',
      segments: [
        {
          ...chorus1,
          id: 'gapped',
          sharedProgressGroup: undefined,
          lines: [
            { ...chorus1.lines[0], id: 'g1', startSec: 1, endSec: 5 },
            { ...chorus1.lines[1], id: 'g2', startSec: 5.5, endSec: 9 },
            { ...chorus1.lines[2], id: 'g3', startSec: 9.5, endSec: 13 },
            { ...chorus1.lines[3], id: 'g4', startSec: 13.6, endSec: 17 },
          ],
        },
      ],
    };

    let currentTime = 0;
    const timeListeners = new Set<(t: number) => void>();
    const emitTime = (t: number) => {
      currentTime = t;
      for (const cb of timeListeners) cb(t);
    };

    const fakeEngine = {
      getSnapshot: () => ({
        status: 'ready',
        songId: gappedPack.id,
        durationSec: 20,
        isPlaying: true,
        listeningMode: 'full',
        playbackRate: 1.0,
        loop: { mode: 'sequence' },
        degradedReason: null,
        errorMessage: null,
        loadProgress: null,
        pendingPlay: false,
        audioSource: null,
      }),
      getCurrentTime: () => currentTime,
      subscribeState: () => () => undefined,
      subscribeTime: (cb: (t: number) => void) => {
        timeListeners.add(cb);
        return () => timeListeners.delete(cb);
      },
      play: vi.fn(async (offsetSec?: number) => {
        if (typeof offsetSec === 'number') emitTime(offsetSec);
      }),
      seek: vi.fn((t: number) => emitTime(t)),
      setLoop: vi.fn(),
    };

    const spy = vi
      .spyOn(engineInstance, 'getAudioEngine')
      .mockReturnValue(fakeEngine as unknown as DualStemAudioEngine);

    try {
      useAppStore.setState({ activeSegmentId: 'gapped', activeLineId: 'g1', stage: 'hear' });
      render(<StudyWorkbench pack={gappedPack} />);

      await user.click(within(screen.getByTestId('hear-line-g1')).getByRole('button', { name: /播放本句/ }));
      expect(screen.getByTestId('hear-line-g1')).toHaveAttribute('data-active', 'true');

      act(() => emitTime(6.0));
      expect(screen.getByTestId('hear-line-g2')).toHaveAttribute('data-active', 'true');

      act(() => emitTime(10.0));
      expect(screen.getByTestId('hear-line-g3')).toHaveAttribute('data-active', 'true');

      // Inter-line gap between g3 (13.0) and g4 (13.6): MUST hold g3, NEVER flash to g1
      act(() => emitTime(13.3));
      expect(screen.getByTestId('hear-line-g3')).toHaveAttribute('data-active', 'true');
      expect(screen.getByTestId('hear-line-g1')).toHaveAttribute('data-active', 'false');

      // Now enter g4 cleanly
      act(() => emitTime(13.7));
      expect(screen.getByTestId('hear-line-g4')).toHaveAttribute('data-active', 'true');
      expect(screen.getByTestId('hear-line-g3')).toHaveAttribute('data-active', 'false');
      expect(screen.getByTestId('hear-line-g1')).toHaveAttribute('data-active', 'false');
    } finally {
      spy.mockRestore();
    }
  });

  it('renders pinned mobile header with segment picker sheet and global reading aid trigger below 861px', async () => {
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
      render(<StudyWorkbench pack={fixturePack} />);

      const mobileHeader = screen.getByTestId('mobile-study-header');
      expect(mobileHeader).toBeInTheDocument();
      expect(screen.queryByTestId('segment-rail')).not.toBeInTheDocument();

      // Switch reading aid from pinned mobile header
      await user.click(screen.getByTestId('mobile-reading-aid-trigger'));
      const aidPanel = screen.getByTestId('mobile-reading-aid-panel');
      await user.click(within(aidPanel).getByRole('button', { name: '原生档' }));
      expect(useAppStore.getState().readingAid).toBe('native');

      // Open segment picker sheet and switch segment
      await user.click(screen.getByTestId('mobile-segment-trigger'));
      const sheet = screen.getByTestId('mobile-segment-sheet');
      await user.click(within(sheet).getByTestId('segment-nav-bridge'));
      expect(useAppStore.getState().activeSegmentId).toBe('bridge');
      expect(screen.queryByTestId('mobile-segment-sheet')).not.toBeInTheDocument();
    } finally {
      window.matchMedia = origMatchMedia;
    }
  });
});
