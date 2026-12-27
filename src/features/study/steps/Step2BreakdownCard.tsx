import { useEffect } from 'react';
import { getAudioEngine } from '../../../audio/engineInstance';
import { getReadingAidVisibility } from '../../../domain/segments';
import type { SegmentV1, SongPackV1 } from '../../../domain/types';
import { useAppStore } from '../../../store/useAppStore';
import { ReadingAidControl } from '../components/ReadingAidControl';
import { TokenDetailPopover } from '../components/TokenDetailPopover';
import { TokenLine } from '../components/TokenLine';
import { ExpressionPanel } from './step2/ExpressionPanel';
import { LiteralTranslation } from './step2/LiteralTranslation';

export interface Step2BreakdownCardProps {
  pack: SongPackV1;
  segment: SegmentV1;
}

export function Step2BreakdownCard({ pack, segment }: Step2BreakdownCardProps) {
  const activeLineId = useAppStore((s) => s.activeLineId);
  const readingAid = useAppStore((s) => s.readingAid);
  const selectedTokenKey = useAppStore((s) => s.selectedTokenKey);
  const savedLines = useAppStore((s) => s.collections.lines);

  const setActiveLineId = useAppStore((s) => s.setActiveLineId);
  const setReadingAid = useAppStore((s) => s.setReadingAid);
  const setSelectedTokenKey = useAppStore((s) => s.setSelectedTokenKey);
  const toggleSavedLine = useAppStore((s) => s.toggleSavedLine);
  const setStage = useAppStore((s) => s.setStage);

  const lines = segment.lines;
  const matchedIndex = activeLineId ? lines.findIndex((line) => line.id === activeLineId) : -1;
  const currentIndex = matchedIndex >= 0 ? matchedIndex : 0;
  const currentLine = lines[currentIndex];

  useEffect(() => {
    if (matchedIndex < 0 && currentLine) {
      setActiveLineId(currentLine.id);
    }
  }, [matchedIndex, currentLine, setActiveLineId]);

  if (!currentLine) {
    return (
      <section
        data-testid="step2-breakdown-card"
        className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm"
      >
        <h2 className="text-lg font-semibold text-stone-900">Step 2 · 精学拆解（{segment.title}）</h2>
        <p className="mt-2 text-sm text-stone-500">当前乐段暂无可拆解的乐句。</p>
      </section>
    );
  }

  const isFirst = currentIndex === 0;
  const isLast = currentIndex === lines.length - 1;
  const visibility = getReadingAidVisibility(readingAid, false);
  const isLineSaved = savedLines.some(
    (item) =>
      item.songId === pack.id &&
      item.segmentId === segment.id &&
      item.lineId === currentLine.id,
  );

  const selectedPrefix = `${currentLine.id}:`;
  const selectedTokenIndex =
    selectedTokenKey && selectedTokenKey.startsWith(selectedPrefix)
      ? Number(selectedTokenKey.slice(selectedPrefix.length))
      : null;
  const selectedToken =
    selectedTokenIndex !== null && !Number.isNaN(selectedTokenIndex)
      ? currentLine.tokens[selectedTokenIndex]
      : undefined;

  const handleSelectToken = (index: number) => {
    const key = `${currentLine.id}:${index}`;
    setSelectedTokenKey(selectedTokenKey === key ? null : key);
  };

  const handlePrevLine = () => {
    if (!isFirst) {
      setActiveLineId(lines[currentIndex - 1].id);
    }
  };

  const handleNextLine = () => {
    if (!isLast) {
      setActiveLineId(lines[currentIndex + 1].id);
    }
  };

  const handleSlowVocalLoop = () => {
    const engine = getAudioEngine();
    engine.setListeningMode('vocal');
    engine.setPlaybackRate(0.75);
    engine.setLoop({
      mode: 'line',
      startSec: currentLine.startSec,
      endSec: currentLine.endSec,
    });
    engine.seek(currentLine.startSec);
    void engine.play(currentLine.startSec);
  };

  const handleToggleSaveLine = () => {
    toggleSavedLine({
      songId: pack.id,
      segmentId: segment.id,
      lineId: currentLine.id,
    });
  };

  return (
    <section
      data-testid="step2-breakdown-card"
      className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-5">
        <div className="min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
              Step 2 · 精学拆解
            </span>
            <span className="text-xs text-stone-500">{segment.title}</span>
          </div>
          <h2 className="mt-2.5 text-xl font-bold text-stone-900 sm:text-2xl">逐句拆解当前乐句</h2>
          <p className="mt-1 text-sm text-stone-600">
            先慢速听清纯人声咬字，再点击任意词块查看原型、词性与变形。
          </p>
        </div>

        <ReadingAidControl
          readingAid={readingAid}
          onReadingAidChange={setReadingAid}
          compact
        />
      </div>

      <div className="mt-5 rounded-2xl border border-stone-200 bg-stone-50/60 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrevLine}
              disabled={isFirst}
              className="min-h-10 rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-medium text-stone-700 transition hover:border-stone-300 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
            >
              ← 上一句
            </button>
            <span
              data-testid="line-carousel-index"
              className="min-w-12 text-center text-xs font-semibold text-stone-600 sm:text-sm"
            >
              {currentIndex + 1} / {lines.length}
            </span>
            <button
              type="button"
              onClick={handleNextLine}
              disabled={isLast}
              className="min-h-10 rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-medium text-stone-700 transition hover:border-stone-300 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
            >
              下一句 →
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSlowVocalLoop}
              className="min-h-10 rounded-xl border border-amber-300 bg-amber-50 px-3.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 sm:text-sm"
            >
              0.75x 纯人声循环
            </button>
            <button
              type="button"
              aria-pressed={isLineSaved}
              onClick={handleToggleSaveLine}
              className={`min-h-10 rounded-xl border px-3.5 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 sm:text-sm ${
                isLineSaved
                  ? 'border-amber-400 bg-amber-100 text-amber-900'
                  : 'border-stone-200 bg-white text-stone-600 hover:border-amber-300 hover:text-amber-800'
              }`}
            >
              {isLineSaved ? '★ 已收藏本句' : '☆ 收藏本句'}
            </button>
          </div>
        </div>

        <div className="mt-6 flex min-h-24 items-center justify-center rounded-xl border border-stone-200/80 bg-white px-4 py-6 sm:px-6">
          <TokenLine
            tokens={currentLine.tokens}
            showFurigana={visibility.showFurigana}
            showRomaji={visibility.showRomaji}
            interactive
            selectedTokenIndex={selectedTokenIndex}
            onSelectToken={handleSelectToken}
            size="lg"
            className="justify-center"
          />
        </div>

        {selectedToken && (
          <TokenDetailPopover
            token={selectedToken}
            onClose={() => setSelectedTokenKey(null)}
          />
        )}

        <div className="mt-5 grid gap-3 rounded-xl border border-stone-200/80 bg-white p-4 sm:grid-cols-2">
          <div>
            <span className="inline-block rounded bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600">
              自然意译
            </span>
            <p className="mt-1.5 text-sm font-medium leading-relaxed text-stone-900">
              {currentLine.naturalZh}
            </p>
          </div>
          <div className="border-t border-stone-100 pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
            <span className="inline-block rounded bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
              结构直译
            </span>
            <div className="mt-1.5">
              <LiteralTranslation text={currentLine.literalZh} />
            </div>
          </div>
        </div>

        {currentLine.lyricNotes && currentLine.lyricNotes.length > 0 && (
          <ul
            aria-label="歌词特殊现象说明"
            className="mt-4 space-y-2"
          >
            {currentLine.lyricNotes.map((note, idx) => (
              <li
                key={`${note.tag}-${idx}`}
                className="flex flex-wrap items-baseline gap-2 rounded-xl border border-amber-200/80 bg-amber-50/60 px-3.5 py-2.5 text-xs text-stone-700 sm:text-sm"
              >
                <span className="shrink-0 rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-amber-950">
                  {note.tag}
                </span>
                <span className="leading-relaxed">{note.text}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ExpressionPanel
        songId={pack.id}
        segmentId={segment.id}
        expressions={segment.expressions}
      />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-5">
        <p className="text-xs text-stone-500">拆解完本段乐句与可迁移表达后，试试轻提取自测。</p>
        <button
          type="button"
          onClick={() => setStage('recall')}
          className="min-h-11 rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-stone-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          进入轻提取自测 →
        </button>
      </div>
    </section>
  );
}
