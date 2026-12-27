import { useEffect } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { GlobalPlayerBar } from '../player/GlobalPlayerBar';
import { TakeawayCardModal } from '../collection/TakeawayCardModal';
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
      <div className="flex min-h-screen flex-col items-center justify-center bg-stone-50 px-4 py-12">
        <div
          role="alert"
          className="w-full max-w-xl rounded-2xl border border-red-200 bg-red-50 p-6 text-red-900 shadow-sm"
        >
          <h1 className="text-lg font-semibold">无法打开歌曲学习包</h1>
          <p className="mt-2 text-sm">{loadError.message}</p>
          {loadError.issues.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-red-800">
              {loadError.issues.map((issue, idx) => (
                <li key={`${issue.path}-${idx}`}>
                  <code>{issue.path || '<root>'}</code>: {issue.message}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={goToCatalog}
              className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-800 hover:bg-stone-50"
            >
              ← 返回曲库
            </button>
            <button
              type="button"
              onClick={() => void loadSongPack(songId)}
              className="rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800"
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
      <div className="flex min-h-screen flex-col items-center justify-center bg-stone-50 px-4">
        <p className="text-sm text-stone-600">正在加载并校验歌曲学习包…</p>
        <button
          type="button"
          onClick={goToCatalog}
          className="mt-4 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs text-stone-600 hover:bg-stone-100"
        >
          ← 返回曲库
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-stone-50 text-stone-900">
      <StudyWorkbench pack={pack} />
      <GlobalPlayerBar pack={pack} />
      <TakeawayCardModal pack={pack} />
    </div>
  );
}
