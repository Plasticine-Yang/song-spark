import type { SegmentV1, SongPackV1 } from '../../../domain/types';

export interface Step3RecallCardProps {
  pack: SongPackV1;
  segment: SegmentV1;
}

export function Step3RecallCard({ segment }: Step3RecallCardProps) {
  return (
    <section
      data-testid="step3-recall-card"
      className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm"
    >
      <h2 className="text-lg font-semibold text-stone-900">Step 3 · 轻提取自测（{segment.title}）</h2>
      <p className="mt-2 text-sm text-stone-500">听音点选与遮挡翻牌自测模块待工单 06 接入。</p>
    </section>
  );
}
