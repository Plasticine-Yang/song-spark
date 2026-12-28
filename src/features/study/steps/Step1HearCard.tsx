import { IconArrowRight, IconPlay } from '../../../components/Icons';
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
  const progressRatio = segProgress?.completedAt ? 1 : Math.min(1, checkedCount / 3);
  const canPeek = readingAid !== 'starter' || translationMode === 'hidden';

  const handlePlayLine = (line: LyricLineV1) => {
    setActiveLineId(line.id);
    const status = engine.getSnapshot().status;
    if (status === 'ready' || status === 'degraded' || status === 'loading') {
      void engine.play(line.startSec);
    } else {
      engine.seek(line.startSec);
    }
    onPlayLine?.(line);
  };

  return (
    <section data-testid="step1-hear-card" className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-[var(--pd-color-coral-soft)] px-2.5 py-0.5 font-semibold text-[var(--pd-color-accent)]">
              Step 1 · 听感入场
            </span>
            {segment.recommended && (
              <span className="font-semibold text-[var(--pd-color-success)]">推荐首学</span>
            )}
            <span className="octo-nums text-[var(--pd-color-ink-muted)]">
              {segment.lines.length} 句
            </span>
          </div>
          <h2 className="font-display mt-2.5 text-2xl font-extrabold tracking-[-0.03em] text-[var(--pd-color-ink)]">
            {segment.title}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--pd-color-ink-muted)]">
            {segment.desc}
          </p>
        </div>

        <div className="w-full max-w-[210px] rounded-[var(--pd-radius-md)] bg-[var(--pd-color-surface-recessed)] px-4 py-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--pd-color-ink-muted)]">本段进度</span>
            <span className="octo-nums font-bold text-[var(--pd-color-ink)]">
              {segProgress?.completedAt ? '已通关' : `${checkedCount}/3 自检`}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--pd-color-border)]/70">
            <div
              className={`octo-progress-fill h-full w-full rounded-full ${
                segProgress?.completedAt ? 'bg-[var(--pd-color-success)]' : 'bg-[var(--pd-color-accent)]'
              }`}
              style={{ transform: `scaleX(${progressRatio})` }}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ReadingAidControl
          readingAid={readingAid}
          onReadingAidChange={setReadingAid}
          translationMode={translationMode}
          onTranslationModeChange={setTranslationMode}
          showTranslationToggle
        />
        {canPeek && (
          <p className="text-xs text-[var(--pd-color-ink-muted)]">
            点按「偷看」可临时展开该句假名、罗马音与结构直译
          </p>
        )}
      </div>

      <ol className="octo-card divide-y divide-[var(--pd-color-border)]/80 overflow-hidden">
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
              className={`px-4 py-4 transition-colors duration-[var(--pd-motion-fast)] sm:px-6 sm:py-5 ${
                isActive ? 'bg-[var(--pd-color-coral-soft)]/55' : 'hover:bg-[var(--pd-color-bg)]/55'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-start gap-3.5">
                  <button
                    type="button"
                    onClick={() => handlePlayLine(line)}
                    aria-label={`播放本句 ${index + 1}`}
                    aria-pressed={isActive}
                    className={`octo-press mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      isActive
                        ? 'octo-dark-surface bg-[var(--pd-color-navy)] text-[var(--pd-color-coral)] shadow-[var(--octo-shadow-pill)]'
                        : 'octo-nums bg-[var(--pd-color-surface-recessed)] text-[var(--pd-color-ink)] hover:bg-[var(--pd-color-coral-soft)] hover:text-[var(--pd-color-accent)]'
                    }`}
                  >
                    {isActive ? <IconPlay className="h-4 w-4 translate-x-px" /> : index + 1}
                  </button>

                  <div className="min-w-0 flex-1">
                    <TokenLine
                      tokens={line.tokens}
                      showFurigana={visibility.showFurigana}
                      showRomaji={visibility.showRomaji}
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
                    {line.lyricNotes && line.lyricNotes.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {line.lyricNotes.map((note, noteIdx) => (
                          <span
                            key={`${note.tag}-${noteIdx}`}
                            className="rounded-full bg-[var(--pd-color-surface-recessed)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--pd-color-ink-muted)]"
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
                    className={`octo-press min-h-10 shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                      isPeeked
                        ? 'border-[var(--pd-color-accent)]/40 bg-[var(--pd-color-coral-soft)] text-[var(--pd-color-accent)]'
                        : 'border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] text-[var(--pd-color-ink-muted)] hover:border-[var(--pd-color-accent)]/35 hover:text-[var(--pd-color-ink)]'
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

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-xs text-[var(--pd-color-ink-muted)]">
          先跟着原唱把整段旋律听熟，不用急着记住每个词。
        </p>
        <button
          type="button"
          onClick={() => setStage('breakdown')}
          className="octo-press octo-dark-surface inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--pd-color-navy)] py-1.5 pr-1.5 pl-5 text-sm font-semibold text-[var(--pd-color-accent-ink)] hover:bg-[var(--pd-color-navy-soft)]"
        >
          <span>听完了，开始逐句拆解</span>
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--pd-color-accent)] text-[var(--pd-color-accent-ink)]">
            <IconArrowRight className="h-4 w-4" />
          </span>
        </button>
      </div>
    </section>
  );
}
