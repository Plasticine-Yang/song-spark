import type { SegmentV1, SongPackV1 } from '../../../domain/types';

export interface Step4SingCardProps {
  pack: SongPackV1;
  segment: SegmentV1;
}

export function Step4SingCard({ segment }: Step4SingCardProps) {
  return (
    <section
      data-testid="step4-sing-card"
      className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm"
    >
      <h2 className="text-lg font-semibold text-stone-900">Step 4 · 跟唱验收（{segment.title}）</h2>
      <p className="mt-2 text-sm text-stone-500">跟唱提词器、自查录音与自检清单模块待工单 07 接入。</p>
    </section>
  );
}
