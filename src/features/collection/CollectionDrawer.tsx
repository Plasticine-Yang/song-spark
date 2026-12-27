import { useAppStore } from '../../store/useAppStore';

export function CollectionDrawer() {
  const open = useAppStore((s) => s.collectionDrawerOpen);
  const setOpen = useAppStore((s) => s.setCollectionDrawerOpen);
  const exprCount = useAppStore((s) => s.collections.expressions.length);
  const lineCount = useAppStore((s) => s.collections.lines.length);

  if (!open) {
    return null;
  }

  return (
    <div
      data-testid="collection-drawer"
      className="fixed inset-0 z-40 flex justify-end bg-stone-900/30 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="我的收藏"
    >
      <div className="flex h-full w-full max-w-md flex-col bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-stone-200 pb-4">
          <h2 className="text-lg font-semibold text-stone-900">我的收藏</h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg px-3 py-1.5 text-sm text-stone-600 hover:bg-stone-100"
          >
            关闭
          </button>
        </div>
        <div className="mt-6 flex-1 space-y-3 text-sm text-stone-600">
          <p>
            已收藏可迁移表达：<strong className="text-stone-900">{exprCount}</strong> 条
          </p>
          <p>
            已收藏乐句：<strong className="text-stone-900">{lineCount}</strong> 句
          </p>
          <p className="rounded-xl bg-stone-50 p-4 text-xs text-stone-500">
            跨曲目分组列表与 Markdown / Anki 导出功能将在工单 08 接入。
          </p>
        </div>
      </div>
    </div>
  );
}
