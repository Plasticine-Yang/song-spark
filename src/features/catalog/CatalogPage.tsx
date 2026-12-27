import { useEffect } from 'react';
import {
  countCompletedUniqueSegments,
  getBadgeRank,
  getUniqueSegmentProgressKeys,
} from '../../domain/graduation';
import type { SegmentProgressV1 } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';

function getHighestUnlockedBadge(
  segments: Record<string, SegmentProgressV1> | undefined,
): string | undefined {
  if (!segments) {
    return undefined;
  }
  let bestLabel: string | undefined;
  let bestRank = -1;
  for (const seg of Object.values(segments)) {
    if (!seg.completedAt || !seg.highestBadge) {
      continue;
    }
    const rank = getBadgeRank(seg.highestBadge);
    if (!bestLabel || rank > bestRank) {
      bestLabel = seg.highestBadge;
      bestRank = rank;
    }
  }
  return bestLabel;
}

export function CatalogPage() {
  const songIndex = useAppStore((s) => s.songIndex);
  const loadedPacks = useAppStore((s) => s.loadedPacks);
  const loadingCatalog = useAppStore((s) => s.loadingCatalog);
  const loadError = useAppStore((s) => s.loadError);
  const progress = useAppStore((s) => s.progress);
  const savedExprCount = useAppStore((s) => s.collections.expressions.length);
  const savedLineCount = useAppStore((s) => s.collections.lines.length);

  const loadCatalog = useAppStore((s) => s.loadCatalog);
  const openSong = useAppStore((s) => s.openSong);
  const setCollectionDrawerOpen = useAppStore((s) => s.setCollectionDrawerOpen);

  useEffect(() => {
    if (!songIndex && !loadingCatalog && !loadError) {
      void loadCatalog();
    }
  }, [songIndex, loadingCatalog, loadError, loadCatalog]);

  const totalSaved = savedExprCount + savedLineCount;

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500 text-sm font-bold text-white">
                ♪
              </span>
              <span className="text-xl font-bold tracking-tight text-stone-900">Song Spark</span>
            </div>
            <p className="mt-1 text-sm text-stone-500">
              精选曲库 · 通过学唱喜欢的歌曲习得目标语言
            </p>
          </div>

          <button
            type="button"
            onClick={() => setCollectionDrawerOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-stone-800 shadow-xs transition hover:border-amber-300 hover:bg-amber-50"
          >
            <span>☆ 我的收藏</span>
            {totalSaved > 0 && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                {totalSaved}
              </span>
            )}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6 flex items-baseline justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-stone-900">精选曲库</h1>
            <p className="mt-1 text-sm text-stone-500">
              选择一首歌曲学习包，从记忆点最强的副歌乐段开始你的 5–10 分钟微课闭环。
            </p>
          </div>
          {songIndex && (
            <span className="shrink-0 text-xs text-stone-500">共 {songIndex.songs.length} 首</span>
          )}
        </div>

        {loadingCatalog && !songIndex && (
          <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
            正在加载曲库索引并校验学习包契约…
          </div>
        )}

        {loadError && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-900"
          >
            <h2 className="text-base font-semibold">无法加载精选曲库</h2>
            <p className="mt-1 text-sm">{loadError.message}</p>
            {loadError.issues.length > 0 && (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-red-800">
                {loadError.issues.map((issue, idx) => (
                  <li key={`${issue.path}-${idx}`}>
                    <code>{issue.path || '<root>'}</code>: {issue.message}
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              onClick={() => void loadCatalog()}
              className="mt-4 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-800"
            >
              重新加载
            </button>
          </div>
        )}

        {songIndex && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {songIndex.songs.map((song) => {
              const pack = loadedPacks[song.id];
              const songProgress = progress[song.id];
              const highestBadge = getHighestUnlockedBadge(songProgress?.segments);

              let completed = 0;
              let total = song.segmentCount;
              let progressLabel = `0/${total} 段已通关`;
              let pct = 0;

              if (pack) {
                total = getUniqueSegmentProgressKeys(pack).length;
                completed = countCompletedUniqueSegments(pack, songProgress).completed;
                progressLabel = `${completed}/${total} 段已通关`;
                pct = total > 0 ? Math.round((completed / total) * 100) : 0;
              } else {
                completed = Object.values(songProgress?.segments ?? {}).filter((seg) =>
                  Boolean(seg.completedAt),
                ).length;
                if (completed > 0) {
                  progressLabel = `已完成 ${completed} 段`;
                  pct = Math.min(100, Math.round((completed / Math.max(total, completed)) * 100));
                }
              }

              return (
                <article
                  key={song.id}
                  className="group flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                        {song.levelHint}
                      </span>
                      <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs text-stone-600">
                        约 {song.estimatedMinutes} 分钟
                      </span>
                    </div>

                    <h2 className="font-jp mt-3 text-lg font-bold text-stone-900">{song.title}</h2>
                    <p className="mt-1 text-sm text-stone-500">{song.artist}</p>

                    <div className="mt-5">
                      <div className="mb-1.5 flex items-center justify-between text-xs text-stone-600">
                        <span>{progressLabel}</span>
                        <span>{pack || completed === 0 ? `${pct}%` : ''}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-stone-100">
                        <div
                          className="h-full rounded-full bg-amber-500 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {highestBadge && (
                        <div className="mt-2.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 ring-1 ring-emerald-200">
                            <span aria-hidden="true">★</span>
                            <span>{highestBadge}</span>
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openSong(song.id)}
                    className="mt-5 w-full rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-medium text-white transition group-hover:bg-amber-600"
                  >
                    开始学习 · {song.title}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
