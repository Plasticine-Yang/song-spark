import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import { IconArrowLeft } from '../../components/Icons';
import { getDefaultSegment } from '../../domain/segments';
import type { SongPackV1 } from '../../domain/types';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useAppStore } from '../../store/useAppStore';
import { MobileStudyHeader } from './components/MobileStudyHeader';
import { ReadingAidControl } from './components/ReadingAidControl';
import { SegmentRail } from './components/SegmentRail';
import { StageStepper } from './components/StageStepper';
import { FreeLyricsView } from './FreeLyricsView';
import { Step1HearCard } from './steps/Step1HearCard';
import { Step2BreakdownCard } from './steps/Step2BreakdownCard';
import { Step3RecallCard } from './steps/Step3RecallCard';
import { Step4SingCard } from './steps/Step4SingCard';

export interface StudyWorkbenchProps {
  pack: SongPackV1;
  player?: ReactNode;
}

export function StudyWorkbench({ pack, player }: StudyWorkbenchProps) {
  const isDesktop = useMediaQuery('(min-width: 861px)', true);
  const mainRef = useRef<HTMLElement | null>(null);

  const activeSegmentId = useAppStore((s) => s.activeSegmentId);
  const stage = useAppStore((s) => s.stage);
  const viewMode = useAppStore((s) => s.viewMode);
  const readingAid = useAppStore((s) => s.readingAid);

  const setActiveSegmentId = useAppStore((s) => s.setActiveSegmentId);
  const setActiveLineId = useAppStore((s) => s.setActiveLineId);
  const setStage = useAppStore((s) => s.setStage);
  const setViewMode = useAppStore((s) => s.setViewMode);
  const setReadingAid = useAppStore((s) => s.setReadingAid);

  const defaultSegment = getDefaultSegment(pack);
  const hasValidActiveSegment = Boolean(
    activeSegmentId && pack.segments.some((seg) => seg.id === activeSegmentId),
  );
  const activeSegment = hasValidActiveSegment
    ? (pack.segments.find((seg) => seg.id === activeSegmentId) ?? defaultSegment)
    : defaultSegment;

  useEffect(() => {
    if (!hasValidActiveSegment && defaultSegment) {
      setActiveSegmentId(defaultSegment.id);
      setActiveLineId(defaultSegment.lines[0]?.id ?? null);
    }
  }, [hasValidActiveSegment, defaultSegment, setActiveSegmentId, setActiveLineId]);

  useEffect(() => {
    if (mainRef.current && typeof mainRef.current.scrollTo === 'function') {
      mainRef.current.scrollTo({ top: 0 });
    } else if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
  }, [activeSegment.id, stage, viewMode]);

  return (
    <div
      data-testid="study-workbench"
      className="flex min-h-0 flex-1 flex-col overflow-hidden min-[861px]:flex-row"
    >
      {isDesktop ? (
        <SegmentRail pack={pack} activeSegmentId={activeSegment.id} />
      ) : (
        <MobileStudyHeader pack={pack} activeSegment={activeSegment} />
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {isDesktop && (
          <header className="shrink-0 border-b border-[var(--pd-color-border)]/75 bg-[var(--pd-color-bg)] px-6 py-3.5 min-[861px]:px-8">
            <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3">
              {viewMode === 'guided' ? (
                <StageStepper stage={stage} onSelectStage={setStage} />
              ) : (
                <div className="flex items-center gap-3">
                  <h2 className="font-display text-xl font-extrabold tracking-[-0.03em] text-[var(--pd-color-ink)]">
                    自由练习
                  </h2>
                  <button
                    type="button"
                    onClick={() => setViewMode('guided')}
                    className="octo-press inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--pd-color-border)] bg-[var(--pd-color-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--pd-color-ink)] hover:border-[var(--pd-color-accent)]/40"
                  >
                    <IconArrowLeft className="h-3.5 w-3.5" />
                    <span>四步走</span>
                  </button>
                </div>
              )}

              <ReadingAidControl
                readingAid={readingAid}
                onReadingAidChange={setReadingAid}
                compact
              />
            </div>
          </header>
        )}

        <main
          ref={mainRef}
          className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 min-[861px]:px-8 min-[861px]:py-6"
        >
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 pb-4">
            {viewMode === 'free' ? (
              <FreeLyricsView pack={pack} />
            ) : (
              <div key={`${activeSegment.id}-${stage}`} className="octo-surface-enter">
                {stage === 'hear' && <Step1HearCard pack={pack} segment={activeSegment} />}
                {stage === 'breakdown' && (
                  <Step2BreakdownCard pack={pack} segment={activeSegment} />
                )}
                {stage === 'recall' && <Step3RecallCard pack={pack} segment={activeSegment} />}
                {stage === 'sing' && <Step4SingCard pack={pack} segment={activeSegment} />}
              </div>
            )}
          </div>
        </main>
        {player}
      </div>
    </div>
  );
}
