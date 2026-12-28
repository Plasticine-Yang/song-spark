import { useEffect, useState } from 'react';
import { IconArrowLeft, IconArrowRight, IconVolume } from '../../../components/Icons';
import { SegmentedCapsule } from '../../../components/SegmentedCapsule';
import { getAudioEngine } from '../../../audio/engineInstance';
import {
  clampRecallIndex,
  getInitialRecallMode,
  gradeChoiceSelection,
  shouldShowOptionReading,
  shouldShowOptionRomaji,
  toggleFlipRevealed,
} from '../../../domain/recallLogic';
import { kanaToRomaji } from '../../../domain/romajiMora';
import type { RecallItemType, SegmentV1, SongPackV1 } from '../../../domain/types';
import { useAppStore } from '../../../store/useAppStore';
import { MoraRomaji } from '../components/MoraRomaji';

export interface Step3RecallCardProps {
  pack: SongPackV1;
  segment: SegmentV1;
}

const RECALL_MODE_OPTIONS: ReadonlyArray<{ value: RecallItemType; label: string }> = [
  { value: 'choice', label: '听音点选' },
  { value: 'flip', label: '遮挡翻牌' },
];

export function Step3RecallCard({ segment }: Step3RecallCardProps) {
  const readingAid = useAppStore((s) => s.readingAid);
  const setActiveLineId = useAppStore((s) => s.setActiveLineId);
  const setStage = useAppStore((s) => s.setStage);

  const items = segment.recallItems;
  const total = items.length;

  const [itemIndex, setItemIndex] = useState(0);
  const [mode, setMode] = useState<RecallItemType>(() => getInitialRecallMode(items[0]));
  const [selectedOptionByItem, setSelectedOptionByItem] = useState<Record<string, number>>({});
  const [flippedByItem, setFlippedByItem] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setItemIndex(0);
    setMode(getInitialRecallMode(segment.recallItems[0]));
    setSelectedOptionByItem({});
    setFlippedByItem({});
  }, [segment.id]);

  const safeIndex = clampRecallIndex(itemIndex, total);
  const currentItem = items[safeIndex];
  const linkedLine = currentItem
    ? segment.lines.find((line) => line.id === currentItem.lineId)
    : undefined;

  const selectedOptionIndex = currentItem ? selectedOptionByItem[currentItem.id] : undefined;
  const hasAnswered = selectedOptionIndex !== undefined;
  const gradeResult =
    currentItem && hasAnswered ? gradeChoiceSelection(currentItem, selectedOptionIndex) : null;
  const showOptionReading = shouldShowOptionReading(readingAid, hasAnswered);
  const showOptionRomaji = shouldShowOptionRomaji(readingAid);
  const isFlipped = currentItem ? Boolean(flippedByItem[currentItem.id]) : false;

  const handleReplayLine = () => {
    if (!linkedLine) {
      return;
    }
    setActiveLineId(linkedLine.id);
    const engine = getAudioEngine();
    engine.setLoop({
      mode: 'line',
      startSec: linkedLine.startSec,
      endSec: linkedLine.endSec,
    });
    void engine.play(linkedLine.startSec);
  };

  const handleSelectOption = (optionIndex: number) => {
    if (!currentItem) {
      return;
    }
    setSelectedOptionByItem((prev) => ({ ...prev, [currentItem.id]: optionIndex }));
  };

  const handleToggleFlip = () => {
    if (!currentItem) {
      return;
    }
    setFlippedByItem((prev) => ({
      ...prev,
      [currentItem.id]: toggleFlipRevealed(Boolean(prev[currentItem.id])),
    }));
  };

  const handleNavigate = (delta: number) => {
    setItemIndex((prev) => clampRecallIndex(prev + delta, total));
  };

  return (
    <section data-testid="step3-recall-card" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-extrabold tracking-[-0.03em] text-[var(--pd-color-ink)]">
          {segment.title}
        </h2>

        <SegmentedCapsule
          ariaLabel="自测模式"
          options={RECALL_MODE_OPTIONS}
          value={mode}
          onChange={setMode}
          variant="light"
        />
      </div>

      {!currentItem ? (
        <div className="octo-card p-8 text-center text-sm text-[var(--pd-color-ink-muted)]">
          本乐段暂无自测题，可直接进入下一步验收。
        </div>
      ) : (
        <div className="octo-card space-y-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span
              data-testid="recall-progress"
              className="octo-nums rounded-full bg-[var(--pd-color-surface-recessed)] px-3 py-1 text-xs font-bold text-[var(--pd-color-ink)]"
            >
              {safeIndex + 1} / {total}
            </span>

            <button
              type="button"
              onClick={handleReplayLine}
              disabled={!linkedLine}
              className="octo-press inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--pd-color-coral-soft)] px-4 py-1.5 text-xs font-semibold text-[var(--pd-color-accent)] hover:bg-[var(--pd-color-accent)] hover:text-[var(--pd-color-accent-ink)] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
            >
              <IconVolume className="h-4 w-4" />
              <span>重听</span>
            </button>
          </div>

          <div className="rounded-[var(--pd-radius-md)] bg-[var(--pd-color-bg)] px-5 py-5 text-center">
            <p className="font-jp text-xl font-bold tracking-wide text-[var(--pd-color-ink)] sm:text-2xl">
              {currentItem.promptJpWithBlank}
            </p>
            {linkedLine && (
              <p className="mt-2.5 text-sm text-[var(--pd-color-ink-muted)]">
                {linkedLine.naturalZh}
              </p>
            )}
          </div>

          {mode === 'choice' ? (
            <div className="space-y-4">
              <div
                data-testid="recall-choice-options"
                className={`grid gap-3 ${
                  currentItem.options.length === 4
                    ? 'sm:grid-cols-2'
                    : 'sm:grid-cols-2 lg:grid-cols-3'
                }`}
              >
                {currentItem.options.map((option, idx) => {
                  const isSelected = selectedOptionIndex === idx;
                  const optionRomaji = showOptionRomaji ? kanaToRomaji(option.reading) : '';
                  const showKana = showOptionReading && option.reading !== option.label;
                  let stateStyle =
                    'border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] text-[var(--pd-color-ink)] hover:border-[var(--pd-color-accent)]/50';
                  if (hasAnswered) {
                    if (option.isCorrect) {
                      stateStyle =
                        'border-[var(--pd-color-success)] bg-[var(--pd-color-success)]/12 text-[var(--pd-color-ink)]';
                    } else if (isSelected) {
                      stateStyle =
                        'border-[var(--pd-color-danger)] bg-[var(--pd-color-danger)]/10 text-[var(--pd-color-danger)]';
                    } else {
                      stateStyle =
                        'border-[var(--pd-color-border)] bg-[var(--pd-color-bg)] text-[var(--pd-color-ink-muted)]';
                    }
                  }

                  return (
                    <button
                      key={`${currentItem.id}-opt-${idx}`}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleSelectOption(idx)}
                      className={`octo-press flex min-h-16 flex-col items-center justify-center rounded-[var(--pd-radius-md)] border px-4 py-3 text-center ${stateStyle}`}
                    >
                      <span className="font-jp text-base font-bold">{option.label}</span>
                      {showKana && (
                        <span className="font-jp mt-0.5 text-xs opacity-80">{option.reading}</span>
                      )}
                      {optionRomaji && (
                        <MoraRomaji
                          romaji={optionRomaji}
                          reading={option.reading}
                          className="mt-0.5 text-xs opacity-75"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {gradeResult && (
                <div
                  data-testid="recall-feedback"
                  role="status"
                  className={`octo-surface-enter rounded-[var(--pd-radius-md)] border p-4 text-sm ${
                    gradeResult.isCorrect
                      ? 'border-[var(--pd-color-success)]/40 bg-[var(--pd-color-success)]/10 text-[var(--pd-color-ink)]'
                      : 'border-[var(--pd-color-danger)]/40 bg-[var(--pd-color-danger)]/8 text-[var(--pd-color-ink)]'
                  }`}
                >
                  <p
                    className={`font-bold ${
                      gradeResult.isCorrect
                        ? 'text-[var(--pd-color-success)]'
                        : 'text-[var(--pd-color-danger)]'
                    }`}
                  >
                    {gradeResult.isCorrect
                      ? '答对了！耳朵抓得很准。'
                      : '不太对，再听一遍原声试试看～ 正确答案已为你揭晓：'}
                  </p>
                  <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
                    <span className="font-jp font-bold">{currentItem.targetSurface}</span>
                    <span className="text-[var(--pd-color-ink-muted)]">
                      读音：{currentItem.targetReading}
                    </span>
                    <span>释义：{currentItem.targetMeaningZh}</span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              data-testid="recall-flip-card"
              aria-expanded={isFlipped}
              onClick={handleToggleFlip}
              className={`octo-press flex min-h-40 w-full flex-col items-center justify-center rounded-[var(--pd-radius-md)] border-2 border-dashed px-6 py-6 text-center ${
                isFlipped
                  ? 'border-[var(--pd-color-accent)]/45 bg-[var(--pd-color-coral-soft)]/55 text-[var(--pd-color-ink)]'
                  : 'border-[var(--pd-color-border)] bg-[var(--pd-color-bg)] text-[var(--pd-color-ink-muted)] hover:border-[var(--pd-color-accent)]/45'
              }`}
            >
              {isFlipped ? (
                <div className="octo-surface-enter space-y-2">
                  <p className="text-xs font-semibold text-[var(--pd-color-accent)]">
                    点击可重新遮挡
                  </p>
                  <p className="font-jp text-2xl font-bold text-[var(--pd-color-ink)]">
                    {currentItem.targetSurface}
                  </p>
                  <p className="text-sm font-medium text-[var(--pd-color-ink)]">
                    读音：{currentItem.targetReading}
                  </p>
                  <p className="text-sm text-[var(--pd-color-ink-muted)]">
                    含义：{currentItem.targetMeaningZh}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <p className="text-base font-bold text-[var(--pd-color-ink)]">
                    点击翻牌查看答案
                  </p>
                  <p className="text-xs text-[var(--pd-color-ink-muted)]">
                    先在心里读出假名并回想意思，再核对
                  </p>
                </div>
              )}
            </button>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pd-color-border)] pt-4">
            <button
              type="button"
              disabled={safeIndex <= 0}
              onClick={() => handleNavigate(-1)}
              className="octo-press inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--pd-color-surface-recessed)] px-4 py-2 text-sm font-semibold text-[var(--pd-color-ink)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <IconArrowLeft className="h-3.5 w-3.5" />
              <span>上一题</span>
            </button>
            <button
              type="button"
              disabled={safeIndex >= total - 1}
              onClick={() => handleNavigate(1)}
              className="octo-press inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--pd-color-surface-recessed)] px-4 py-2 text-sm font-semibold text-[var(--pd-color-ink)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <span>下一题</span>
              <IconArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="flex justify-end pt-1">
        <button
          type="button"
          onClick={() => setStage('sing')}
          className="octo-press octo-dark-surface inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--pd-color-navy)] py-1.5 pr-1.5 pl-5 text-sm font-semibold text-[var(--pd-color-accent-ink)] hover:bg-[var(--pd-color-navy-soft)]"
        >
          <span>下一步：验</span>
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--pd-color-accent)] text-[var(--pd-color-accent-ink)]">
            <IconArrowRight className="h-4 w-4" />
          </span>
        </button>
      </div>
    </section>
  );
}
