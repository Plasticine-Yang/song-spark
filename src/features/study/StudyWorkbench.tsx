import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { getDefaultSegment } from '../../domain/segments';
import type { SongPackV1 } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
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
  const activeSegmentId = useAppStore((s) => s.activeSegmentId);
  const stage = useAppStore((s) => s.stage);
  const viewMode = useAppStore((s) => s.viewMode);
  const setActiveSegmentId = useAppStore((s) => s.setActiveSegmentId);
  const setActiveLineId = useAppStore((s) => s.setActiveLineId);
  const setStage = useAppStore((s) => s.setStage);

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

  return (
    <div
      data-testid="study-workbench"
      className="flex flex-1 flex-col min-[861px]:flex-row"
    >
      <SegmentRail pack={pack} activeSegmentId={activeSegment.id} />

      <div className="flex min-w-0 flex-1 flex-col">
        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 min-[861px]:px-8 min-[861px]:py-7">
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 pb-4">
            {viewMode === 'free' ? (
              <FreeLyricsView pack={pack} />
            ) : (
              <>
                <StageStepper stage={stage} onSelectStage={setStage} />
                <div key={`${activeSegment.id}-${stage}`} className="octo-surface-enter">
                  {stage === 'hear' && <Step1HearCard pack={pack} segment={activeSegment} />}
                  {stage === 'breakdown' && (
                    <Step2BreakdownCard pack={pack} segment={activeSegment} />
                  )}
                  {stage === 'recall' && <Step3RecallCard pack={pack} segment={activeSegment} />}
                  {stage === 'sing' && <Step4SingCard pack={pack} segment={activeSegment} />}
                </div>
              </>
            )}
          </div>
        </main>
        {player}
      </div>
    </div>
  );
}
