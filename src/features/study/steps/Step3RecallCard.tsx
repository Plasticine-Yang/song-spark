import { useEffect, useState } from 'react';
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
    <section
      data-testid="step3-recall-card"
      className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-5">
        <div className="min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
              Step 3 · 轻提取自测
            </span>
            <span className="text-xs text-stone-500">无需日文输入法 · 轻松回忆</span>
          </div>
          <h2 className="mt-2.5 text-xl font-bold text-stone-900 sm:text-2xl">{segment.title}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
            通过听音点选或遮挡翻牌，快速确认自己是否真正听懂并记住了本乐段的关键表达。
          </p>
        </div>

        <div
          role="group"
          aria-label="自测模式"
          className="inline-flex rounded-xl border border-stone-200 bg-stone-100/80 p-0.5"
        >
          <button
            type="button"
            aria-pressed={mode === 'choice'}
            onClick={() => setMode('choice')}
            className={`min-h-10 rounded-lg px-3 py-1.5 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 sm:text-sm ${
              mode === 'choice'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            听音点选 (Choice)
          </button>
          <button
            type="button"
            aria-pressed={mode === 'flip'}
            onClick={() => setMode('flip')}
            className={`min-h-10 rounded-lg px-3 py-1.5 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 sm:text-sm ${
              mode === 'flip'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            遮挡翻牌 (Flip)
          </button>
        </div>
      </div>

      {showStarterBanner && (
        <div
          data-testid="starter-romaji-banner"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-900"
        >
          <p className="leading-relaxed">
            当前注音档位为「起步档」。听熟这段后，不妨试试去掉罗马音，检验真正记住的假名与读音。
          </p>
          <button
            type="button"
            onClick={() => setReadingAid('intermediate')}
            className="min-h-10 shrink-0 rounded-lg border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-amber-900 shadow-xs transition hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            切换到进阶档（去罗马音）
          </button>
        </div>
      )}

      {!currentItem ? (
        <div className="mt-6 rounded-xl border border-dashed border-stone-200 bg-stone-50 p-6 text-center text-sm text-stone-600">
          本乐段暂未配置轻提取自测题，可直接进入跟唱验收。
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span
                data-testid="recall-progress"
                className="rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-700"
              >
                {safeIndex + 1} / {total}
              </span>
              <span className="text-xs text-stone-500">
                {mode === 'choice' ? '听原声后点选空缺处表达' : '先尝试回忆，再点击卡片翻面核对'}
              </span>
            </div>

            <button
              type="button"
              onClick={handleReplayLine}
              disabled={!linkedLine}
              className="min-h-10 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
            >
              🔊 重听该句原声
            </button>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-stone-50/70 px-5 py-6 text-center">
            <p className="text-xs font-medium text-stone-500">请补全乐句中的关键表达</p>
            <p className="mt-3 text-xl font-bold tracking-wide text-stone-900 sm:text-2xl">
              {currentItem.promptJpWithBlank}
            </p>
            {linkedLine && (
              <p className="mt-2.5 text-sm text-stone-500">语境提示：{linkedLine.naturalZh}</p>
            )}
          </div>

          {mode === 'choice' ? (
            <div className="space-y-4">
              <div
                data-testid="recall-choice-options"
                className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
              >
                {currentItem.options.map((option, idx) => {
                  const isSelected = selectedOptionIndex === idx;
                  let stateStyle =
                    'border-stone-200 bg-white text-stone-900 hover:border-amber-400 hover:bg-amber-50/40';
                  if (hasAnswered) {
                    if (option.isCorrect) {
                      stateStyle = 'border-emerald-400 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-200';
                    } else if (isSelected) {
                      stateStyle = 'border-rose-300 bg-rose-50 text-rose-950 ring-1 ring-rose-200';
                    } else {
                      stateStyle = 'border-stone-200 bg-stone-50 text-stone-500';
                    }
                  }

                  return (
                    <button
                      key={`${currentItem.id}-opt-${idx}`}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleSelectOption(idx)}
                      className={`flex min-h-14 flex-col items-center justify-center rounded-xl border px-4 py-3 text-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${stateStyle}`}
                    >
                      <span className="text-base font-semibold">{option.label}</span>
                      {showOptionReading && (
                        <span className="mt-0.5 text-xs opacity-80">{option.reading}</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {gradeResult && (
                <div
                  data-testid="recall-feedback"
                  role="status"
                  className={`rounded-xl border p-4 text-sm ${
                    gradeResult.isCorrect
                      ? 'border-emerald-200 bg-emerald-50/80 text-emerald-950'
                      : 'border-rose-200 bg-rose-50/80 text-rose-950'
                  }`}
                >
                  <p className="font-semibold">
                    {gradeResult.isCorrect
                      ? '答对了！耳朵抓得很准。'
                      : '不太对，再听一遍原声试试看～ 正确答案已为你揭晓：'}
                  </p>
                  <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
                    <span className="font-bold">{currentItem.targetSurface}</span>
                    <span className="opacity-85">读音：{currentItem.targetReading}</span>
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
                className={`flex min-h-36 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-6 text-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                  isFlipped
                    ? 'border-amber-300 bg-amber-50/60 text-stone-900'
                    : 'border-stone-300 bg-white text-stone-600 hover:border-amber-400 hover:bg-stone-50'
                }`}
              >
                {isFlipped ? (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-amber-800">点击可重新遮挡</p>
                    <p className="text-2xl font-bold text-stone-900">{currentItem.targetSurface}</p>
                    <p className="text-sm font-medium text-stone-700">
                      读音：{currentItem.targetReading}
                    </p>
                    <p className="text-sm text-stone-600">含义：{currentItem.targetMeaningZh}</p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <p className="text-base font-semibold text-stone-800">点击翻牌查看答案</p>
                    <p className="text-xs text-stone-500">先在心里读出假名并回想意思，再核对</p>
                  </div>
                )}
              </button>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={currentFlipEval === 'mastered'}
                    onClick={() => handleFlipEval('mastered')}
                    className={`min-h-10 rounded-xl border px-4 py-2 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 sm:text-sm ${
                      currentFlipEval === 'mastered'
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    }`}
                  >
                    已掌握
                  </button>
                  <button
                    type="button"
                    aria-pressed={currentFlipEval === 'retry'}
                    onClick={() => handleFlipEval('retry')}
                    className={`min-h-10 rounded-xl border px-4 py-2 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 sm:text-sm ${
                      currentFlipEval === 'retry'
                        ? 'border-amber-500 bg-amber-500 text-white'
                        : 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
                    }`}
                  >
                    再练一次
                  </button>
                </div>

                {currentFlipEval && (
                  <span
                    data-testid="recall-flip-status"
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      currentFlipEval === 'mastered'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    已标记：{currentFlipEval === 'mastered' ? '已掌握' : '再练一次'}
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              disabled={safeIndex <= 0}
              onClick={() => handleNavigate(-1)}
              className="min-h-10 rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition hover:border-stone-300 hover:bg-stone-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 disabled:cursor-not-allowed disabled:opacity-45"
            >
              ← 上一题
            </button>
            <button
              type="button"
              disabled={safeIndex >= total - 1}
              onClick={() => handleNavigate(1)}
              className="min-h-10 rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition hover:border-stone-300 hover:bg-stone-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 disabled:cursor-not-allowed disabled:opacity-45"
            >
              下一题 →
            </button>
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-5">
        <p className="text-xs text-stone-500">自测不计分，随时可以去下一步跟唱巩固。</p>
        <button
          type="button"
          onClick={() => setStage('sing')}
          className="min-h-11 rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-stone-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          进入跟唱验收 →
        </button>
      </div>
    </section>
  );
}
