import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import recipeFixture from '../../../../content/songs/recipe-fixture/pack.json';
import type { SongPackV1 } from '../../../domain/types';
import {
  clampRecallIndex,
  getInitialRecallMode,
  gradeChoiceSelection,
  shouldShowOptionReading,
  shouldSuggestDropRomaji,
  toggleFlipRevealed,
} from '../../../domain/recallLogic';
import { useAppStore } from '../../../store/useAppStore';
import { Step3RecallCard } from '../steps/Step3RecallCard';

const mockSetLoop = vi.fn();
const mockPlay = vi.fn().mockResolvedValue(undefined);

vi.mock('../../../audio/engineInstance', () => ({
  getAudioEngine: () => ({
    setLoop: mockSetLoop,
    play: mockPlay,
  }),
}));

const fixturePack = recipeFixture as SongPackV1;
const chorus1 = fixturePack.segments.find((s) => s.id === 'chorus-1')!;
const verse1 = fixturePack.segments.find((s) => s.id === 'verse-1')!;
const choiceItem = chorus1.recallItems[0]; // rec-c1-1: lineId c1-l1, type 'choice'
const flipItem = chorus1.recallItems[2]; // rec-c1-3: lineId c1-l4, type 'flip'

function resetStore() {
  useAppStore.setState({
    route: { name: 'study', songId: fixturePack.id },
    loadedPacks: { [fixturePack.id]: fixturePack },
    activeSegmentId: chorus1.id,
    activeLineId: chorus1.lines[0].id,
    stage: 'recall',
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

describe('recallLogic pure helpers', () => {
  it('grades choice selections accurately for correct, wrong, and out-of-range indices', () => {
    expect(gradeChoiceSelection(choiceItem, 0)).toEqual({
      isCorrect: true,
      selectedOption: { label: 'レシピ', reading: 'れしぴ', isCorrect: true },
      correctOption: { label: 'レシピ', reading: 'れしぴ', isCorrect: true },
    });

    expect(gradeChoiceSelection(choiceItem, 1)).toEqual({
      isCorrect: false,
      selectedOption: { label: '笑顔', reading: 'えがお', isCorrect: false },
      correctOption: { label: 'レシピ', reading: 'れしぴ', isCorrect: true },
    });

    expect(gradeChoiceSelection(choiceItem, 99)).toEqual({
      isCorrect: false,
      selectedOption: null,
      correctOption: { label: 'レシピ', reading: 'れしぴ', isCorrect: true },
    });

    expect(gradeChoiceSelection(choiceItem, -1)).toEqual({
      isCorrect: false,
      selectedOption: null,
      correctOption: { label: 'レシピ', reading: 'れしぴ', isCorrect: true },
    });
  });

  it('clamps recall item indices safely within [0, total - 1]', () => {
    expect(clampRecallIndex(-2, 3)).toBe(0);
    expect(clampRecallIndex(0, 3)).toBe(0);
    expect(clampRecallIndex(2, 3)).toBe(2);
    expect(clampRecallIndex(5, 3)).toBe(2);
    expect(clampRecallIndex(1, 0)).toBe(0);
    expect(clampRecallIndex(NaN, 3)).toBe(0);
  });

  it('suggests dropping romaji only at starter reading aid level', () => {
    expect(shouldSuggestDropRomaji('starter')).toBe(true);
    expect(shouldSuggestDropRomaji('intermediate')).toBe(false);
    expect(shouldSuggestDropRomaji('native')).toBe(false);
  });

  it('derives initial recall mode from item type and controls option reading visibility', () => {
    expect(getInitialRecallMode(choiceItem)).toBe('choice');
    expect(getInitialRecallMode(flipItem)).toBe('flip');
    expect(getInitialRecallMode(undefined)).toBe('choice');

    expect(shouldShowOptionReading('starter', false)).toBe(true);
    expect(shouldShowOptionReading('intermediate', false)).toBe(false);
    expect(shouldShowOptionReading('native', false)).toBe(false);
    expect(shouldShowOptionReading('intermediate', true)).toBe(true);
    expect(shouldShowOptionReading('native', true)).toBe(true);
  });

  it('toggles flip card reveal state', () => {
    expect(toggleFlipRevealed(false)).toBe(true);
    expect(toggleFlipRevealed(true)).toBe(false);
  });
});

describe('Step3RecallCard', () => {
  beforeEach(() => {
    resetStore();
    mockSetLoop.mockClear();
    mockPlay.mockClear();
  });

  it('switches freely between Choice and Flip modes with zero typing inputs', async () => {
    const user = userEvent.setup();
    const { container } = render(<Step3RecallCard pack={fixturePack} segment={chorus1} />);

    expect(container.querySelectorAll('input, textarea')).toHaveLength(0);
    expect(screen.getByText(choiceItem.promptJpWithBlank)).toBeInTheDocument();

    const flipModeBtn = screen.getByRole('button', { name: /遮挡翻牌/ });
    await user.click(flipModeBtn);
    expect(flipModeBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('recall-flip-card')).toBeInTheDocument();
    expect(container.querySelectorAll('input, textarea')).toHaveLength(0);

    const choiceModeBtn = screen.getByRole('button', { name: /听音点选/ });
    await user.click(choiceModeBtn);
    expect(choiceModeBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('recall-choice-options')).toBeInTheDocument();
  });

  it('gives instant feedback and reveals target meaning/reading in Choice mode, hiding option readings when above starter until answered', async () => {
    const user = userEvent.setup();
    useAppStore.setState({ readingAid: 'intermediate' });

    render(<Step3RecallCard pack={fixturePack} segment={chorus1} />);

    const options = screen.getByTestId('recall-choice-options');
    // Readings hidden before answering at intermediate level
    expect(options).not.toHaveTextContent('れしぴ');
    expect(options).not.toHaveTextContent('えがお');

    // Pick wrong option first
    await user.click(within(options).getByRole('button', { name: /笑顔/ }));

    const feedback = screen.getByTestId('recall-feedback');
    expect(feedback).toHaveTextContent(/再听|答错|不太对|正确答案/);
    expect(feedback).toHaveTextContent(choiceItem.targetSurface);
    expect(feedback).toHaveTextContent(choiceItem.targetReading);
    expect(feedback).toHaveTextContent(choiceItem.targetMeaningZh);
    // Readings revealed after answering
    expect(options).toHaveTextContent('れしぴ');

    // Next item -> pick correct answer
    await user.click(screen.getByRole('button', { name: /下一题/ }));
    const item2 = chorus1.recallItems[1];
    const options2 = screen.getByTestId('recall-choice-options');
    await user.click(within(options2).getByRole('button', { name: new RegExp(item2.options[0].label) }));

    const feedback2 = screen.getByTestId('recall-feedback');
    expect(feedback2).toHaveTextContent(/答对了/);
    expect(feedback2).toHaveTextContent(item2.targetSurface);
    expect(feedback2).toHaveTextContent(item2.targetMeaningZh);
  });

  it('reveals answer on flip and records self-evaluation in Flip mode', async () => {
    const user = userEvent.setup();
    render(<Step3RecallCard pack={fixturePack} segment={chorus1} />);

    await user.click(screen.getByRole('button', { name: /遮挡翻牌/ }));
    const flipCard = screen.getByTestId('recall-flip-card');

    expect(flipCard).not.toHaveTextContent(choiceItem.targetMeaningZh);
    await user.click(flipCard);

    expect(flipCard).toHaveTextContent(choiceItem.targetSurface);
    expect(flipCard).toHaveTextContent(choiceItem.targetReading);
    expect(flipCard).toHaveTextContent(choiceItem.targetMeaningZh);

    const masteredBtn = screen.getByRole('button', { name: '已掌握' });
    await user.click(masteredBtn);
    expect(masteredBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('recall-flip-status')).toHaveTextContent('已掌握');

    const retryBtn = screen.getByRole('button', { name: '再练一次' });
    await user.click(retryBtn);
    expect(retryBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('recall-flip-status')).toHaveTextContent('再练一次');
  });

  it('navigates items with bound-clamped buttons, resets on segment change, and advances to Step 4', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Step3RecallCard pack={fixturePack} segment={chorus1} />);

    const prevBtn = screen.getByRole('button', { name: /上一题/ });
    const nextBtn = screen.getByRole('button', { name: /下一题/ });

    expect(screen.getByTestId('recall-progress')).toHaveTextContent('1 / 3');
    expect(prevBtn).toBeDisabled();
    expect(nextBtn).not.toBeDisabled();

    await user.click(nextBtn);
    expect(screen.getByTestId('recall-progress')).toHaveTextContent('2 / 3');
    expect(prevBtn).not.toBeDisabled();

    await user.click(nextBtn);
    expect(screen.getByTestId('recall-progress')).toHaveTextContent('3 / 3');
    expect(nextBtn).toBeDisabled();
    expect(screen.getByText(flipItem.promptJpWithBlank)).toBeInTheDocument();

    // Switching segment resets item index and clears selection
    rerender(<Step3RecallCard pack={fixturePack} segment={verse1} />);
    expect(screen.getByTestId('recall-progress')).toHaveTextContent('1 / 2');
    expect(prevBtn).toBeDisabled();
    expect(screen.getByText(verse1.recallItems[0].promptJpWithBlank)).toBeInTheDocument();

    // Primary CTA advances to sing stage
    await user.click(screen.getByRole('button', { name: /进入跟唱验收/ }));
    expect(useAppStore.getState().stage).toBe('sing');
  });

  it('shows non-blocking starter-level nudge and switches readingAid to intermediate in one click', async () => {
    const user = userEvent.setup();
    render(<Step3RecallCard pack={fixturePack} segment={chorus1} />);

    const banner = screen.getByTestId('starter-romaji-banner');
    expect(banner).toBeInTheDocument();
    await user.click(within(banner).getByRole('button', { name: /切换到进阶档/ }));

    expect(useAppStore.getState().readingAid).toBe('intermediate');
    expect(screen.queryByTestId('starter-romaji-banner')).not.toBeInTheDocument();
  });

  it('replays the linked lyric line through audioEngine when clicking 重听该句原声', async () => {
    const user = userEvent.setup();
    render(<Step3RecallCard pack={fixturePack} segment={chorus1} />);

    const targetLine = chorus1.lines.find((line) => line.id === choiceItem.lineId)!;
    await user.click(screen.getByRole('button', { name: /重听该句原声/ }));

    expect(useAppStore.getState().activeLineId).toBe(targetLine.id);
    expect(mockSetLoop).toHaveBeenCalledWith({
      mode: 'line',
      startSec: targetLine.startSec,
      endSec: targetLine.endSec,
    });
    expect(mockPlay).toHaveBeenCalledWith(targetLine.startSec);
  });
});
