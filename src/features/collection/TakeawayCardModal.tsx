import { useEffect, useMemo } from 'react';
import { IconAward, IconCheck, IconClose, IconSparkles } from '../../components/Icons';
import {
  buildExportGroups,
  downloadTextFile,
  exportToAnkiTsv,
  exportToMarkdown,
  getLineSurfaceText,
} from '../../domain/exporters';
import { countCompletedUniqueSegments, isSongGraduated } from '../../domain/graduation';
import { getSegmentProgressKey, orderSegmentsForNavigation } from '../../domain/segments';
import type { SegmentV1, SongPackV1 } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';

export interface TakeawayCardModalProps {
  pack: SongPackV1;
}

function getUniqueOrderedSegments(
  pack: SongPackV1,
): Array<{ progressKey: string; segment: SegmentV1 }> {
  const ordered = orderSegmentsForNavigation(pack.segments, pack.defaultSegmentId);
  const seen = new Set<string>();
  const rows: Array<{ progressKey: string; segment: SegmentV1 }> = [];
  for (const segment of ordered) {
    const progressKey = getSegmentProgressKey(segment);
    if (!seen.has(progressKey)) {
      seen.add(progressKey);
      rows.push({ progressKey, segment });
    }
  }
  return rows;
}

export function TakeawayCardModal({ pack }: TakeawayCardModalProps) {
  const open = useAppStore((s) => s.takeawayModalOpen);
  const setOpen = useAppStore((s) => s.setTakeawayModalOpen);
  const progress = useAppStore((s) => s.progress);
  const collections = useAppStore((s) => s.collections);
  const loadedPacks = useAppStore((s) => s.loadedPacks);
  const songIndex = useAppStore((s) => s.songIndex);
  const toggleSavedExpression = useAppStore((s) => s.toggleSavedExpression);
  const toggleSavedLine = useAppStore((s) => s.toggleSavedLine);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen]);

  const exportGroups = useMemo(
    () =>
      buildExportGroups([pack.id], { ...loadedPacks, [pack.id]: pack }, songIndex, collections),
    [pack, loadedPacks, songIndex, collections],
  );

  if (!open) {
    return null;
  }

  const songProgress = progress[pack.id];
  const { completed, total } = countCompletedUniqueSegments(pack, songProgress);
  const graduated = isSongGraduated(pack, songProgress);
  const uniqueSegments = getUniqueOrderedSegments(pack);

  const songExprRefs = collections.expressions.filter((r) => r.songId === pack.id);
  const songLineRefs = collections.lines.filter((r) => r.songId === pack.id);
  const canExport = exportGroups.length > 0;
  const safeBaseName = pack.id.replace(/[^a-zA-Z0-9_-]/g, '_') || 'song';

  const handleExportMarkdown = () => {
    if (!canExport) return;
    downloadTextFile(
      `${safeBaseName}-notes.md`,
      exportToMarkdown(exportGroups),
      'text/markdown;charset=utf-8',
    );
  };

  const handleExportAnki = () => {
    if (!canExport) return;
    downloadTextFile(
      `${safeBaseName}-anki.tsv`,
      exportToAnkiTsv(exportGroups),
      'text/tab-separated-values;charset=utf-8',
    );
  };

  return (
    <div
      data-testid="takeaway-card-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[var(--pd-color-navy)]/42 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="单曲收获卡"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          setOpen(false);
        }
      }}
    >
      <div className="octo-modal-enter flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[var(--pd-radius-lg)] bg-[var(--pd-color-bg)] shadow-[var(--octo-shadow-stage)]">
        <div className="flex items-center justify-between border-b border-[var(--pd-color-border)] bg-[var(--pd-color-surface)] px-6 py-4">
          <div className="min-w-0">
            <h2 className="font-display flex items-center gap-2 truncate text-lg font-extrabold tracking-[-0.02em] text-[var(--pd-color-ink)]">
              <IconAward className="h-5 w-5 shrink-0 text-[var(--pd-color-accent)]" />
              <span className="truncate">单曲收获卡 · {pack.title}</span>
            </h2>
            <p className="mt-0.5 text-xs text-[var(--pd-color-ink-muted)]">{pack.artist}</p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="octo-press inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full bg-[var(--pd-color-surface-recessed)] px-3.5 py-1.5 text-sm font-semibold text-[var(--pd-color-ink)]"
          >
            <IconClose className="h-3.5 w-3.5" />
            <span>关闭</span>
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
          {graduated ? (
            <div className="octo-navy-banner octo-dark-surface p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-display flex items-center gap-1.5 text-sm font-bold text-[var(--pd-color-accent-ink)]">
                    <IconSparkles className="h-4 w-4 text-[var(--pd-color-coral)]" />
                    <span>全曲核心乐段已全部通关！</span>
                  </p>
                  <p className="mt-1 text-xs text-[var(--pd-color-accent-ink)]/80">
                    已完成全部核心乐段跟唱验收，随时可以导出本曲学习笔记长期巩固。
                  </p>
                </div>
                <span className="octo-nums shrink-0 rounded-full bg-[var(--pd-color-coral)] px-3 py-1 text-xs font-bold text-[var(--pd-color-navy)]">
                  {completed}/{total}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-[var(--pd-radius-md)] bg-[var(--pd-color-surface)] px-4 py-3 text-sm text-[var(--pd-color-ink-muted)]">
              <span>核心乐段通关进度</span>
              <strong className="octo-nums text-[var(--pd-color-ink)]">
                {completed}/{total}
              </strong>
            </div>
          )}

          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-[var(--pd-color-ink-muted)]">乐段徽标汇总</h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {uniqueSegments.map(({ progressKey, segment }) => {
                const segProg = songProgress?.segments[progressKey];
                const isDone = Boolean(segProg?.completedAt);

                return (
                  <div
                    key={progressKey}
                    data-testid={`takeaway-segment-${progressKey}`}
                    className={`rounded-[var(--pd-radius-md)] border p-3.5 ${
                      isDone
                        ? 'border-[var(--pd-color-success)]/35 bg-[var(--pd-color-surface)]'
                        : 'border-[var(--pd-color-border)] bg-[var(--pd-color-surface)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[var(--pd-color-ink)]">
                        {segment.shortLabel}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          isDone
                            ? 'bg-[var(--pd-color-success)]/12 text-[var(--pd-color-success)]'
                            : 'bg-[var(--pd-color-surface-recessed)] text-[var(--pd-color-ink-muted)]'
                        }`}
                      >
                        {isDone && <IconCheck className="h-3 w-3" />}
                        <span>{isDone ? '已通关' : '待通关'}</span>
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[var(--pd-color-ink-muted)]">
                      {segment.title}
                    </p>
                    {isDone && segProg?.highestBadge && (
                      <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--pd-color-accent)]">
                        <IconAward className="h-3.5 w-3.5" />
                        <span>{segProg.highestBadge}</span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="octo-nums text-xs font-semibold text-[var(--pd-color-ink-muted)]">
              本曲已收藏（{songExprRefs.length} 条可迁移表达 · {songLineRefs.length} 个乐句）
            </h3>

            {songExprRefs.length === 0 && songLineRefs.length === 0 ? (
              <p className="rounded-[var(--pd-radius-md)] border border-dashed border-[var(--pd-color-border)] bg-[var(--pd-color-surface)] p-4 text-xs text-[var(--pd-color-ink-muted)]">
                还没有收藏本曲的可迁移表达或乐句。
              </p>
            ) : (
              <div className="space-y-2.5">
                {songExprRefs.map((ref) => {
                  const expr = pack.segments
                    .find((seg) => seg.id === ref.segmentId)
                    ?.expressions.find((item) => item.id === ref.exprId);
                  if (!expr) return null;
                  return (
                    <div
                      key={`${ref.segmentId}:${ref.exprId}`}
                      className="octo-card flex items-start justify-between gap-3 p-3.5"
                    >
                      <div className="min-w-0">
                        <p className="font-jp text-sm font-bold text-[var(--pd-color-ink)]">
                          {expr.jp}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--pd-color-ink-muted)]">
                          {expr.reading} · {expr.meaningZh}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`取消收藏表达 ${expr.jp}`}
                        onClick={() =>
                          toggleSavedExpression({
                            songId: pack.id,
                            segmentId: ref.segmentId,
                            exprId: ref.exprId,
                          })
                        }
                        className="octo-press min-h-9 shrink-0 rounded-full border border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] px-3 py-1 text-xs font-semibold text-[var(--pd-color-ink-muted)] hover:border-[var(--pd-color-danger)]/40 hover:text-[var(--pd-color-danger)]"
                      >
                        取消收藏
                      </button>
                    </div>
                  );
                })}

                {songLineRefs.map((ref) => {
                  const line = pack.segments
                    .find((seg) => seg.id === ref.segmentId)
                    ?.lines.find((item) => item.id === ref.lineId);
                  if (!line) return null;
                  const lineText = getLineSurfaceText(line);
                  return (
                    <div
                      key={`${ref.segmentId}:${ref.lineId}`}
                      className="octo-card flex items-start justify-between gap-3 p-3.5"
                    >
                      <div className="min-w-0">
                        <p className="font-jp text-sm font-bold text-[var(--pd-color-ink)]">
                          {lineText}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--pd-color-ink-muted)]">
                          {line.naturalZh}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`取消收藏乐句 ${lineText}`}
                        onClick={() =>
                          toggleSavedLine({
                            songId: pack.id,
                            segmentId: ref.segmentId,
                            lineId: ref.lineId,
                          })
                        }
                        className="octo-press min-h-9 shrink-0 rounded-full border border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] px-3 py-1 text-xs font-semibold text-[var(--pd-color-ink-muted)] hover:border-[var(--pd-color-danger)]/40 hover:text-[var(--pd-color-danger)]"
                      >
                        取消收藏
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-[var(--pd-color-border)] bg-[var(--pd-color-surface)] px-5 py-4 sm:px-6">
          <button
            type="button"
            disabled={!canExport}
            onClick={handleExportMarkdown}
            className="octo-press octo-dark-surface min-h-11 flex-1 rounded-full bg-[var(--pd-color-navy)] px-4 py-2 text-xs font-semibold text-[var(--pd-color-accent-ink)] disabled:cursor-not-allowed disabled:bg-[var(--pd-color-surface-recessed)] disabled:text-[var(--pd-color-ink-muted)]"
          >
            导出本曲 Markdown (.md)
          </button>
          <button
            type="button"
            disabled={!canExport}
            onClick={handleExportAnki}
            className="octo-press min-h-11 flex-1 rounded-full border border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] px-4 py-2 text-xs font-semibold text-[var(--pd-color-ink)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            导出本曲 Anki (.tsv)
          </button>
        </div>
      </div>
    </div>
  );
}
