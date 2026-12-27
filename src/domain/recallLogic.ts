import type { ReadingAidLevel, RecallItemType, RecallItemV1, RecallOptionV1 } from './types';

export interface ChoiceGradeResult {
  isCorrect: boolean;
  selectedOption: RecallOptionV1 | null;
  correctOption: RecallOptionV1 | null;
}

export function gradeChoiceSelection(item: RecallItemV1, optionIndex: number): ChoiceGradeResult {
  const correctOption = item.options.find((opt) => opt.isCorrect) ?? null;
  const selectedOption =
    Number.isInteger(optionIndex) && optionIndex >= 0 && optionIndex < item.options.length
      ? item.options[optionIndex]
      : null;

  return {
    isCorrect: selectedOption?.isCorrect ?? false,
    selectedOption,
    correctOption,
  };
}

export function clampRecallIndex(index: number, total: number): number {
  if (!Number.isFinite(total) || total <= 0) {
    return 0;
  }
  if (!Number.isFinite(index)) {
    return 0;
  }
  const truncated = Math.trunc(index);
  return Math.max(0, Math.min(total - 1, truncated));
}

export function shouldSuggestDropRomaji(readingAid: ReadingAidLevel): boolean {
  return readingAid === 'starter';
}

export function getInitialRecallMode(item: Pick<RecallItemV1, 'type'> | undefined): RecallItemType {
  return item?.type === 'flip' ? 'flip' : 'choice';
}

export function shouldShowOptionReading(readingAid: ReadingAidLevel, hasAnswered: boolean): boolean {
  return readingAid === 'starter' || hasAnswered;
}

export function toggleFlipRevealed(revealed: boolean): boolean {
  return !revealed;
}
