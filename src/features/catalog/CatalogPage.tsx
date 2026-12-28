import { useEffect } from 'react';
import {
  IconArrowRight,
  IconAward,
  IconBookmark,
  IconClock,
  IconLoader,
  OctopotBrandMark,
  OctopotSoundDisc,
} from '../../components/Icons';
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

const LOOP_PILLARS = [
  { num: '1', label: '听感入场' },
  { num: '2', label: '精学拆解' },
  { num: '3', label: '轻提取自测' },
  { num: '4', label: '跟唱验收' },
];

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
    <div className="octo-stage">
      <div className="octo-canvas mx-auto flex max-w-6xl flex-col overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--pd-color-border)] px-5 py-5 sm:px-8">
          <div className="flex items-center gap-3">
            <OctopotBrandMark className="h-10 w-10 shrink-0" />
            <div>
              <span className="font-display block text-lg font-extrabold tracking-[-0.03em] text-[var(--pd-color-ink)]">
                Song Spark
              </span>
              <span className="block text-xs text-[var(--pd-color-ink-muted)]">
                通过学唱喜欢的歌曲习得语言
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCollectionDrawerOpen(true)}
            className="octo-press octo-dark-surface inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--pd-color-navy)] px-4 py-2 text-sm font-semibold text-[var(--pd-color-accent-ink)] shadow-[var(--octo-shadow-pill)] hover:bg-[var(--pd-color-navy-soft)]"
          >
            <IconBookmark className="h-4 w-4 text-[var(--pd-color-coral)]" />
            <span>我的收藏</span>
            {totalSaved > 0 && (
              <span className="octo-nums inline-flex min-w-6 items-center justify-center rounded-full bg-[var(--pd-color-accent)] px-1.5 py-0.5 text-xs font-bold text-[var(--pd-color-accent-ink)]">
                {totalSaved}
              </span>
            )}
          </button>
        </header>

        <main className="flex-1 px-5 py-7 sm:px-8 sm:py-9">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <h1 className="font-display text-[28px] leading-[1.08] font-extrabold tracking-[-0.035em] text-[var(--pd-color-ink)] sm:text-[34px]">
                精选曲库
                <span aria-hidden="true" className="text-[var(--pd-color-accent)]">
                  .
                </span>
              </h1>
              <p className="mt-2 text-sm text-[var(--pd-color-ink-muted)]">
                从记忆点最强的副歌乐段切入，5–10 分钟跑完四步微课闭环。
              </p>
            </div>
            {songIndex && (
              <span className="octo-nums shrink-0 rounded-full bg-[var(--pd-color-surface-recessed)] px-3 py-1.5 text-xs font-semibold text-[var(--pd-color-ink)]">
                共 {songIndex.songs.length} 首
              </span>
            )}
          </div>

          <section
            aria-label="四步微课学习闭环"
            className="octo-navy-banner octo-dark-surface relative mt-6 overflow-hidden px-6 py-6 sm:px-8 sm:py-7"
          >
            <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-lg">
                <h2 className="font-display text-xl leading-[1.15] font-bold tracking-[-0.025em] text-[var(--pd-color-accent-ink)] sm:text-2xl">
                  听熟一段旋律，<span className="text-[var(--pd-color-coral)]">顺便学会怎么说</span>
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--pd-color-accent-ink)]/80">
                  双轨变速不变调、逐拍分音罗马音与零分数跟唱提词器，全部在浏览器本地完成。
                </p>
                <ol className="mt-4 flex flex-wrap gap-2">
                  {LOOP_PILLARS.map((step) => (
                    <li
                      key={step.num}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--pd-color-accent-ink)]/10 px-3 py-1 text-xs font-semibold text-[var(--pd-color-accent-ink)]"
                    >
                      <span className="octo-nums text-[var(--pd-color-coral)]">{step.num}</span>
                      <span>{step.label}</span>
                    </li>
                  ))}
                </ol>
              </div>
              <OctopotSoundDisc className="hidden h-32 w-32 shrink-0 sm:block" />
            </div>
          </section>

          <div className="mt-7">
            {loadingCatalog && !songIndex && (
              <div className="octo-card flex items-center justify-center gap-2.5 p-10 text-sm text-[var(--pd-color-ink-muted)]">
                <IconLoader className="h-4 w-4 text-[var(--pd-color-accent)]" />
                <span>正在加载曲库索引并校验学习包契约…</span>
              </div>
            )}

            {loadError && (
              <div
                role="alert"
                className="rounded-[var(--pd-radius-lg)] border border-[var(--pd-color-danger)]/35 bg-[var(--pd-color-surface)] p-6 text-[var(--pd-color-ink)] shadow-[var(--octo-shadow-card)]"
              >
                <h2 className="font-display text-base font-bold text-[var(--pd-color-danger)]">
                  无法加载精选曲库
                </h2>
                <p className="mt-1.5 text-sm text-[var(--pd-color-ink-muted)]">
                  {loadError.message}
                </p>
                {loadError.issues.length > 0 && (
                  <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-[var(--pd-color-danger)]">
                    {loadError.issues.map((issue, idx) => (
                      <li key={`${issue.path}-${idx}`}>
                        <code className="octo-nums">{issue.path || '<root>'}</code>: {issue.message}
                      </li>
                    ))}
                  </ul>
                )}
                <button
                  type="button"
                  onClick={() => void loadCatalog()}
                  className="octo-press mt-4 inline-flex min-h-11 items-center rounded-full bg-[var(--pd-color-danger)] px-5 py-2 text-xs font-semibold text-[var(--pd-color-accent-ink)]"
                >
                  重新加载
                </button>
              </div>
            )}

            {songIndex && (
              <div
                className={
                  songIndex.songs.length === 1
                    ? 'grid grid-cols-1 gap-4 sm:max-w-lg'
                    : songIndex.songs.length === 2
                      ? 'grid grid-cols-1 gap-4 sm:grid-cols-2'
                      : 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3'
                }
              >
                {songIndex.songs.map((song) => {
                  const pack = loadedPacks[song.id];
                  const songProgress = progress[song.id];
                  const highestBadge = getHighestUnlockedBadge(songProgress?.segments);

                  let completed = 0;
                  let total = song.segmentCount;
                  let progressLabel = `共 ${total} 乐段`;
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
                      className="octo-card octo-lift flex flex-col justify-between p-5"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="rounded-full bg-[var(--pd-color-coral-soft)] px-2.5 py-1 font-semibold text-[var(--pd-color-accent)]">
                            {song.levelHint}
                          </span>
                          <span className="octo-nums inline-flex items-center gap-1 text-[var(--pd-color-ink-muted)]">
                            <IconClock className="h-3.5 w-3.5" />
                            <span>约 {song.estimatedMinutes} 分钟</span>
                          </span>
                        </div>

                        <h2 className="font-jp mt-4 text-xl font-bold tracking-[-0.02em] text-[var(--pd-color-ink)]">
                          {song.title}
                        </h2>
                        <p className="mt-1 text-sm text-[var(--pd-color-ink-muted)]">
                          {song.artist}
                        </p>

                        <div className="mt-5">
                          <div className="mb-2 flex items-center justify-between text-xs text-[var(--pd-color-ink-muted)]">
                            <span>{progressLabel}</span>
                            {pack && (
                              <span className="octo-nums font-semibold text-[var(--pd-color-ink)]">
                                {pct}%
                              </span>
                            )}
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--pd-color-surface-recessed)]">
                            <div
                              className="octo-progress-fill h-full w-full rounded-full bg-[var(--pd-color-accent)]"
                              style={{ transform: `scaleX(${Math.max(0, Math.min(1, pct / 100))})` }}
                            />
                          </div>
                          {highestBadge && (
                            <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--pd-color-success)]">
                              <IconAward className="h-4 w-4 shrink-0" />
                              <span>{highestBadge}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => openSong(song.id)}
                        className="octo-press octo-dark-surface mt-6 flex min-h-11 w-full items-center justify-between gap-2 rounded-full bg-[var(--pd-color-navy)] py-1.5 pr-1.5 pl-4 text-sm font-semibold text-[var(--pd-color-accent-ink)] hover:bg-[var(--pd-color-navy-soft)]"
                      >
                        <span className="truncate">开始学习 · {song.title}</span>
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--pd-color-accent)] text-[var(--pd-color-accent-ink)]">
                          <IconArrowRight className="h-4 w-4" />
                        </span>
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
