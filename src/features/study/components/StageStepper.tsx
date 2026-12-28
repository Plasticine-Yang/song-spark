import type { LearningStage } from '../../../domain/types';

export interface StageStepperProps {
  stage: LearningStage;
  onSelectStage: (stage: LearningStage) => void;
}

const STAGES: Array<{ id: LearningStage; number: number; label: string }> = [
  { id: 'hear', number: 1, label: '听' },
  { id: 'breakdown', number: 2, label: '学' },
  { id: 'recall', number: 3, label: '测' },
  { id: 'sing', number: 4, label: '验' },
];

export function StageStepper({ stage, onSelectStage }: StageStepperProps) {
  return (
    <nav
      aria-label="学习闭环阶段"
      data-testid="stage-stepper"
      className="octo-recessed grid grid-cols-4 gap-1 rounded-full p-1 sm:inline-flex sm:gap-1.5"
    >
      {STAGES.map((item) => {
        const isActive = stage === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectStage(item.id)}
            aria-current={isActive ? 'step' : undefined}
            className={`octo-press flex min-h-9 min-w-0 items-center justify-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold sm:min-h-10 sm:px-4 sm:text-sm ${
              isActive
                ? 'octo-dark-surface bg-[var(--pd-color-navy)] text-[var(--pd-color-accent-ink)] shadow-[var(--octo-shadow-pill)]'
                : 'text-[var(--pd-color-ink-muted)] hover:bg-[var(--pd-color-surface)]/70 hover:text-[var(--pd-color-ink)]'
            }`}
          >
            <span
              className={`octo-nums flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                isActive
                  ? 'bg-[var(--pd-color-coral)] text-[var(--pd-color-navy)]'
                  : 'bg-[var(--pd-color-surface)] text-[var(--pd-color-ink)]'
              }`}
            >
              {item.number}
            </span>
            <span className="whitespace-nowrap">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
