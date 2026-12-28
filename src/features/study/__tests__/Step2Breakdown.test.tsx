import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import recipeFixture from '../../../test/fixtures/recipe-fixture-pack.json';
import type { SongPackV1 } from '../../../domain/types';
import { useAppStore } from '../../../store/useAppStore';
import { Step2BreakdownCard } from '../steps/Step2BreakdownCard';

const mockEngine = {
  setListeningMode: vi.fn(),
  setPlaybackRate: vi.fn(),
  setLoop: vi.fn(),
  seek: vi.fn(),
  play: vi.fn().mockResolvedValue(undefined),
  registerExclusiveAudio: vi.fn(() => () => undefined),
  claimAudioFocus: vi.fn(),
};

const mockTtsIdleSnapshot = { status: 'idle' as const, activeKey: null, errorMessage: null };
const mockTtsPlayer = {
  getSnapshot: vi.fn(() => mockTtsIdleSnapshot),
  subscribe: vi.fn(() => () => undefined),
  toggle: vi.fn().mockResolvedValue(undefined),
  stop: vi.fn(),
};

vi.mock('../../../audio/engineInstance', () => ({
  getAudioEngine: () => mockEngine,
}));

vi.mock('../../../audio/ttsPlayer', async () => {
  const actual = await vi.importActual<typeof import('../../../audio/ttsPlayer')>(
    '../../../audio/ttsPlayer',
  );
  return {
    ...actual,
    getTtsPlayer: () => mockTtsPlayer,
  };
});

const fixturePack = recipeFixture as SongPackV1;
const chorus1 = fixturePack.segments.find((s) => s.id === 'chorus-1')!;

