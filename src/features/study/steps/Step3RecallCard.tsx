import { useEffect, useState } from 'react';
import { IconArrowLeft, IconArrowRight, IconVolume } from '../../../components/Icons';
import { SegmentedCapsule } from '../../../components/SegmentedCapsule';
import { getAudioEngine } from '../../../audio/engineInstance';
import {
  clampRecallIndex,
  getInitialRecallMode,
  gradeChoiceSelection,
  shouldShowOptionReading,
  shouldSuggestDropRomaji,
  toggleFlipRevealed,
} from '../../../domain/recallLogic';
import type { RecallItemType, SegmentV1, SongPackV1 } from '../../../domain/types';
import { useAppStore } from '../../../store/useAppStore';

export interface Step3RecallCardProps {
  pack: SongPackV1;
  segment: SegmentV1;
}

type FlipEvaluation = 'mastered' | 'retry';

const RECALL_MODE_OPTIONS: ReadonlyArray<{ value: RecallItemType; label: string }> = [
  { value: 'choice', label: '听音点选 (Choice)' },
  { value: 'flip', label: '遮挡翻牌 (Flip)' },
];

export function Step3RecallCard({ segment }: Step3RecallCardProps) {
  const readingAid = useAppStore((s) => s.readingAid);
  const setReadingAid = useAppStore((s) => s.setReadingAid);
  const setActiveLineId = useAppStore((s) => s.setActiveLineId);
  const setStage = useAppStore((s) => s.setStage);

  const items = segment.recallItems;
  const total = items.length;

  const [itemIndex, setItemIndex] = useState(0);
  const [mode, setMode] = useState<RecallItemType>(() => getInitialRecallMode(items[0]));
  const [selectedOptionByItem, setSelectedOptionByItem] = useState<Record<string, number>>({});
  const [flippedByItem, setFlippedByItem] = useState<Record<string, boolean>>({});
  const [flipEvalByItem, setFlipEvalByItem] = useState<Record<string, FlipEvaluation>>({});

  useEffect(() => {
    setItemIndex(0);
    setMode(getInitialRecallMode(segment.recallItems[0]));
    setSelectedOptionByItem({});
    setFlippedByItem({});
    setFlipEvalByItem({});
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
  const isFlipped = currentItem ? Boolean(flippedByItem[currentItem.id]) : false;
  const currentFlipEval = currentItem ? flipEvalByItem[currentItem.id] : undefined;
  const showStarterBanner = shouldSuggestDropRomaji(readingAid);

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

  const handleFlipEval = (value: FlipEvaluation) => {
    if (!currentItem) {
      return;
    }
    setFlipEvalByItem((prev) => ({ ...prev, [currentItem.id]: value }));
  };

  const handleNavigate = (delta: number) => {
    setItemIndex((prev) => clampRecallIndex(prev + delta, total));
  };

  return (
    <section data-testid="step3-recall-card" className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-[var(--pd-color-coral-soft)] px-2.5 py-0.5 font-semibold text-[var(--pd-color-accent)]">
              Step 3 · 轻提取自测
            </span>
            <span className="text-[var(--pd-color-ink-muted)]">无需日文输入法 · 轻松回忆</span>
          </div>
          <h2 className="font-display mt-2.5 text-2xl font-extrabold tracking-[-0.03em] text-[var(--pd-color-ink)]">
            {segment.title}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--pd-color-ink-muted)]">
            通过听音点选或遮挡翻牌，快速确认自己是否真正听懂并记住了关键表达。
          </p>
        </div>

        <SegmentedCapsule
          ariaLabel="自测模式"
          options={RECALL_MODE_OPTIONS}
          value={mode}
          onChange={setMode}
          variant="light"
        />
      </div>

      {showStarterBanner && (
        <div
          data-testid="starter-romaji-banner"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--pd-radius-md)] bg-[var(--pd-color-coral-soft)] px-4 py-3 text-sm text-[var(--pd-color-ink)]"
        >
          <p className="leading-relaxed">
            当前注音档位为「起步档」。听熟这段后，不妨试试去掉罗马音，检验真正记住的读音。
          </p>
          <button
            type="button"
            onClick={() => setReadingAid('intermediate')}
            className="octo-press min-h-10 shrink-0 rounded-full bg-[var(--pd-color-accent)] px-4 py-1.5 text-xs font-semibold text-[var(--pd-color-accent-ink)]"
          >
            切换到进阶档（去罗马音）
          </button>
        </div>
      )}

      {!currentItem ? (
        <div className="octo-card p-8 text-center text-sm text-[var(--pd-color-ink-muted)]">
          本乐段暂未配置轻提取自测题，可直接进入跟唱验收。
        </div>
      ) : (
        <div className="octo-card space-y-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                data-testid="recall-progress"
                className="octo-nums rounded-full bg-[var(--pd-color-surface-recessed)] px-3 py-1 text-xs font-bold text-[var(--pd-color-ink)]"
              >
                {safeIndex + 1} / {total}
              </span>
              <span className="text-xs text-[var(--pd-color-ink-muted)]">
                {mode === 'choice' ? '听原声后点选空缺处表达' : '先尝试回忆，再点击卡片翻面核对'}
              </span>
            </div>

            <button
              type="button"
              onClick={handleReplayLine}
              disabled={!linkedLine}
              className="octo-press inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--pd-color-coral-soft)] px-4 py-1.5 text-xs font-semibold text-[var(--pd-color-accent)] hover:bg-[var(--pd-color-accent)] hover:text-[var(--pd-color-accent-ink)] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
            >
              <IconVolume className="h-4 w-4" />
              <span>重听该句原声</span>
            </button>
          </div>

          <div className="rounded-[var(--pd-radius-md)] bg-[var(--pd-color-bg)] px-5 py-7 text-center">
            <p className="text-xs font-semibold text-[var(--pd-color-ink-muted)]">
              请补全乐句中的关键表达
            </p>
            <p className="font-jp mt-3 text-xl font-bold tracking-wide text-[var(--pd-color-ink)] sm:text-2xl">
              {currentItem.promptJpWithBlank}
            </p>
            {linkedLine && (
              <p className="mt-2.5 text-sm text-[var(--pd-color-ink-muted)]">
                语境提示：{linkedLine.naturalZh}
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
                      {showOptionReading && (
                        <span className="font-jp mt-0.5 text-xs opacity-80">{option.reading}</span>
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
            <div className="space-y-4">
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

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={currentFlipEval === 'mastered'}
                    onClick={() => handleFlipEval('mastered')}
                    className={`octo-press min-h-10 rounded-full border px-4 py-2 text-xs font-semibold sm:text-sm ${
                      currentFlipEval === 'mastered'
                        ? 'border-[var(--pd-color-success)] bg-[var(--pd-color-success)] text-[var(--pd-color-accent-ink)]'
                        : 'border-[var(--pd-color-success)]/35 bg-[var(--pd-color-success)]/10 text-[var(--pd-color-success)]'
                    }`}
                  >
                    已掌握
                  </button>
                  <button
                    type="button"
                    aria-pressed={currentFlipEval === 'retry'}
                    onClick={() => handleFlipEval('retry')}
                    className={`octo-press min-h-10 rounded-full border px-4 py-2 text-xs font-semibold sm:text-sm ${
                      currentFlipEval === 'retry'
                        ? 'border-[var(--pd-color-accent)] bg-[var(--pd-color-accent)] text-[var(--pd-color-accent-ink)]'
                        : 'border-[var(--pd-color-accent)]/35 bg-[var(--pd-color-coral-soft)] text-[var(--pd-color-accent)]'
                    }`}
                  >
                    再练一次
                  </button>
                </div>

                {currentFlipEval && (
                  <span
                    data-testid="recall-flip-status"
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      currentFlipEval === 'mastered'
                        ? 'bg-[var(--pd-color-success)]/12 text-[var(--pd-color-success)]'
                        : 'bg-[var(--pd-color-coral-soft)] text-[var(--pd-color-accent)]'
                    }`}
                  >
                    已标记：{currentFlipEval === 'mastered' ? '已掌握' : '再练一次'}
                  </span>
                )}
              </div>
            </div>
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

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-xs text-[var(--pd-color-ink-muted)]">
          自测不计分，随时可以去下一步跟唱巩固。
        </p>
        <button
          type="button"
          onClick={() => setStage('sing')}
          className="octo-press octo-dark-surface inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--pd-color-navy)] py-1.5 pr-1.5 pl-5 text-sm font-semibold text-[var(--pd-color-accent-ink)] hover:bg-[var(--pd-color-navy-soft)]"
        >
          <span>进入跟唱验收</span>
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--pd-color-accent)] text-[var(--pd-color-accent-ink)]">
            <IconArrowRight className="h-4 w-4" />
          </span>
        </button>
      </div>
    </section>
  );
}
