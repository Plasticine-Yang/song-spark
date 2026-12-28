import { useEffect, useMemo, useRef } from 'react';
import { IconClose, IconDownload, IconUpload } from '../../components/Icons';
import { getLineSurfaceText } from '../../domain/exporters';
import { useAppStore } from '../../store/useAppStore';
import { MoraRomaji } from '../study/components/MoraRomaji';
import { useBackupTransfer } from './useBackupTransfer';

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
  const {
    fileInputRef,
    feedback,
    importing,
    exportBackup,
    triggerImport,
    handleFileChange,
    clearFeedback,
  } = useBackupTransfer();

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
      clearFeedback();
      return;
    }
    for (const songId of referencedSongIds) {
      if (!loadedPacks[songId] && !attemptedIdsRef.current.has(songId)) {
        attemptedIdsRef.current.add(songId);
        void loadSongPack(songId);
      }
    }
  }, [open, referencedSongIds, loadedPacks, loadSongPack, clearFeedback]);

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

  if (!open) {
    return null;
  }

  const totalSaved = collections.expressions.length + collections.lines.length;

  return (
    <div
      data-testid="collection-drawer"
      className="fixed inset-0 z-40 flex justify-end bg-[var(--pd-color-navy)]/42 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="我的收藏"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          setOpen(false);
        }
      }}
    >
      <div className="octo-drawer-enter flex h-full w-full max-w-md flex-col bg-[var(--pd-color-bg)] shadow-[var(--octo-shadow-stage)]">
        <div className="flex items-center justify-between border-b border-[var(--pd-color-border)] bg-[var(--pd-color-surface)] px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-extrabold tracking-[-0.02em] text-[var(--pd-color-ink)]">
              我的收藏
            </h2>
            <p className="octo-nums mt-0.5 text-xs text-[var(--pd-color-ink-muted)]">
              共 {collections.expressions.length} 条可迁移表达 · {collections.lines.length} 个乐句
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="octo-press inline-flex min-h-10 items-center gap-1 rounded-full bg-[var(--pd-color-surface-recessed)] px-3.5 py-1.5 text-sm font-semibold text-[var(--pd-color-ink)]"
          >
            <IconClose className="h-3.5 w-3.5" />
            <span>关闭</span>
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {totalSaved === 0 ? (
            <div className="octo-card p-6 text-center text-sm text-[var(--pd-color-ink-muted)]">
              <p className="font-semibold text-[var(--pd-color-ink)]">暂无已收藏内容</p>
              <p className="mt-1.5 text-xs leading-relaxed">
                在「学」或「自由练习」中点击收藏，可在此跨歌曲汇总管理。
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
                  <div className="border-b border-[var(--pd-color-border)] pb-2">
                    <h3 className="font-jp text-sm font-bold text-[var(--pd-color-ink)]">
                      {title}
                    </h3>
                    {artist && (
                      <p className="text-xs text-[var(--pd-color-ink-muted)]">{artist}</p>
                    )}
                  </div>

                  {songExprRefs.length > 0 && (
                    <div className="space-y-2.5">
                      <h4 className="text-xs font-semibold text-[var(--pd-color-ink-muted)]">
                        可迁移表达
                      </h4>
                      {songExprRefs.map((ref) => {
                        const expr = pack?.segments
                          .find((seg) => seg.id === ref.segmentId)
                          ?.expressions.find((item) => item.id === ref.exprId);

                        return (
                          <div
                            key={`${ref.songId}:${ref.segmentId}:${ref.exprId}`}
                            className="octo-card p-4"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-jp text-sm font-bold text-[var(--pd-color-ink)]">
                                  {expr ? expr.jp : ref.exprId}
                                </p>
                                {expr ? (
                                  <>
                                    <p className="mt-0.5 text-xs text-[var(--pd-color-ink-muted)]">
                                      <span className="font-jp">{expr.reading}</span>
                                      <span className="mx-1.5 opacity-60">·</span>
                                      <MoraRomaji romaji={expr.romaji} reading={expr.reading} />
                                    </p>
                                    <p className="mt-1.5 text-xs font-semibold text-[var(--pd-color-ink)]">
                                      {expr.meaningZh}
                                    </p>
                                    <p className="mt-1 text-[11px] leading-relaxed text-[var(--pd-color-ink-muted)]">
                                      {expr.usageNote}
                                    </p>
                                    <p className="font-jp mt-2 rounded-[var(--pd-radius-sm)] bg-[var(--pd-color-bg)] px-3 py-2 text-[11px] text-[var(--pd-color-ink)]">
                                      {expr.dailyExampleJp}
                                      <span className="mt-0.5 block font-sans text-[var(--pd-color-ink-muted)]">
                                        {expr.dailyExampleZh}
                                      </span>
                                    </p>
                                  </>
                                ) : (
                                  <p className="mt-1 text-xs text-[var(--pd-color-ink-muted)]">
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
                                className="octo-press min-h-9 shrink-0 rounded-full border border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] px-3 py-1 text-xs font-semibold text-[var(--pd-color-ink-muted)] hover:border-[var(--pd-color-danger)]/40 hover:text-[var(--pd-color-danger)]"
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
                    <div className="space-y-2.5">
                      <h4 className="text-xs font-semibold text-[var(--pd-color-ink-muted)]">
                        乐句
                      </h4>
                      {songLineRefs.map((ref) => {
                        const line = pack?.segments
                          .find((seg) => seg.id === ref.segmentId)
                          ?.lines.find((item) => item.id === ref.lineId);

                        return (
                          <div
                            key={`${ref.songId}:${ref.segmentId}:${ref.lineId}`}
                            className="octo-card p-4"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                {line ? (
                                  <>
                                    <p className="font-jp text-sm font-bold text-[var(--pd-color-ink)]">
                                      {getLineSurfaceText(line)}
                                    </p>
                                    <p className="mt-1 text-xs text-[var(--pd-color-ink)]/85">
                                      {line.naturalZh}
                                    </p>
                                    <p className="mt-0.5 text-[11px] text-[var(--pd-color-ink-muted)]">
                                      直译：{line.literalZh}
                                    </p>
                                  </>
                                ) : (
                                  <p className="text-xs text-[var(--pd-color-ink-muted)]">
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
                                className="octo-press min-h-9 shrink-0 rounded-full border border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] px-3 py-1 text-xs font-semibold text-[var(--pd-color-ink-muted)] hover:border-[var(--pd-color-danger)]/40 hover:text-[var(--pd-color-danger)]"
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

        <div className="space-y-2.5 border-t border-[var(--pd-color-border)] bg-[var(--pd-color-surface)] px-5 py-4">
          {feedback && (
            <div
              role={feedback.kind === 'error' ? 'alert' : 'status'}
              className={`rounded-[var(--pd-radius-sm)] border px-3 py-2 text-xs leading-relaxed ${
                feedback.kind === 'error'
                  ? 'border-[var(--pd-color-danger)]/35 bg-[var(--pd-color-danger)]/8 text-[var(--pd-color-danger)]'
                  : 'border-[var(--pd-color-success)]/35 bg-[var(--pd-color-success)]/10 text-[var(--pd-color-success)]'
              }`}
            >
              {feedback.message}
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(event) => void handleFileChange(event)}
            className="sr-only"
            aria-label="选择备份 JSON 文件"
            data-testid="drawer-backup-file-input"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={exportBackup}
              className="octo-press octo-dark-surface inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--pd-color-navy)] px-4 py-2 text-xs font-semibold text-[var(--pd-color-accent-ink)]"
            >
              <IconDownload className="h-3.5 w-3.5 text-[var(--pd-color-coral)]" />
              <span>导出全部数据</span>
            </button>
            <button
              type="button"
              disabled={importing}
              onClick={triggerImport}
              className="octo-press inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] px-4 py-2 text-xs font-semibold text-[var(--pd-color-ink)] disabled:opacity-45"
            >
              <IconUpload className="h-3.5 w-3.5" />
              <span>{importing ? '导入中…' : '导入数据备份'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
