import { getSegmentProgressKey, orderSegmentsForNavigation } from '../../../domain/segments';
import type { SegmentV1, SongPackV1 } from '../../../domain/types';
import { useAppStore } from '../../../store/useAppStore';

export interface SegmentRailProps {
  pack: SongPackV1;
  activeSegmentId: string;
}

export function SegmentRail({ pack, activeSegmentId }: SegmentRailProps) {
  const viewMode = useAppStore((s) => s.viewMode);
  const progress = useAppStore((s) => s.progress);
  const setActiveSegmentId = useAppStore((s) => s.setActiveSegmentId);
  const setActiveLineId = useAppStore((s) => s.setActiveLineId);
  const setViewMode = useAppStore((s) => s.setViewMode);
  const setTakeawayModalOpen = useAppStore((s) => s.setTakeawayModalOpen);
  const goToCatalog = useAppStore((s) => s.goToCatalog);

  const orderedSegments = orderSegmentsForNavigation(pack.segments, pack.defaultSegmentId);
  const songProgress = progress[pack.id]?.segments;

  const handleSelectSegment = (segment: SegmentV1) => {
    setActiveSegmentId(segment.id);
    setActiveLineId(segment.lines[0]?.id ?? null);
    if (viewMode !== 'guided') {
      setViewMode('guided');
    }
  };

  return (
    <aside
      data-testid="segment-rail"
      aria-label="乐段章节导航"
      className="flex shrink-0 flex-col border-b border-stone-200 bg-white min-[861px]:w-[248px] min-[861px]:border-r min-[861px]:border-b-0"
    >
      <div className="border-b border-stone-100 px-4 py-3.5 min-[861px]:py-5">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
            {pack.levelHint}
          </span>
        </div>
        <h1 className="font-jp mt-2 truncate text-base font-bold text-stone-900 min-[861px]:text-lg">
          {pack.title}
        </h1>
        <p className="mt-0.5 truncate text-xs text-stone-500">
          {pack.artist} · {pack.segments.length} 个乐段
        </p>
      </div>

      <nav className="flex gap-2 overflow-x-auto px-3 py-2.5 min-[861px]:flex-1 min-[861px]:flex-col min-[861px]:overflow-y-auto min-[861px]:p-3">
        {orderedSegments.map((segment) => {
          const isActive = viewMode === 'guided' && segment.id === activeSegmentId;
          const segProgress = songProgress?.[getSegmentProgressKey(segment)];
          const isCompleted = Boolean(segProgress?.completedAt);

          return (
            <button
              key={segment.id}
              type="button"
              data-testid={`segment-nav-${segment.id}`}
              onClick={() => handleSelectSegment(segment)}
              aria-current={isActive ? 'true' : undefined}
              className={`group flex min-h-11 shrink-0 flex-col items-start rounded-xl border px-3 py-2 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 max-[860px]:min-w-[144px] min-[861px]:w-full ${
                isActive
                  ? 'border-amber-300 bg-amber-50/90 text-stone-900 shadow-xs'
                  : 'border-stone-200/80 bg-white text-stone-700 hover:border-stone-300 hover:bg-stone-50'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="truncate text-sm font-semibold text-stone-900">
                  {segment.shortLabel}
                </span>
                <span className="shrink-0 text-[11px] text-stone-500">
                  {segment.lines.length} 句
                </span>
              </div>

              <span className="mt-0.5 w-full truncate text-xs text-stone-500">{segment.title}</span>

              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {segment.recommended && (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                    推荐首学
                  </span>
                )}
                {isCompleted && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                    <span aria-hidden="true">✓</span>
                    <span>已通关</span>
                  </span>
                )}
              </div>

              {isCompleted && segProgress?.highestBadge && (
                <span className="mt-1 w-full truncate text-[10px] font-medium text-amber-800">
                  {segProgress.highestBadge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="flex flex-wrap gap-2 border-t border-stone-100 bg-stone-50/70 p-2.5 min-[861px]:flex-col min-[861px]:p-3">
        <button
          type="button"
          onClick={() => setViewMode(viewMode === 'free' ? 'guided' : 'free')}
          aria-pressed={viewMode === 'free'}
          className={`flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 min-[861px]:w-full min-[861px]:justify-start min-[861px]:text-sm ${
            viewMode === 'free'
              ? 'border-stone-900 bg-stone-900 text-white'
              : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300 hover:bg-stone-50'
          }`}
        >
          <span aria-hidden="true">☰</span>
          <span>{viewMode === 'free' ? '返回闯关引导' : '整曲自由歌词台'}</span>
        </button>

        <button
          type="button"
          onClick={() => setTakeawayModalOpen(true)}
          className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 transition hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 min-[861px]:w-full min-[861px]:justify-start min-[861px]:text-sm"
        >
          <span aria-hidden="true">★</span>
          <span>单曲收获卡</span>
        </button>

        <button
          type="button"
          onClick={goToCatalog}
          className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 transition hover:border-stone-300 hover:bg-stone-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 min-[861px]:w-full min-[861px]:justify-start min-[861px]:text-sm"
        >
          <span aria-hidden="true">←</span>
          <span>返回曲库</span>
        </button>
      </div>
    </aside>
  );
}
