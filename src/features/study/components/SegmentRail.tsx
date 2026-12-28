import {
  IconArrowLeft,
  IconAward,
  IconCheck,
  IconList,
  OctopotBrandMark,
} from '../../../components/Icons';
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
      aria-label="乐段导航"
      className="flex h-full min-h-0 w-[264px] shrink-0 flex-col overflow-hidden rounded-tl-[var(--pd-radius-xl)] border-r border-[var(--pd-color-border)] bg-[var(--pd-color-surface)]/75"
    >
      <div className="shrink-0 border-b border-[var(--pd-color-border)]/80 px-5 py-5">
        <div className="flex items-center gap-3">
          <OctopotBrandMark className="h-9 w-9 shrink-0" />
          <div className="min-w-0">
            <h1 className="font-jp truncate text-base font-bold tracking-[-0.02em] text-[var(--pd-color-ink)]">
              {pack.title}
            </h1>
            <p className="mt-0.5 truncate text-xs text-[var(--pd-color-ink-muted)]">
              {pack.artist}
            </p>
          </div>
        </div>
      </div>

      <nav className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain p-3.5">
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
              className={`octo-press flex min-h-11 w-full shrink-0 flex-col items-start rounded-[var(--pd-radius-md)] border px-3.5 py-2.5 text-left ${
                isActive
                  ? 'octo-dark-surface border-[var(--pd-color-navy)] bg-[var(--pd-color-navy)] text-[var(--pd-color-accent-ink)] shadow-[var(--octo-shadow-pill)]'
                  : 'border-[var(--pd-color-border)] bg-[var(--pd-color-surface)] text-[var(--pd-color-ink)] hover:border-[var(--pd-color-accent)]/40'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="truncate text-sm font-bold">{segment.shortLabel}</span>
                <span
                  className={`octo-nums shrink-0 text-[11px] font-medium ${
                    isActive ? 'text-[var(--pd-color-coral)]' : 'text-[var(--pd-color-ink-muted)]'
                  }`}
                >
                  {segment.lines.length} 句
                </span>
              </div>

              <span
                className={`mt-0.5 w-full truncate text-xs ${
                  isActive
                    ? 'text-[var(--pd-color-accent-ink)]/75'
                    : 'text-[var(--pd-color-ink-muted)]'
                }`}
              >
                {segment.title}
              </span>

              {(segment.recommended || isCompleted) && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                  {segment.recommended && (
                    <span
                      className={
                        isActive
                          ? 'text-[var(--pd-color-coral)]'
                          : 'text-[var(--pd-color-success)]'
                      }
                    >
                      推荐首学
                    </span>
                  )}
                  {isCompleted && (
                    <span
                      className={`inline-flex items-center gap-1 ${
                        isActive
                          ? 'text-[var(--pd-color-accent-ink)]'
                          : 'text-[var(--pd-color-success)]'
                      }`}
                    >
                      <IconCheck className="h-3 w-3" />
                      <span>已通关</span>
                    </span>
                  )}
                </div>
              )}

              {isCompleted && segProgress?.highestBadge && (
                <span
                  className={`mt-1 w-full truncate text-[11px] font-medium ${
                    isActive
                      ? 'text-[var(--pd-color-accent-ink)]/85'
                      : 'text-[var(--pd-color-accent)]'
                  }`}
                >
                  {segProgress.highestBadge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="flex shrink-0 flex-col gap-2 border-t border-[var(--pd-color-border)]/80 p-3.5">
        <button
          type="button"
          onClick={() => setViewMode(viewMode === 'free' ? 'guided' : 'free')}
          aria-pressed={viewMode === 'free'}
          className={`octo-press flex min-h-10 w-full items-center justify-start gap-2 rounded-full border px-3.5 py-2 text-sm font-semibold ${
            viewMode === 'free'
              ? 'octo-dark-surface border-[var(--pd-color-navy)] bg-[var(--pd-color-navy)] text-[var(--pd-color-accent-ink)]'
              : 'border-[var(--pd-color-border)] bg-[var(--pd-color-surface)] text-[var(--pd-color-ink)] hover:border-[var(--pd-color-accent)]/40'
          }`}
        >
          <IconList className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">
            {viewMode === 'free' ? '四步走' : '自由练习'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTakeawayModalOpen(true)}
          className="octo-press flex min-h-10 w-full items-center justify-start gap-2 rounded-full border border-[var(--pd-color-accent)]/25 bg-[var(--pd-color-coral-soft)] px-3.5 py-2 text-sm font-semibold text-[var(--pd-color-accent)] hover:border-[var(--pd-color-accent)]/45"
        >
          <IconAward className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">单曲收获卡</span>
        </button>

        <button
          type="button"
          onClick={goToCatalog}
          className="octo-press flex min-h-10 w-full items-center justify-start gap-2 rounded-full border border-[var(--pd-color-border)] bg-[var(--pd-color-surface)] px-3.5 py-2 text-sm font-semibold text-[var(--pd-color-ink-muted)] hover:text-[var(--pd-color-ink)]"
        >
          <IconArrowLeft className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">返回曲库</span>
        </button>
      </div>
    </aside>
  );
}
