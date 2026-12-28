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
      className="grid grid-cols-2 gap-1.5 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-xs sm:flex sm:gap-2"
    >
      {STAGES.map((item) => {
        const isActive = stage === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectStage(item.id)}
            aria-current={isActive ? 'step' : undefined}
            className={`flex min-h-10 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 sm:gap-2 sm:px-3 sm:text-sm ${
              isActive
                ? 'bg-stone-900 text-white shadow-xs'
                : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
            }`}
          >
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                isActive ? 'bg-amber-400 text-stone-950' : 'bg-stone-200 text-stone-700'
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
