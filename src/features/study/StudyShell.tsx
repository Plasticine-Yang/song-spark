import { useEffect } from 'react';
import { IconArrowLeft, IconLoader } from '../../components/Icons';
import { useAppStore } from '../../store/useAppStore';
import { TakeawayCardModal } from '../collection/TakeawayCardModal';
import { GlobalPlayerBar } from '../player/GlobalPlayerBar';
import { StudyWorkbench } from './StudyWorkbench';

export interface StudyShellProps {
  songId: string;
}

export function StudyShell({ songId }: StudyShellProps) {
  const pack = useAppStore((s) => s.loadedPacks[songId]);
  const loadingSongId = useAppStore((s) => s.loadingSongId);
  const loadError = useAppStore((s) => s.loadError);
  const loadSongPack = useAppStore((s) => s.loadSongPack);
  const goToCatalog = useAppStore((s) => s.goToCatalog);

  useEffect(() => {
    void loadSongPack(songId);
  }, [songId, loadSongPack]);

  if (loadError) {
    return (
      <div className="octo-stage flex items-center justify-center p-4">
        <div
          role="alert"
          className="octo-card w-full max-w-xl border-[var(--pd-color-danger)]/35 p-6 text-[var(--pd-color-ink)]"
        >
          <h1 className="font-display text-lg font-bold text-[var(--pd-color-danger)]">
            无法打开歌曲学习包
          </h1>
          <p className="mt-2 text-sm text-[var(--pd-color-ink-muted)]">{loadError.message}</p>
          {loadError.issues.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-[var(--pd-color-danger)]">
              {loadError.issues.map((issue, idx) => (
                <li key={`${issue.path}-${idx}`}>
                  <code className="octo-nums">{issue.path || '<root>'}</code>: {issue.message}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={goToCatalog}
              className="octo-press inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] px-4 py-2 text-sm font-semibold text-[var(--pd-color-ink)]"
            >
              <IconArrowLeft className="h-4 w-4" />
              <span>返回曲库</span>
            </button>
            <button
              type="button"
              onClick={() => void loadSongPack(songId)}
              className="octo-press inline-flex min-h-11 items-center rounded-full bg-[var(--pd-color-danger)] px-5 py-2 text-sm font-semibold text-[var(--pd-color-accent-ink)]"
            >
              重试加载
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!pack || loadingSongId === songId) {
    return (
      <div className="octo-stage flex items-center justify-center p-4">
        <div className="octo-card flex flex-col items-center gap-4 px-8 py-10 text-center">
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--pd-color-ink-muted)]">
            <IconLoader className="h-4 w-4 text-[var(--pd-color-accent)]" />
            <span>正在加载并校验歌曲学习包…</span>
          </div>
          <button
            type="button"
            onClick={goToCatalog}
            className="octo-press inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] px-4 text-xs font-semibold text-[var(--pd-color-ink)]"
          >
            <IconArrowLeft className="h-3.5 w-3.5" />
            <span>返回曲库</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="octo-stage octo-stage-locked">
      <div className="octo-canvas mx-auto flex h-full min-h-0 max-w-7xl flex-col overflow-hidden">
        <StudyWorkbench pack={pack} player={<GlobalPlayerBar pack={pack} />} />
      </div>
      <TakeawayCardModal pack={pack} />
    </div>
  );
}
