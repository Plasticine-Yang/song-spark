import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import recipeFixture from '../../../../content/songs/recipe-fixture/pack.json';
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

  it('supports switching reading aid, translation mode, per-line Peek, and advancing to Step 2 in Step1HearCard', async () => {
    const user = userEvent.setup();
    const onPlayLine = vi.fn();

    render(<Step1HearCard pack={fixturePack} segment={chorus1} onPlayLine={onPlayLine} />);

    const firstLine = screen.getByTestId(`hear-line-${atejiLine.id}`);
    expect(firstLine.querySelectorAll('rt')).toHaveLength(2);
    expect(firstLine).toHaveTextContent('reshipi');
    expect(firstLine).toHaveTextContent(atejiLine.naturalZh);

    // Switch to native reading aid and hidden translation
    await user.click(screen.getByRole('button', { name: '原生档' }));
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
    // Other line stays hidden
    expect(secondLine.querySelectorAll('rt')).toHaveLength(0);
    expect(secondLine).not.toHaveTextContent(chorus1.lines[1].literalZh);

    // Clicking line play triggers callback and sets activeLineId
    await user.click(within(secondLine).getByRole('button', { name: /播放本句/ }));
    expect(onPlayLine).toHaveBeenCalledWith(chorus1.lines[1]);
    expect(useAppStore.getState().activeLineId).toBe(chorus1.lines[1].id);

    // Primary CTA moves stage to breakdown
    await user.click(screen.getByRole('button', { name: /听完了，开始逐句拆解/ }));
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
    const segmentButtons = within(rail).getAllByTestId(/^segment-nav-/);
    expect(segmentButtons.map((el) => el.getAttribute('data-testid'))).toEqual([
      'segment-nav-chorus-1',
      'segment-nav-verse-1',
      'segment-nav-bridge',
      'segment-nav-chorus-2',
    ]);
    expect(segmentButtons[0]).toHaveTextContent('推荐首学');

    expect(screen.getByTestId('step1-hear-card')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /4.*跟唱验收/ }));
    expect(useAppStore.getState().stage).toBe('sing');
    expect(screen.getByTestId('step4-sing-card')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /2.*精学拆解/ }));
    expect(useAppStore.getState().stage).toBe('breakdown');
    expect(screen.getByTestId('step2-breakdown-card')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /3.*轻提取自测/ }));
    expect(useAppStore.getState().stage).toBe('recall');
    expect(screen.getByTestId('step3-recall-card')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /1.*听感入场/ }));
    expect(useAppStore.getState().stage).toBe('hear');
    expect(screen.getByTestId('step1-hear-card')).toBeInTheDocument();
  });

  it('toggles between Guided flow and Free Lyrics workbench and opens TokenDetailPopover on token click', async () => {
    const user = userEvent.setup();
    render(<StudyWorkbench pack={fixturePack} />);

    await user.click(screen.getByRole('button', { name: /整曲自由歌词台/ }));
    expect(useAppStore.getState().viewMode).toBe('free');

    const freeView = screen.getByTestId('free-lyrics-view');
    const sections = within(freeView).getAllByTestId(/^free-segment-/);
    // Song order preserved in free lyrics view
    expect(sections.map((el) => el.getAttribute('data-testid'))).toEqual([
      'free-segment-verse-1',
      'free-segment-chorus-1',
      'free-segment-bridge',
      'free-segment-chorus-2',
    ]);

    // Click the ateji token in chorus-1 line 1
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

    // Close popover
    await user.click(within(popover).getByRole('button', { name: /关闭/ }));
    expect(screen.queryByTestId('token-detail-popover')).not.toBeInTheDocument();

    // Return to guided flow
    await user.click(within(freeView).getByRole('button', { name: /返回闯关引导/ }));
    expect(useAppStore.getState().viewMode).toBe('guided');
    expect(screen.getByTestId('step1-hear-card')).toBeInTheDocument();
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
});
