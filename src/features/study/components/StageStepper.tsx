import type { LearningStage } from '../../../domain/types';

export interface StageStepperProps {
  stage: LearningStage;
  onSelectStage: (stage: LearningStage) => void;
}

const STAGES: Array<{ id: LearningStage; number: number; label: string }> = [
  { id: 'hear', number: 1, label: '听感入场' },
  { id: 'breakdown', number: 2, label: '精学拆解' },
  { id: 'recall', number: 3, label: '轻提取自测' },
  { id: 'sing', number: 4, label: '跟唱验收' },
];

export function StageStepper({ stage, onSelectStage }: StageStepperProps) {
  return (
    <nav
      aria-label="学习闭环阶段"
      data-testid="stage-stepper"
      className="octo-recessed grid grid-cols-2 gap-1.5 p-1.5 sm:flex sm:gap-1.5 sm:rounded-full"
    >
      {STAGES.map((item) => {
        const isActive = stage === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectStage(item.id)}
            aria-current={isActive ? 'step' : undefined}
            className={`octo-press flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full px-3 py-2 text-xs font-semibold sm:text-sm ${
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
