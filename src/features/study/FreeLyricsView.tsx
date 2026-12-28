import { useEffect, useMemo, useState } from 'react';
import { IconArrowLeft } from '../../components/Icons';
import { getAudioEngine } from '../../audio/engineInstance';
import type { LoopConfig } from '../../audio/loopMath';
import { useActiveLineId } from '../../audio/useActiveLineId';
import { getReadingAidVisibility, getTranslationDisplay } from '../../domain/segments';
import type { JaTokenV1, LyricLineV1, SongPackV1 } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import { ReadingAidControl } from './components/ReadingAidControl';
import { TokenDetailPopover } from './components/TokenDetailPopover';
import { TokenLine } from './components/TokenLine';

export interface FreeLyricsViewProps {
  pack: SongPackV1;
  onPlayLine?: (line: LyricLineV1) => void;
  onToggleLineLoop?: (line: LyricLineV1, enabled: boolean) => void;
}

function makeTokenKey(lineId: string, tokenIndex: number): string {
  return `${lineId}:${tokenIndex}`;
}

export function FreeLyricsView({ pack, onPlayLine, onToggleLineLoop }: FreeLyricsViewProps) {
  const engine = getAudioEngine();
  const allLines = useMemo(() => pack.segments.flatMap((seg) => seg.lines), [pack.segments]);
  const syncedLineId = useActiveLineId(allLines, engine);
  const [loopConfig, setLoopConfig] = useState<LoopConfig>(() => engine.getSnapshot().loop);

  useEffect(() => {
    setLoopConfig(engine.getSnapshot().loop);
    return engine.subscribeState((snap) => setLoopConfig(snap.loop));
  }, [engine]);

  const activeSegmentId = useAppStore((s) => s.activeSegmentId);
  const activeLineId = useAppStore((s) => s.activeLineId);
  const highlightedLineId = syncedLineId ?? activeLineId;
  const readingAid = useAppStore((s) => s.readingAid);
  const translationMode = useAppStore((s) => s.translationMode);
  const peekedLineIds = useAppStore((s) => s.peekedLineIds);
  const selectedTokenKey = useAppStore((s) => s.selectedTokenKey);

  const setActiveLineId = useAppStore((s) => s.setActiveLineId);
  const setActiveSegmentId = useAppStore((s) => s.setActiveSegmentId);
  const setReadingAid = useAppStore((s) => s.setReadingAid);
  const setTranslationMode = useAppStore((s) => s.setTranslationMode);
  const setSelectedTokenKey = useAppStore((s) => s.setSelectedTokenKey);
  const togglePeekLine = useAppStore((s) => s.togglePeekLine);
  const setViewMode = useAppStore((s) => s.setViewMode);

  const canPeek = readingAid !== 'starter' || translationMode === 'hidden';

  const handlePlayLine = (segmentId: string, line: LyricLineV1) => {
    if (segmentId !== activeSegmentId) {
      setActiveSegmentId(segmentId);
    }
    if (line.id !== activeLineId) {
      setActiveLineId(line.id);
    }
    const status = engine.getSnapshot().status;
    if (status === 'ready' || status === 'degraded' || status === 'loading') {
      void engine.play(line.startSec);
    } else {
      engine.seek(line.startSec);
    }
    onPlayLine?.(line);
  };

  const handleToggleLoop = (segmentId: string, line: LyricLineV1) => {
    const isCurrentlyLooping =
      loopConfig.mode === 'line' &&
      loopConfig.startSec === line.startSec &&
      loopConfig.endSec === line.endSec;
    const nextEnabled = !isCurrentlyLooping;
    if (nextEnabled) {
      if (segmentId !== activeSegmentId) {
        setActiveSegmentId(segmentId);
      }
      if (line.id !== activeLineId) {
        setActiveLineId(line.id);
      }
      engine.setLoop({
        mode: 'line',
        startSec: line.startSec,
        endSec: line.endSec,
      });
    } else {
      engine.setLoop({ mode: 'sequence' });
    }
    onToggleLineLoop?.(line, nextEnabled);
  };

  const handleSelectToken = (
    segmentId: string,
    lineId: string,
    tokenIndex: number,
    _token: JaTokenV1,
  ) => {
    const key = makeTokenKey(lineId, tokenIndex);
    if (segmentId !== activeSegmentId) {
      setActiveSegmentId(segmentId);
    }
    if (lineId !== activeLineId) {
      setActiveLineId(lineId);
    }
    setSelectedTokenKey(selectedTokenKey === key ? null : key);
  };

  return (
    <section data-testid="free-lyrics-view" className="octo-surface-enter space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-2xl">
          <span className="inline-block rounded-full bg-[var(--pd-color-surface-recessed)] px-2.5 py-0.5 text-xs font-semibold text-[var(--pd-color-ink-muted)]">
            全曲浏览
          </span>
          <h2 className="font-display mt-2 text-2xl font-extrabold tracking-[-0.03em] text-[var(--pd-color-ink)]">
            整曲自由歌词台
          </h2>
          <p className="mt-1 text-sm text-[var(--pd-color-ink-muted)]">
            按歌曲顺序展示全部乐句；点击任意词块查看原型、词性与释义，可随时单句循环或临时偷看。
          </p>
        </div>
        <button
          type="button"
          onClick={() => setViewMode('guided')}
          className="octo-press inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-[var(--pd-color-border)] bg-[var(--pd-color-surface)] px-4 py-2 text-sm font-semibold text-[var(--pd-color-ink)]"
        >
          <IconArrowLeft className="h-4 w-4" />
          <span>返回微课引导</span>
        </button>
      </div>

      <ReadingAidControl
        readingAid={readingAid}
        onReadingAidChange={setReadingAid}
        translationMode={translationMode}
        onTranslationModeChange={setTranslationMode}
        showTranslationToggle
      />

      <div className="space-y-5">
        {pack.segments.map((segment) => (
          <section
            key={segment.id}
            data-testid={`free-segment-${segment.id}`}
            className="octo-card overflow-hidden"
          >
            <div className="flex flex-wrap items-center gap-2.5 border-b border-[var(--pd-color-border)] px-5 py-3.5 sm:px-6">
              <span className="rounded-full bg-[var(--pd-color-navy)] px-2.5 py-0.5 text-xs font-semibold text-[var(--pd-color-accent-ink)]">
                {segment.shortLabel}
              </span>
              <h3 className="font-display text-sm font-bold text-[var(--pd-color-ink)]">
                {segment.title}
              </h3>
              {segment.recommended && (
                <span className="text-xs font-semibold text-[var(--pd-color-success)]">推荐首学</span>
              )}
              <span className="octo-nums ml-auto text-xs text-[var(--pd-color-ink-muted)]">
                {segment.lines.length} 句
              </span>
            </div>

            <div className="divide-y divide-[var(--pd-color-border)]/80">
              {segment.lines.map((line) => {
                const isActive = highlightedLineId === line.id;
                const isLooping =
                  loopConfig.mode === 'line' &&
                  loopConfig.startSec === line.startSec &&
                  loopConfig.endSec === line.endSec;
                const isPeeked = peekedLineIds.includes(line.id);
                const visibility = getReadingAidVisibility(readingAid, isPeeked);
                const translation = getTranslationDisplay(line, translationMode, isPeeked);

                const selectedPrefix = `${line.id}:`;
                const selectedIndex =
                  selectedTokenKey && selectedTokenKey.startsWith(selectedPrefix)
                    ? Number(selectedTokenKey.slice(selectedPrefix.length))
                    : null;
                const selectedToken =
                  selectedIndex !== null && !Number.isNaN(selectedIndex)
                    ? line.tokens[selectedIndex]
                    : undefined;

                return (
                  <article
                    key={line.id}
                    data-testid={`free-line-${line.id}`}
                    data-active={isActive ? 'true' : 'false'}
                    className={`px-5 py-4 transition-colors duration-[var(--pd-motion-fast)] sm:px-6 ${
                      isActive ? 'bg-[var(--pd-color-coral-soft)]/50' : 'hover:bg-[var(--pd-color-bg)]/50'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <TokenLine
                          tokens={line.tokens}
                          showFurigana={visibility.showFurigana}
                          showRomaji={visibility.showRomaji}
                          interactive
                          selectedTokenIndex={selectedIndex}
                          onSelectToken={(tokenIdx, token) =>
                            handleSelectToken(segment.id, line.id, tokenIdx, token)
                          }
                        />
                        {translation.text && (
                          <p className="mt-2.5 flex flex-wrap items-baseline gap-2 text-sm text-[var(--pd-color-ink-muted)]">
                            {translation.label && (
                              <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  translation.revealedByPeek
                                    ? 'bg-[var(--pd-color-coral-soft)] text-[var(--pd-color-accent)]'
                                    : 'bg-[var(--pd-color-surface-recessed)] text-[var(--pd-color-ink-muted)]'
                                }`}
                              >
                                {translation.label}
                              </span>
                            )}
                            <span className="text-[var(--pd-color-ink)]/85">{translation.text}</span>
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handlePlayLine(segment.id, line)}
                          aria-pressed={isActive}
                          className={`octo-press min-h-10 rounded-full border px-3.5 text-xs font-semibold ${
                            isActive
                              ? 'octo-dark-surface border-[var(--pd-color-navy)] bg-[var(--pd-color-navy)] text-[var(--pd-color-accent-ink)]'
                              : 'border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] text-[var(--pd-color-ink)] hover:border-[var(--pd-color-accent)]/40'
                          }`}
                        >
                          播放本句
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleLoop(segment.id, line)}
                          aria-pressed={isLooping}
                          className={`octo-press min-h-10 rounded-full border px-3.5 text-xs font-semibold ${
                            isLooping
                              ? 'border-[var(--pd-color-success)] bg-[var(--pd-color-success)] text-[var(--pd-color-accent-ink)]'
                              : 'border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] text-[var(--pd-color-ink-muted)] hover:text-[var(--pd-color-ink)]'
                          }`}
                        >
                          {isLooping ? '循环中' : '单句循环'}
                        </button>
                        {canPeek && (
                          <button
                            type="button"
                            onClick={() => togglePeekLine(line.id)}
                            aria-pressed={isPeeked}
                            className={`octo-press min-h-10 rounded-full border px-3.5 text-xs font-semibold ${
                              isPeeked
                                ? 'border-[var(--pd-color-accent)]/45 bg-[var(--pd-color-coral-soft)] text-[var(--pd-color-accent)]'
                                : 'border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] text-[var(--pd-color-ink-muted)] hover:text-[var(--pd-color-ink)]'
                            }`}
                          >
                            {isPeeked ? '收起偷看' : '偷看'}
                          </button>
                        )}
                      </div>
                    </div>

                    {selectedToken && (
                      <TokenDetailPopover
                        token={selectedToken}
                        onClose={() => setSelectedTokenKey(null)}
                      />
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}
