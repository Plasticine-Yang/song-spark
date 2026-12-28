import { useEffect, useState } from 'react';
import {
  IconArrowLeft,
  IconAward,
  IconCheck,
  IconChevronDown,
  IconClose,
  OctopotBrandMark,
} from '../../../components/Icons';
import {
  getSegmentProgressKey,
  orderSegmentsForNavigation,
  READING_AID_LABELS,
} from '../../../domain/segments';
import type { SegmentV1, SongPackV1 } from '../../../domain/types';
import { useAppStore } from '../../../store/useAppStore';
import { ReadingAidControl } from './ReadingAidControl';
import { StageStepper } from './StageStepper';

export interface MobileStudyHeaderProps {
  pack: SongPackV1;
  activeSegment: SegmentV1;
}

export function MobileStudyHeader({ pack, activeSegment }: MobileStudyHeaderProps) {
  const stage = useAppStore((s) => s.stage);
  const viewMode = useAppStore((s) => s.viewMode);
  const readingAid = useAppStore((s) => s.readingAid);
  const progress = useAppStore((s) => s.progress);

  const setStage = useAppStore((s) => s.setStage);
  const setViewMode = useAppStore((s) => s.setViewMode);
  const setReadingAid = useAppStore((s) => s.setReadingAid);
  const setActiveSegmentId = useAppStore((s) => s.setActiveSegmentId);
  const setActiveLineId = useAppStore((s) => s.setActiveLineId);
  const setTakeawayModalOpen = useAppStore((s) => s.setTakeawayModalOpen);
  const goToCatalog = useAppStore((s) => s.goToCatalog);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [aidOpen, setAidOpen] = useState(false);

  const orderedSegments = orderSegmentsForNavigation(pack.segments, pack.defaultSegmentId);
  const songProgress = progress[pack.id]?.segments;

  useEffect(() => {
    if (!sheetOpen && !aidOpen) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSheetOpen(false);
        setAidOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sheetOpen, aidOpen]);

  const handleSelectSegment = (segment: SegmentV1) => {
    setActiveSegmentId(segment.id);
    setActiveLineId(segment.lines[0]?.id ?? null);
    if (viewMode !== 'guided') {
      setViewMode('guided');
    }
    setSheetOpen(false);
  };

  return (
    <>
      <header
        data-testid="mobile-study-header"
        className="z-20 shrink-0 border-b border-[var(--pd-color-border)] bg-[var(--pd-color-surface)]/95"
      >
        <div className="flex items-center justify-between gap-1.5 px-3 py-1.5">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <button
              type="button"
              aria-label="返回曲库"
              onClick={goToCatalog}
              className="octo-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] text-[var(--pd-color-ink)]"
            >
              <IconArrowLeft className="h-4 w-4" />
            </button>

            <OctopotBrandMark className="h-7 w-7 shrink-0" />

            <button
              type="button"
              data-testid="mobile-segment-trigger"
              aria-expanded={sheetOpen}
              onClick={() => {
                setAidOpen(false);
                setSheetOpen(true);
              }}
              className="octo-press octo-dark-surface inline-flex min-h-9 min-w-0 max-w-[126px] items-center gap-1 rounded-full bg-[var(--pd-color-navy)] px-3 text-xs font-bold text-[var(--pd-color-accent-ink)]"
            >
              <span className="truncate">{activeSegment.shortLabel}</span>
              <IconChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--pd-color-coral)]" />
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              aria-pressed={viewMode === 'free'}
              onClick={() => setViewMode(viewMode === 'free' ? 'guided' : 'free')}
              className={`octo-press inline-flex min-h-9 items-center rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap ${
                viewMode === 'free'
                  ? 'octo-dark-surface border-[var(--pd-color-navy)] bg-[var(--pd-color-navy)] text-[var(--pd-color-accent-ink)]'
                  : 'border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] text-[var(--pd-color-ink)]'
              }`}
            >
              {viewMode === 'free' ? '四步走' : '自由练习'}
            </button>

            <button
              type="button"
              data-testid="mobile-reading-aid-trigger"
              aria-expanded={aidOpen}
              onClick={() => setAidOpen((prev) => !prev)}
              className={`octo-press inline-flex min-h-9 items-center gap-0.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap ${
                aidOpen
                  ? 'bg-[var(--pd-color-coral-soft)] text-[var(--pd-color-accent)]'
                  : 'bg-[var(--pd-color-surface-recessed)] text-[var(--pd-color-ink)]'
              }`}
            >
              <span>{READING_AID_LABELS[readingAid]}</span>
              <IconChevronDown
                className={`h-3 w-3 shrink-0 transition-transform duration-[var(--pd-motion-fast)] ${
                  aidOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <button
              type="button"
              aria-label="单曲收获卡"
              onClick={() => setTakeawayModalOpen(true)}
              className="octo-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--pd-color-accent)]/25 bg-[var(--pd-color-coral-soft)] text-[var(--pd-color-accent)]"
            >
              <IconAward className="h-4 w-4" />
            </button>
          </div>
        </div>

        {aidOpen && (
          <div
            data-testid="mobile-reading-aid-panel"
            className="octo-surface-enter flex items-center justify-center border-t border-[var(--pd-color-border)]/70 bg-[var(--pd-color-bg)] px-3 py-2"
          >
            <ReadingAidControl
              readingAid={readingAid}
              onReadingAidChange={(level) => {
                setReadingAid(level);
                setAidOpen(false);
              }}
              compact
            />
          </div>
        )}

        {viewMode === 'guided' && (
          <div className="px-3 pt-0.5 pb-2">
            <StageStepper stage={stage} onSelectStage={setStage} />
          </div>
        )}
      </header>

      {sheetOpen && (
        <div
          data-testid="mobile-segment-sheet"
          role="dialog"
          aria-modal="true"
          aria-label="选择乐段"
          className="fixed inset-0 z-40 flex items-end bg-[var(--pd-color-navy)]/42 backdrop-blur-[2px]"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setSheetOpen(false);
            }
          }}
        >
          <div className="octo-modal-enter flex max-h-[78dvh] w-full flex-col overflow-hidden rounded-t-[var(--pd-radius-lg)] bg-[var(--pd-color-bg)] shadow-[var(--octo-shadow-stage)]">
            <div className="flex items-center justify-between border-b border-[var(--pd-color-border)] bg-[var(--pd-color-surface)] px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <OctopotBrandMark className="h-8 w-8 shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-jp truncate text-sm font-bold text-[var(--pd-color-ink)]">
                    {pack.title}
                  </h2>
                  <p className="truncate text-xs text-[var(--pd-color-ink-muted)]">{pack.artist}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="octo-press inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-[var(--pd-color-surface-recessed)] px-3 text-xs font-semibold text-[var(--pd-color-ink)]"
              >
                <IconClose className="h-3.5 w-3.5" />
                <span>关闭</span>
              </button>
            </div>

            <nav
              aria-label="乐段导航"
              className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain p-3.5"
            >
              {orderedSegments.map((segment) => {
                const isActive = viewMode === 'guided' && segment.id === activeSegment.id;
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
                        ? 'octo-dark-surface border-[var(--pd-color-navy)] bg-[var(--pd-color-navy)] text-[var(--pd-color-accent-ink)]'
                        : 'border-[var(--pd-color-border)] bg-[var(--pd-color-surface)] text-[var(--pd-color-ink)]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold">{segment.shortLabel}</span>
                      <span
                        className={`octo-nums shrink-0 text-[11px] font-medium ${
                          isActive
                            ? 'text-[var(--pd-color-coral)]'
                            : 'text-[var(--pd-color-ink-muted)]'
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
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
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
          </div>
        </div>
      )}
    </>
  );
}
