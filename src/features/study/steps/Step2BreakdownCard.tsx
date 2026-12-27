import type { SegmentV1, SongPackV1 } from '../../../domain/types';

export interface Step2BreakdownCardProps {
  pack: SongPackV1;
  segment: SegmentV1;
}

export function Step2BreakdownCard({ segment }: Step2BreakdownCardProps) {
  return (
    <section
      data-testid="step2-breakdown-card"
      className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm"
    >
      <h2 className="text-lg font-semibold text-stone-900">Step 2 · 精学拆解（{segment.title}）</h2>
      <p className="mt-2 text-sm text-stone-500">单句拆解轮播与可迁移表达模块待工单 05 接入。</p>
    </section>
  );
}
