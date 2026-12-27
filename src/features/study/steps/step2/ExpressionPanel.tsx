import { useEffect, useState, useSyncExternalStore } from 'react';
import { getTtsPlayer, makeTtsKey } from '../../../../audio/ttsPlayer';
import type { TransferableExpressionV1 } from '../../../../domain/types';
import { useAppStore } from '../../../../store/useAppStore';

export interface ExpressionPanelProps {
  songId: string;
  segmentId: string;
  expressions: TransferableExpressionV1[];
}

export function ExpressionPanel({ songId, segmentId, expressions }: ExpressionPanelProps) {
  const savedExpressions = useAppStore((s) => s.collections.expressions);
  const toggleSavedExpression = useAppStore((s) => s.toggleSavedExpression);

  const [selectedExprId, setSelectedExprId] = useState<string | null>(expressions[0]?.id ?? null);

  const ttsPlayer = getTtsPlayer();
  const ttsSnapshot = useSyncExternalStore(
    ttsPlayer.subscribe,
    () => ttsPlayer.getSnapshot(),
    () => ttsPlayer.getSnapshot(),
  );

  // Stop active TTS playback when unmounting Step 2 or switching songs
  useEffect(() => {
    return () => {
      ttsPlayer.stop();
    };
  }, [ttsPlayer, songId]);

  const activeExpr =
    expressions.find((expr) => expr.id === selectedExprId) ?? expressions[0] ?? null;

  useEffect(() => {
    if (activeExpr && activeExpr.id !== selectedExprId) {
      setSelectedExprId(activeExpr.id);
    }
  }, [activeExpr, selectedExprId]);

  if (!activeExpr) {
    return null;
  }

  const activeTtsKey = makeTtsKey(songId, activeExpr.id);
  const isTtsActive =
    ttsSnapshot.activeKey === activeTtsKey &&
    (ttsSnapshot.status === 'playing' || ttsSnapshot.status === 'loading');
  const isTtsError =
    ttsSnapshot.activeKey === activeTtsKey && ttsSnapshot.status === 'error';

  const isSaved = savedExpressions.some(
    (item) =>
      item.songId === songId && item.segmentId === segmentId && item.exprId === activeExpr.id,
  );

  const handleToggleSave = () => {
    toggleSavedExpression({
      songId,
      segmentId,
      exprId: activeExpr.id,
    });
  };

  return (
    <section
      data-testid="expressions-panel"
      className="mt-6 rounded-2xl border border-stone-200 bg-stone-50/50 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-stone-900">可迁移表达</h3>
          <p className="mt-0.5 text-xs text-stone-500">
            本乐段共精选 {expressions.length} 条脱离歌词也高频实用的日常表达
          </p>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="可迁移表达"
        className="mt-4 flex flex-wrap gap-2"
      >
        {expressions.map((expr) => {
          const selected = expr.id === activeExpr.id;
          const exprSaved = savedExpressions.some(
            (item) =>
              item.songId === songId && item.segmentId === segmentId && item.exprId === expr.id,
          );
          return (
            <button
              key={expr.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setSelectedExprId(expr.id)}
              className={`font-jp min-h-10 rounded-full border px-3.5 py-1.5 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 sm:text-sm ${
                selected
                  ? 'border-stone-900 bg-stone-900 text-white shadow-xs'
                  : 'border-stone-200 bg-white text-stone-700 hover:border-amber-300 hover:text-stone-900'
              }`}
            >
              {expr.jp}
              {exprSaved && (
                <span aria-hidden="true" className="ml-1 text-amber-400">
                  ★
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        aria-label={activeExpr.jp}
        className="mt-4 rounded-xl border border-stone-200/90 bg-white p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span className="font-jp text-xl font-bold text-stone-900">{activeExpr.jp}</span>
              <span className="font-jp text-sm text-stone-600">{activeExpr.reading}</span>
              <span className="text-xs text-stone-400">{activeExpr.romaji}</span>
            </div>
            <p className="mt-1.5 text-sm font-semibold text-stone-800">{activeExpr.meaningZh}</p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void ttsPlayer.toggle(songId, activeExpr)}
              aria-pressed={isTtsActive}
              className={`min-h-10 rounded-xl border px-3.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 sm:text-sm ${
                isTtsActive
                  ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                  : 'border-stone-200 bg-stone-50 text-stone-800 hover:border-amber-300 hover:bg-amber-50'
              }`}
            >
              {isTtsActive
                ? ttsSnapshot.status === 'loading'
                  ? '⏳ 正在加载…'
                  : '■ 停止参考音'
                : '🔊 听口语参考音'}
            </button>
            <button
              type="button"
              aria-pressed={isSaved}
              onClick={handleToggleSave}
              className={`min-h-10 rounded-xl border px-3.5 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 sm:text-sm ${
                isSaved
                  ? 'border-amber-400 bg-amber-100 text-amber-900'
                  : 'border-stone-200 bg-white text-stone-600 hover:border-amber-300 hover:text-amber-800'
              }`}
            >
              {isSaved ? '★ 已收藏' : '☆ 收藏表达'}
            </button>
          </div>
        </div>

        {isTtsError && ttsSnapshot.errorMessage && (
          <p role="status" className="mt-2.5 text-xs text-amber-800">
            {ttsSnapshot.errorMessage}
          </p>
        )}

        <p className="mt-3 text-xs leading-relaxed text-stone-600 sm:text-sm">
          <span className="font-medium text-stone-700">使用场景：</span>
          {activeExpr.usageNote}
        </p>

        <div className="mt-3.5 rounded-lg border border-stone-100 bg-stone-50/80 p-3.5">
          <span className="text-[11px] font-semibold text-stone-500">日常例句</span>
          <p className="font-jp mt-1 text-base font-medium text-stone-900">
            {activeExpr.dailyExampleJp}
          </p>
          <p className="font-jp mt-0.5 text-xs text-stone-500">{activeExpr.dailyExampleReading}</p>
          <p className="mt-1 text-xs text-stone-700 sm:text-sm">{activeExpr.dailyExampleZh}</p>
        </div>
      </div>
    </section>
  );
}
