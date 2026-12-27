import { useEffect, useMemo, useRef } from 'react';
import {
  buildExportGroups,
  downloadTextFile,
  exportToAnkiTsv,
  exportToMarkdown,
  getLineSurfaceText,
} from '../../domain/exporters';
import { useAppStore } from '../../store/useAppStore';

export function CollectionDrawer() {
  const open = useAppStore((s) => s.collectionDrawerOpen);
  const setOpen = useAppStore((s) => s.setCollectionDrawerOpen);
  const songIndex = useAppStore((s) => s.songIndex);
  const loadedPacks = useAppStore((s) => s.loadedPacks);
  const collections = useAppStore((s) => s.collections);
  const loadSongPack = useAppStore((s) => s.loadSongPack);
  const toggleSavedExpression = useAppStore((s) => s.toggleSavedExpression);
  const toggleSavedLine = useAppStore((s) => s.toggleSavedLine);

  const attemptedIdsRef = useRef<Set<string>>(new Set());

  const referencedSongIds = useMemo(() => {
    const ids = new Set<string>();
    for (const ref of collections.expressions) {
      ids.add(ref.songId);
    }
    for (const ref of collections.lines) {
      ids.add(ref.songId);
    }
    return Array.from(ids);
  }, [collections]);

  useEffect(() => {
    if (!open) {
      attemptedIdsRef.current.clear();
      return;
    }
    for (const songId of referencedSongIds) {
      if (!loadedPacks[songId] && !attemptedIdsRef.current.has(songId)) {
        attemptedIdsRef.current.add(songId);
        void loadSongPack(songId);
      }
    }
  }, [open, referencedSongIds, loadedPacks, loadSongPack]);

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
    () => buildExportGroups(referencedSongIds, loadedPacks, songIndex, collections),
    [referencedSongIds, loadedPacks, songIndex, collections],
  );

  if (!open) {
    return null;
  }

  const totalSaved = collections.expressions.length + collections.lines.length;
  const canExport = exportGroups.length > 0;

  const handleExportMarkdown = () => {
    if (!canExport) return;
    downloadTextFile(
      'song-spark-collection.md',
      exportToMarkdown(exportGroups),
      'text/markdown;charset=utf-8',
    );
  };

  const handleExportAnki = () => {
    if (!canExport) return;
    downloadTextFile(
      'song-spark-collection.tsv',
      exportToAnkiTsv(exportGroups),
      'text/tab-separated-values;charset=utf-8',
    );
  };

  return (
    <div
      data-testid="collection-drawer"
      className="fixed inset-0 z-40 flex justify-end bg-stone-900/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="我的收藏"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          setOpen(false);
        }
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-stone-900">我的收藏</h2>
            <p className="mt-0.5 text-xs text-stone-500">
              共 {collections.expressions.length} 条可迁移表达 · {collections.lines.length} 个乐句
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="min-h-10 rounded-lg px-3 py-1.5 text-sm font-medium text-stone-600 transition hover:bg-stone-100"
          >
            关闭
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {totalSaved === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50 p-6 text-center text-sm text-stone-500">
              <p className="font-medium text-stone-700">暂无已收藏内容</p>
              <p className="mt-1 text-xs">
                在乐段「精学拆解」或「自由歌词台」中点击收藏，可在此跨歌曲汇总并一键导出。
              </p>
            </div>
          ) : (
            referencedSongIds.map((songId) => {
              const pack = loadedPacks[songId];
              const indexEntry = songIndex?.songs.find((s) => s.id === songId);
              const title = pack?.title ?? indexEntry?.title ?? songId;
              const artist = pack?.artist ?? indexEntry?.artist ?? '';
              const songExprRefs = collections.expressions.filter((r) => r.songId === songId);
              const songLineRefs = collections.lines.filter((r) => r.songId === songId);

              return (
                <section
                  key={songId}
                  data-testid={`collection-song-${songId}`}
                  className="space-y-3"
                >
                  <div className="border-b border-stone-100 pb-2">
                    <h3 className="font-jp text-sm font-bold text-stone-900">{title}</h3>
                    {artist && <p className="text-xs text-stone-500">{artist}</p>}
                  </div>

                  {songExprRefs.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold text-stone-500">可迁移表达</h4>
                      {songExprRefs.map((ref) => {
                        const expr = pack?.segments
                          .find((seg) => seg.id === ref.segmentId)
                          ?.expressions.find((item) => item.id === ref.exprId);

                        return (
                          <div
                            key={`${ref.songId}:${ref.segmentId}:${ref.exprId}`}
                            className="rounded-xl border border-stone-200 bg-stone-50/70 p-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-jp text-sm font-semibold text-stone-900">
                                  {expr ? expr.jp : ref.exprId}
                                </p>
                                {expr ? (
                                  <>
                                    <p className="mt-0.5 text-xs text-stone-500">
                                      {expr.reading} · {expr.romaji}
                                    </p>
                                    <p className="mt-1 text-xs font-medium text-stone-800">
                                      {expr.meaningZh}
                                    </p>
                                    <p className="mt-1 text-[11px] text-stone-600">
                                      {expr.usageNote}
                                    </p>
                                    <p className="font-jp mt-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[11px] text-stone-700 ring-1 ring-stone-200/70">
                                      {expr.dailyExampleJp}
                                      <span className="mt-0.5 block font-sans text-stone-500">
                                        {expr.dailyExampleZh}
                                      </span>
                                    </p>
                                  </>
                                ) : (
                                  <p className="mt-1 text-xs text-stone-500">
                                    正在加载或暂未获取歌曲学习包明细（{ref.exprId}）
                                  </p>
                                )}
                              </div>
                              <button
                                type="button"
                                aria-label={`取消收藏表达 ${expr ? expr.jp : ref.exprId}`}
                                onClick={() =>
                                  toggleSavedExpression({
                                    songId: ref.songId,
                                    segmentId: ref.segmentId,
                                    exprId: ref.exprId,
                                  })
                                }
                                className="shrink-0 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs text-stone-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                              >
                                取消收藏
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {songLineRefs.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold text-stone-500">乐句</h4>
                      {songLineRefs.map((ref) => {
                        const line = pack?.segments
                          .find((seg) => seg.id === ref.segmentId)
                          ?.lines.find((item) => item.id === ref.lineId);

                        return (
                          <div
                            key={`${ref.songId}:${ref.segmentId}:${ref.lineId}`}
                            className="rounded-xl border border-stone-200 bg-stone-50/70 p-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                {line ? (
                                  <>
                                    <p className="font-jp text-sm font-semibold text-stone-900">
                                      {getLineSurfaceText(line)}
                                    </p>
                                    <p className="mt-1 text-xs text-stone-800">{line.naturalZh}</p>
                                    <p className="mt-0.5 text-[11px] text-stone-500">
                                      直译：{line.literalZh}
                                    </p>
                                  </>
                                ) : (
                                  <p className="text-xs text-stone-500">
                                    正在加载或暂未获取歌曲学习包明细（{ref.lineId}）
                                  </p>
                                )}
                              </div>
                              <button
                                type="button"
                                aria-label={`取消收藏乐句 ${line ? getLineSurfaceText(line) : ref.lineId}`}
                                onClick={() =>
                                  toggleSavedLine({
                                    songId: ref.songId,
                                    segmentId: ref.segmentId,
                                    lineId: ref.lineId,
                                  })
                                }
                                className="shrink-0 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs text-stone-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                              >
                                取消收藏
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })
          )}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-stone-200 bg-stone-50 px-6 py-4">
          <button
            type="button"
            disabled={!canExport}
            onClick={handleExportMarkdown}
            className="min-h-10 flex-1 rounded-xl bg-stone-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:bg-stone-300"
          >
            导出 Markdown (.md)
          </button>
          <button
            type="button"
            disabled={!canExport}
            onClick={handleExportAnki}
            className="min-h-10 flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 transition hover:border-amber-300 hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            导出 Anki (.tsv)
          </button>
        </div>
      </div>
    </div>
  );
}
