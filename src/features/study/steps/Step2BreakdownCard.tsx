import { useEffect } from 'react';
import {
  IconArrowLeft,
  IconArrowRight,
  IconBookmark,
  IconVolume,
} from '../../../components/Icons';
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
      <section data-testid="step2-breakdown-card" className="octo-card p-6">
        <h2 className="font-display text-lg font-bold text-[var(--pd-color-ink)]">
          Step 2 · 精学拆解（{segment.title}）
        </h2>
        <p className="mt-2 text-sm text-[var(--pd-color-ink-muted)]">当前乐段暂无可拆解的乐句。</p>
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
    <section data-testid="step2-breakdown-card" className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-[var(--pd-color-coral-soft)] px-2.5 py-0.5 font-semibold text-[var(--pd-color-accent)]">
              Step 2 · 精学拆解
            </span>
            <span className="text-[var(--pd-color-ink-muted)]">{segment.title}</span>
          </div>
          <h2 className="font-display mt-2.5 text-2xl font-extrabold tracking-[-0.03em] text-[var(--pd-color-ink)]">
            逐句拆解当前乐句
          </h2>
          <p className="mt-1 text-sm text-[var(--pd-color-ink-muted)]">
            先慢速听清纯人声咬字，再点击任意词块查看原型、词性与变形。
          </p>
        </div>

        <ReadingAidControl readingAid={readingAid} onReadingAidChange={setReadingAid} compact />
      </div>

      <div className="octo-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrevLine}
              disabled={isFirst}
              className="octo-press inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--pd-color-surface-recessed)] px-3.5 text-xs font-semibold text-[var(--pd-color-ink)] hover:bg-[var(--pd-color-border)] disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
            >
              <IconArrowLeft className="h-3.5 w-3.5" />
              <span>上一句</span>
            </button>
            <span
              data-testid="line-carousel-index"
              className="octo-nums min-w-14 text-center text-xs font-bold text-[var(--pd-color-ink)] sm:text-sm"
            >
              {currentIndex + 1} / {lines.length}
            </span>
            <button
              type="button"
              onClick={handleNextLine}
              disabled={isLast}
              className="octo-press inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--pd-color-surface-recessed)] px-3.5 text-xs font-semibold text-[var(--pd-color-ink)] hover:bg-[var(--pd-color-border)] disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
            >
              <span>下一句</span>
              <IconArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSlowVocalLoop}
              className="octo-press inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--pd-color-coral-soft)] px-4 text-xs font-semibold text-[var(--pd-color-accent)] hover:bg-[var(--pd-color-accent)] hover:text-[var(--pd-color-accent-ink)] sm:text-sm"
            >
              <IconVolume className="h-4 w-4" />
              <span>0.75x 纯人声循环</span>
            </button>
            <button
              type="button"
              aria-pressed={isLineSaved}
              onClick={handleToggleSaveLine}
              className={`octo-press inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold sm:text-sm ${
                isLineSaved
                  ? 'border-[var(--pd-color-accent)] bg-[var(--pd-color-accent)] text-[var(--pd-color-accent-ink)]'
                  : 'border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] text-[var(--pd-color-ink-muted)] hover:border-[var(--pd-color-accent)]/40 hover:text-[var(--pd-color-ink)]'
              }`}
            >
              <IconBookmark filled={isLineSaved} className="h-3.5 w-3.5" />
              <span>{isLineSaved ? '已收藏本句' : '收藏本句'}</span>
            </button>
          </div>
        </div>

        <div className="mt-6 flex min-h-28 items-center justify-center rounded-[var(--pd-radius-md)] bg-[var(--pd-color-bg)] px-4 py-6 sm:px-6">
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
          <TokenDetailPopover token={selectedToken} onClose={() => setSelectedTokenKey(null)} />
        )}

        <div className="mt-5 grid gap-4 border-t border-[var(--pd-color-border)] pt-5 sm:grid-cols-2">
          <div>
            <span className="inline-block rounded-full bg-[var(--pd-color-surface-recessed)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--pd-color-ink-muted)]">
              自然意译
            </span>
            <p className="mt-2 text-sm font-medium leading-relaxed text-[var(--pd-color-ink)]">
              {currentLine.naturalZh}
            </p>
          </div>
          <div className="border-t border-[var(--pd-color-border)]/80 pt-4 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
            <span className="inline-block rounded-full bg-[var(--pd-color-coral-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--pd-color-accent)]">
              结构直译
            </span>
            <div className="mt-2">
              <LiteralTranslation text={currentLine.literalZh} />
            </div>
          </div>
        </div>

        {currentLine.lyricNotes && currentLine.lyricNotes.length > 0 && (
          <ul
            aria-label="歌词特殊现象说明"
            className="mt-5 space-y-2 border-t border-[var(--pd-color-border)] pt-4"
          >
            {currentLine.lyricNotes.map((note, idx) => (
              <li
                key={`${note.tag}-${idx}`}
                className="flex flex-wrap items-baseline gap-2.5 rounded-[var(--pd-radius-sm)] bg-[var(--pd-color-bg)] px-3.5 py-2.5 text-xs text-[var(--pd-color-ink)] sm:text-sm"
              >
                <span className="shrink-0 rounded-full bg-[var(--pd-color-coral-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--pd-color-accent)]">
                  {note.tag}
                </span>
                <span className="leading-relaxed text-[var(--pd-color-ink-muted)]">{note.text}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ExpressionPanel songId={pack.id} segmentId={segment.id} expressions={segment.expressions} />

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-xs text-[var(--pd-color-ink-muted)]">
          拆解完本段乐句与可迁移表达后，试试轻提取自测。
        </p>
        <button
          type="button"
          onClick={() => setStage('recall')}
          className="octo-press octo-dark-surface inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--pd-color-navy)] py-1.5 pr-1.5 pl-5 text-sm font-semibold text-[var(--pd-color-accent-ink)] hover:bg-[var(--pd-color-navy-soft)]"
        >
          <span>进入轻提取自测</span>
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--pd-color-accent)] text-[var(--pd-color-accent-ink)]">
            <IconArrowRight className="h-4 w-4" />
          </span>
        </button>
      </div>
    </section>
  );
}
