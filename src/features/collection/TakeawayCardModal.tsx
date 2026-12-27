import { useEffect, useMemo } from 'react';
import {
  buildExportGroups,
  downloadTextFile,
  exportToAnkiTsv,
  exportToMarkdown,
  getLineSurfaceText,
} from '../../domain/exporters';
import {
  countCompletedUniqueSegments,
  isSongGraduated,
} from '../../domain/graduation';
import { getSegmentProgressKey, orderSegmentsForNavigation } from '../../domain/segments';
import type { SegmentV1, SongPackV1 } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';

export interface TakeawayCardModalProps {
  pack: SongPackV1;
}

function getUniqueOrderedSegments(pack: SongPackV1): Array<{ progressKey: string; segment: SegmentV1 }> {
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
      buildExportGroups(
        [pack.id],
        { ...loadedPacks, [pack.id]: pack },
        songIndex,
        collections,
      ),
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
      className="fixed inset-0 z-40 flex items-center justify-center bg-stone-900/35 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="单曲收获卡"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          setOpen(false);
        }
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-stone-900">
              ★ 单曲收获卡 · {pack.title}
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">{pack.artist}</p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="min-h-10 shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-stone-600 transition hover:bg-stone-100"
          >
            关闭
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {graduated ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold">🎉 全曲核心乐段已全部通关！</p>
                  <p className="mt-0.5 text-xs text-amber-800">
                    已完成全部核心乐段跟唱验收，随时可以导出本曲学习笔记长期巩固。
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-amber-200/80 px-3 py-1 text-xs font-bold text-amber-950">
                  {completed}/{total}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-700">
              <span>核心乐段通关进度</span>
              <strong className="text-stone-900">
                {completed}/{total}
              </strong>
            </div>
          )}

          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold tracking-wide text-stone-500">乐段徽标汇总</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {uniqueSegments.map(({ progressKey, segment }) => {
                const segProg = songProgress?.segments[progressKey];
                const isDone = Boolean(segProg?.completedAt);

                return (
                  <div
                    key={progressKey}
                    data-testid={`takeaway-segment-${progressKey}`}
                    className={`rounded-xl border p-3 ${
                      isDone
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : 'border-stone-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-stone-900">
                        {segment.shortLabel}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          isDone
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-stone-100 text-stone-500'
                        }`}
                      >
                        {isDone ? '✓ 已通关' : '待通关'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-stone-500">{segment.title}</p>
                    {isDone && segProg?.highestBadge && (
                      <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                        {segProg.highestBadge}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wide text-stone-500">
              本曲已收藏（{songExprRefs.length} 条可迁移表达 · {songLineRefs.length} 个乐句）
            </h3>

            {songExprRefs.length === 0 && songLineRefs.length === 0 ? (
              <p className="rounded-xl border border-dashed border-stone-200 bg-stone-50 p-4 text-xs text-stone-500">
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
                      className="flex items-start justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50/70 p-3"
                    >
                      <div className="min-w-0">
                        <p className="font-jp text-sm font-semibold text-stone-900">{expr.jp}</p>
                        <p className="mt-0.5 text-xs text-stone-500">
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
                        className="shrink-0 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs text-stone-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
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
                      className="flex items-start justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50/70 p-3"
                    >
                      <div className="min-w-0">
                        <p className="font-jp text-sm font-semibold text-stone-900">{lineText}</p>
                        <p className="mt-0.5 text-xs text-stone-500">{line.naturalZh}</p>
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
                        className="shrink-0 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs text-stone-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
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

        <div className="flex flex-wrap gap-2 border-t border-stone-200 bg-stone-50 px-6 py-4">
          <button
            type="button"
            disabled={!canExport}
            onClick={handleExportMarkdown}
            className="min-h-10 flex-1 rounded-xl bg-stone-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:bg-stone-300"
          >
            导出本曲 Markdown (.md)
          </button>
          <button
            type="button"
            disabled={!canExport}
            onClick={handleExportAnki}
            className="min-h-10 flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 transition hover:border-amber-300 hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            导出本曲 Anki (.tsv)
          </button>
        </div>
      </div>
    </div>
  );
}