function resetStore() {
  useAppStore.setState({
    route: { name: 'study', songId: fixturePack.id },
    loadedPacks: { [fixturePack.id]: fixturePack },
    activeSegmentId: chorus1.id,
    activeLineId: chorus1.lines[0].id,
    stage: 'breakdown',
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

describe('Step2BreakdownCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetStore();
  });

  it('navigates lyric lines with boundary disabling, triggers 0.75x vocal loop, switches reading aid, and toggles saved line', async () => {
    const user = userEvent.setup();
    render(<Step2BreakdownCard pack={fixturePack} segment={chorus1} />);

    const prevBtn = screen.getByRole('button', { name: /上一句/ });
    const nextBtn = screen.getByRole('button', { name: /下一句/ });

    // Boundary check at first line
    expect(prevBtn).toBeDisabled();
    expect(nextBtn).toBeEnabled();
    expect(screen.getByText(`1 / ${chorus1.lines.length}`)).toBeInTheDocument();
    expect(screen.getByText(chorus1.lines[0].naturalZh)).toBeInTheDocument();

    // Advance to second line
    await user.click(nextBtn);
    expect(prevBtn).toBeEnabled();
    expect(useAppStore.getState().activeLineId).toBe(chorus1.lines[1].id);
    expect(screen.getByText(`2 / ${chorus1.lines.length}`)).toBeInTheDocument();
    expect(screen.getByText(chorus1.lines[1].naturalZh)).toBeInTheDocument();

    // One-click 0.75x pure vocal line loop configures engine and starts at line.startSec
    await user.click(screen.getByRole('button', { name: /0\.75x 纯人声循环/ }));
    expect(mockEngine.setListeningMode).toHaveBeenCalledWith('vocal');
    expect(mockEngine.setPlaybackRate).toHaveBeenCalledWith(0.75);
    expect(mockEngine.setLoop).toHaveBeenCalledWith({
      mode: 'line',
      startSec: chorus1.lines[1].startSec,
      endSec: chorus1.lines[1].endSec,
    });
    expect(mockEngine.seek).not.toHaveBeenCalled();
    expect(mockEngine.play).toHaveBeenCalledWith(chorus1.lines[1].startSec);

    // In-card quick ReadingAidControl switching updates store & rendered reading aids
    const aidControl = screen.getByTestId('reading-aid-control');
    expect(
      screen.getByText((_, el) => el?.getAttribute('data-romaji') === 'egao'),
    ).toBeInTheDocument(); // starter shows romaji
    await user.click(within(aidControl).getByRole('button', { name: '进阶档' }));
    expect(useAppStore.getState().readingAid).toBe('intermediate');
    expect(
      screen.queryByText((_, el) => el?.getAttribute('data-romaji') === 'egao'),
    ).not.toBeInTheDocument();

    await user.click(within(aidControl).getByRole('button', { name: '原生档' }));
    expect(useAppStore.getState().readingAid).toBe('native');
    expect(screen.queryByText('えがお')).not.toBeInTheDocument();

    // Save current line toggle
    const saveLineBtn = screen.getByRole('button', { name: /收藏本句/ });
    expect(saveLineBtn).toHaveAttribute('aria-pressed', 'false');
    await user.click(saveLineBtn);
    expect(screen.getByRole('button', { name: /已收藏本句/ })).toHaveAttribute('aria-pressed', 'true');
    expect(useAppStore.getState().collections.lines).toHaveLength(1);
    expect(useAppStore.getState().collections.lines[0]).toMatchObject({
      songId: fixturePack.id,
      segmentId: chorus1.id,
      lineId: chorus1.lines[1].id,
    });

    await user.click(screen.getByRole('button', { name: /已收藏本句/ }));
    expect(useAppStore.getState().collections.lines).toHaveLength(0);

    // Advance to final line -> nextBtn becomes disabled
    await user.click(nextBtn);
    await user.click(nextBtn);
    expect(screen.getByText(`${chorus1.lines.length} / ${chorus1.lines.length}`)).toBeInTheDocument();
    expect(nextBtn).toBeDisabled();
    expect(prevBtn).toBeEnabled();

    // CTA transitions stage to recall
    await user.click(screen.getByRole('button', { name: /进入轻提取自测/ }));
    expect(useAppStore.getState().stage).toBe('recall');
  });

  it('opens TokenDetailPopover on token click and renders naturalZh, highlighted literalZh, and lyricNotes', async () => {
    const user = userEvent.setup();
    render(<Step2BreakdownCard pack={fixturePack} segment={chorus1} />);

    // Both naturalZh and literalZh are visible with bracketed segments highlighted
    const c1l1 = chorus1.lines[0];
    expect(screen.getByText('自然意译')).toBeInTheDocument();
    expect(screen.getByText(c1l1.naturalZh)).toBeInTheDocument();
    expect(screen.getByText('结构直译')).toBeInTheDocument();

    const literalBox = screen.getByTestId('literal-translation');
    expect(literalBox).toHaveTextContent(c1l1.literalZh);
    const highlightedBracket = within(literalBox).getByText('[料理]');
    expect(highlightedBracket).toHaveAttribute('data-omitted-particle', 'true');

    // All lyricNotes render with tag badges and explanation text
    for (const note of c1l1.lyricNotes ?? []) {
      expect(screen.getByText(note.tag)).toBeInTheDocument();
      expect(screen.getByText(note.text)).toBeInTheDocument();
    }

    // Click ateji token 「魔法」 -> TokenDetailPopover displays lemma, pos, atejiNote, glossZh
    await user.click(screen.getByRole('button', { name: /魔法/ }));
    const popover = screen.getByTestId('token-detail-popover');
    expect(within(popover).getByText('原型').parentElement).toHaveTextContent('レシピ');
    expect(within(popover).getByText('名词')).toBeInTheDocument();
    expect(within(popover).getByText(/食谱（义训唱音）/)).toBeInTheDocument();
    expect(within(popover).getByText(/强化浪漫感/)).toBeInTheDocument();

    // Click conjugated token 「作ろう」 -> shows conjugation
    await user.click(screen.getByRole('button', { name: /作ろう/ }));
    const updatedPopover = screen.getByTestId('token-detail-popover');
    expect(within(updatedPopover).getByText('作る')).toBeInTheDocument();
    expect(within(updatedPopover).getByText('动词')).toBeInTheDocument();
    expect(within(updatedPopover).getByText('意志形')).toBeInTheDocument();
    expect(within(updatedPopover).getByText('一起做吧')).toBeInTheDocument();

    // Advancing to line 2 highlights bracketed omitted particle [を] and clears selected token
    await user.click(screen.getByRole('button', { name: /下一句/ }));
    expect(screen.queryByTestId('token-detail-popover')).not.toBeInTheDocument();
    const line2Literal = screen.getByTestId('literal-translation');
    expect(within(line2Literal).getByText('[を]')).toHaveAttribute('data-omitted-particle', 'true');
    expect(screen.getByText('省略助词')).toBeInTheDocument();
  });

  it('lists all segment expressions via tabs, switches details, toggles saved expression, triggers TTS, and stops TTS on unmount', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Step2BreakdownCard pack={fixturePack} segment={chorus1} />);

    // All 3 expressions in chorus-1 are rendered as selectable tabs
    const tablist = screen.getByRole('tablist', { name: /可迁移表达/ });
    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs).toHaveLength(chorus1.expressions.length);
    for (const expr of chorus1.expressions) {
      expect(within(tablist).getByRole('tab', { name: new RegExp(expr.jp) })).toBeInTheDocument();
    }

    // First expression details visible by default
    const [expr1, expr2, expr3] = chorus1.expressions;
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByText(expr1.reading)).toBeInTheDocument();
    expect(
      within(panel).getByText((_, el) => el?.getAttribute('data-romaji') === expr1.romaji),
    ).toBeInTheDocument();
    expect(within(panel).getByText(expr1.meaningZh)).toBeInTheDocument();
    expect(within(panel).getByText(expr1.usageNote)).toBeInTheDocument();
    expect(within(panel).getByText(expr1.dailyExampleJp)).toBeInTheDocument();
    expect(within(panel).getByText(expr1.dailyExampleReading)).toBeInTheDocument();
    expect(within(panel).getByText(expr1.dailyExampleZh)).toBeInTheDocument();

    // Switch to 2nd expression
    await user.click(within(tablist).getByRole('tab', { name: new RegExp(expr2.jp) }));
    expect(within(tablist).getByRole('tab', { name: new RegExp(expr2.jp) })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(within(screen.getByRole('tabpanel')).getByText(expr2.dailyExampleJp)).toBeInTheDocument();

    // Trigger TTS playback for 2nd expression
    await user.click(screen.getByRole('button', { name: /听口语参考音/ }));
    expect(mockTtsPlayer.toggle).toHaveBeenCalledWith(fixturePack.id, expr2);

    // Save 2nd expression
    const saveExprBtn = screen.getByRole('button', { name: /收藏表达/ });
    expect(saveExprBtn).toHaveAttribute('aria-pressed', 'false');
    await user.click(saveExprBtn);
    expect(screen.getByRole('button', { name: /已收藏/ })).toHaveAttribute('aria-pressed', 'true');
    expect(useAppStore.getState().collections.expressions).toHaveLength(1);
    expect(useAppStore.getState().collections.expressions[0]).toMatchObject({
      songId: fixturePack.id,
      segmentId: chorus1.id,
      exprId: expr2.id,
    });

    // Switch to 3rd expression and verify all details render
    await user.click(within(tablist).getByRole('tab', { name: new RegExp(expr3.jp) }));
    expect(within(screen.getByRole('tabpanel')).getByText(expr3.dailyExampleZh)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /收藏表达/ })).toHaveAttribute('aria-pressed', 'false');

    // Unmounting Step 2 stops any active TTS playback
    unmount();
    expect(mockTtsPlayer.stop).toHaveBeenCalled();
  });
});
