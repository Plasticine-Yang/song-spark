import type { SongPackV1 } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import { Step2BreakdownCard } from './steps/Step2BreakdownCard';
import { Step3RecallCard } from './steps/Step3RecallCard';
import { Step4SingCard } from './steps/Step4SingCard';

export interface StudyWorkbenchProps {
  pack: SongPackV1;
}

export function StudyWorkbench({ pack }: StudyWorkbenchProps) {
  const activeSegmentId = useAppStore((s) => s.activeSegmentId);
  const stage = useAppStore((s) => s.stage);
  const goToCatalog = useAppStore((s) => s.goToCatalog);
  const setTakeawayModalOpen = useAppStore((s) => s.setTakeawayModalOpen);

  const activeSegment =
    pack.segments.find((seg) => seg.id === activeSegmentId) ??
    pack.segments.find((seg) => seg.id === pack.defaultSegmentId) ??
    pack.segments[0];

  return (
    <div data-testid="study-workbench" className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={goToCatalog}
              className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-sm font-medium text-stone-700 transition hover:border-stone-300 hover:bg-stone-50"
            >
              ← 返回曲库
            </button>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
              {pack.levelHint}
            </span>
          </div>
          <h1 className="font-jp mt-3 truncate text-2xl font-bold text-stone-900">{pack.title}</h1>
          <p className="mt-1 text-sm text-stone-500">
            {pack.artist} · {pack.segments.length} 个乐段 · 当前默认乐段：{activeSegment.title}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setTakeawayModalOpen(true)}
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900 transition hover:bg-amber-100"
        >
          ★ 单曲收获卡
        </button>
      </header>

      <main className="flex-1 space-y-4">
        <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-stone-900">
            学习工作台壳层（待工单 04 接入方案 C 完整布局）
          </h2>
          <p className="mt-2 text-sm text-stone-600">
            当前学习闭环阶段：<strong className="text-stone-900">{stage}</strong> · 乐段：
            <strong className="text-stone-900">{activeSegment.title}</strong>
          </p>
          <p className="mt-1 text-sm text-stone-500">{activeSegment.desc}</p>
        </section>

        {stage === 'breakdown' && <Step2BreakdownCard pack={pack} segment={activeSegment} />}
        {stage === 'recall' && <Step3RecallCard pack={pack} segment={activeSegment} />}
        {stage === 'sing' && <Step4SingCard pack={pack} segment={activeSegment} />}
      </main>
    </div>
  );
}
