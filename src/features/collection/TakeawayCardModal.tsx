import type { SongPackV1 } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';

export interface TakeawayCardModalProps {
  pack: SongPackV1;
}

export function TakeawayCardModal({ pack }: TakeawayCardModalProps) {
  const open = useAppStore((s) => s.takeawayModalOpen);
  const setOpen = useAppStore((s) => s.setTakeawayModalOpen);

  if (!open) {
    return null;
  }

  return (
    <div
      data-testid="takeaway-card-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-stone-900/30 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="单曲收获卡"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-stone-200 pb-3">
          <h2 className="text-lg font-semibold text-stone-900">★ 单曲收获卡 · {pack.title}</h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg px-3 py-1.5 text-sm text-stone-600 hover:bg-stone-100"
          >
            关闭
          </button>
        </div>
        <p className="mt-4 text-sm text-stone-600">
          全核心乐段通关汇总与学习笔记导出将在工单 08 接入。
        </p>
      </div>
    </div>
  );
}
