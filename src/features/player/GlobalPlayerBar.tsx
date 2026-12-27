import type { SongPackV1 } from '../../domain/types';

export interface GlobalPlayerBarProps {
  pack: SongPackV1;
}

export function GlobalPlayerBar({ pack }: GlobalPlayerBarProps) {
  return (
    <footer
      data-testid="global-player-bar"
      className="sticky bottom-0 z-20 border-t border-stone-200 bg-white/95 px-4 py-3 backdrop-blur"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 text-sm text-stone-600">
        <span className="truncate font-medium text-stone-800">{pack.title}</span>
        <span className="shrink-0 text-xs text-stone-500">
          双轨播放控制条（待工单 02 接入）· 完整原唱 / 纯人声 / 微导唱 / 纯伴奏
        </span>
      </div>
    </footer>
  );
}
