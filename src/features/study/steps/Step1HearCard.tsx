import { getAudioEngine } from '../../../audio/engineInstance';
import { useActiveLineId } from '../../../audio/useActiveLineId';
import {
  getReadingAidVisibility,
  getSegmentProgressKey,
  getTranslationDisplay,
} from '../../../domain/segments';
import type { LyricLineV1, SegmentV1, SongPackV1 } from '../../../domain/types';
import { useAppStore } from '../../../store/useAppStore';
import { ReadingAidControl } from '../components/ReadingAidControl';
import { TokenLine } from '../components/TokenLine';

export interface Step1HearCardProps {
  pack: SongPackV1;
  segment: SegmentV1;
  onPlayLine?: (line: LyricLineV1) => void;
}

export function Step1HearCard({ pack, segment, onPlayLine }: Step1HearCardProps) {
  const engine = getAudioEngine();
  const syncedLineId = useActiveLineId(segment.lines, engine);
  const activeLineId = useAppStore((s) => s.activeLineId);
  const highlightedLineId = syncedLineId ?? activeLineId;
  const readingAid = useAppStore((s) => s.readingAid);
  const translationMode = useAppStore((s) => s.translationMode);
  const peekedLineIds = useAppStore((s) => s.peekedLineIds);
  const progress = useAppStore((s) => s.progress);

  const setActiveLineId = useAppStore((s) => s.setActiveLineId);
  const setReadingAid = useAppStore((s) => s.setReadingAid);
  const setTranslationMode = useAppStore((s) => s.setTranslationMode);
  const togglePeekLine = useAppStore((s) => s.togglePeekLine);
  const setStage = useAppStore((s) => s.setStage);

  const progressKey = getSegmentProgressKey(segment);
  const segProgress = progress[pack.id]?.segments[progressKey];
  const checkedCount = segProgress ? segProgress.checklist.filter(Boolean).length : 0;
  const canPeek = readingAid !== 'starter' || translationMode === 'hidden';

  const handlePlayLine = (line: LyricLineV1) => {
    setActiveLineId(line.id);
    const status = engine.getSnapshot().status;
    if (status === 'ready' || status === 'degraded') {
      void engine.play(line.startSec);
    } else {
      engine.seek(line.startSec);
    }
    onPlayLine?.(line);
  };

  return (
    <section
      data-testid="step1-hear-card"
      className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-5">
        <div className="min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
              Step 1 · 听感入场
            </span>
            {segment.recommended && (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
                推荐首学
              </span>
            )}
            <span className="text-xs text-stone-500">{segment.lines.length} 句</span>
          </div>
          <h2 className="mt-2.5 text-xl font-bold text-stone-900 sm:text-2xl">{segment.title}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-stone-600">{segment.desc}</p>
        </div>

        <div className="w-full max-w-[200px] rounded-xl border border-stone-100 bg-stone-50 px-3.5 py-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-stone-600">本段进度</span>
            <span className="font-semibold text-stone-800">
              {segProgress?.completedAt ? '已通关' : `${checkedCount}/3 自检`}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
            <div
              className={`h-full rounded-full transition-all ${
                segProgress?.completedAt ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
              style={{
                width: `${segProgress?.completedAt ? 100 : Math.round((checkedCount / 3) * 100)}%`,
              }}
            />
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <ReadingAidControl
          readingAid={readingAid}
          onReadingAidChange={setReadingAid}
          translationMode={translationMode}
          onTranslationModeChange={setTranslationMode}
          showTranslationToggle
        />
        {canPeek && (
          <p className="text-xs text-stone-500">
            提示：点按右侧「偷看」可临时展开该句假名、罗马音与结构直译
          </p>
        )}
      </div>

      <ol className="mt-5 space-y-3">
        {segment.lines.map((line, index) => {
          const isActive = highlightedLineId === line.id;
          const isPeeked = peekedLineIds.includes(line.id);
          const visibility = getReadingAidVisibility(readingAid, isPeeked);
          const translation = getTranslationDisplay(line, translationMode, isPeeked);

          return (
            <li
              key={line.id}
              data-testid={`hear-line-${line.id}`}
              data-active={isActive ? 'true' : 'false'}
              className={`rounded-xl border p-4 transition ${
                isActive
                  ? 'border-amber-300 bg-amber-50/60 ring-1 ring-amber-200/80'
                  : 'border-stone-200/90 bg-stone-50/40 hover:border-stone-300 hover:bg-stone-50'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <button
                    type="button"
                    onClick={() => handlePlayLine(line)}
                    aria-label={`播放本句 ${index + 1}`}
                    aria-pressed={isActive}
                    className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                      isActive
                        ? 'border-amber-500 bg-amber-500 text-white'
                        : 'border-stone-300 bg-white text-stone-600 hover:border-amber-400 hover:text-amber-700'
                    }`}
                  >
                    {isActive ? '▶' : index + 1}
                  </button>

                  <div className="min-w-0 flex-1">
                    <TokenLine
                      tokens={line.tokens}
                      showFurigana={visibility.showFurigana}
                      showRomaji={visibility.showRomaji}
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
                    {line.lyricNotes && line.lyricNotes.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {line.lyricNotes.map((note, noteIdx) => (
                          <span
                            key={`${note.tag}-${noteIdx}`}
                            className="rounded-full bg-amber-100/70 px-2 py-0.5 text-[11px] font-medium text-amber-900"
                          >
                            {note.tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {canPeek && (
                  <button
                    type="button"
                    aria-pressed={isPeeked}
                    onClick={() => togglePeekLine(line.id)}
                    className={`min-h-10 shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                      isPeeked
                        ? 'border-amber-400 bg-amber-100 text-amber-900'
                        : 'border-stone-200 bg-white text-stone-600 hover:border-amber-300 hover:text-amber-800'
                    }`}
                  >
                    {isPeeked ? '收起偷看' : '偷看'}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-5">
        <p className="text-xs text-stone-500">先跟着原唱把整段旋律听熟，不用急着记住每个词。</p>
        <button
          type="button"
          onClick={() => setStage('breakdown')}
          className="min-h-11 rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-stone-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          听完了，开始逐句拆解 →
        </button>
      </div>
    </section>
  );
}
