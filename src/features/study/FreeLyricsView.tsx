import { useEffect, useMemo, useState } from 'react';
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
    if (status === 'ready' || status === 'degraded') {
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
    <section
      data-testid="free-lyrics-view"
      className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-5">
        <div>
          <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-700">
            逃生舱 · 全曲浏览
          </span>
          <h2 className="mt-2 text-xl font-bold text-stone-900 sm:text-2xl">整曲自由歌词台</h2>
          <p className="mt-1 text-sm text-stone-600">
            按歌曲顺序展示全部乐句；点击任意词块查看原型、词性与释义，可随时单句循环或临时偷看。
          </p>
        </div>
        <button
          type="button"
          onClick={() => setViewMode('guided')}
          className="min-h-10 shrink-0 rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-800 transition hover:bg-stone-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          ← 返回微课引导
        </button>
      </div>

      <div className="mt-4">
        <ReadingAidControl
          readingAid={readingAid}
          onReadingAidChange={setReadingAid}
          translationMode={translationMode}
          onTranslationModeChange={setTranslationMode}
          showTranslationToggle
        />
      </div>

      <div className="mt-6 space-y-6">
        {pack.segments.map((segment) => (
          <section
            key={segment.id}
            data-testid={`free-segment-${segment.id}`}
            className="space-y-2.5"
          >
            <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 pb-2">
              <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-semibold text-stone-700">
                {segment.shortLabel}
              </span>
              <h3 className="text-sm font-semibold text-stone-900">{segment.title}</h3>
              {segment.recommended && (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200">
                  推荐首学
                </span>
              )}
              <span className="text-xs text-stone-400">{segment.lines.length} 句</span>
            </div>

            <div className="space-y-2.5">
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
                    className={`rounded-xl border p-4 transition ${
                      isActive
                        ? 'border-amber-300 bg-amber-50/50'
                        : 'border-stone-200/80 bg-stone-50/30 hover:border-stone-300'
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
                          <p className="mt-2 flex flex-wrap items-baseline gap-2 text-sm text-stone-600">
                            {translation.label && (
                              <span
                                className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                                  translation.revealedByPeek
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-stone-200/70 text-stone-600'
                                }`}
                              >
                                {translation.label}
                              </span>
                            )}
                            <span>{translation.text}</span>
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handlePlayLine(segment.id, line)}
                          aria-pressed={isActive}
                          className={`min-h-10 rounded-lg border px-3 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                            isActive
                              ? 'border-amber-400 bg-amber-100 text-amber-900'
                              : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900'
                          }`}
                        >
                          播放本句
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleLoop(segment.id, line)}
                          aria-pressed={isLooping}
                          className={`min-h-10 rounded-lg border px-3 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                            isLooping
                              ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
                              : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900'
                          }`}
                        >
                          {isLooping ? '循环中' : '单句循环'}
                        </button>
                        {canPeek && (
                          <button
                            type="button"
                            onClick={() => togglePeekLine(line.id)}
                            aria-pressed={isPeeked}
                            className={`min-h-10 rounded-lg border px-3 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                              isPeeked
                                ? 'border-amber-400 bg-amber-100 text-amber-900'
                                : 'border-stone-200 bg-white text-stone-600 hover:border-amber-300 hover:text-amber-800'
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
