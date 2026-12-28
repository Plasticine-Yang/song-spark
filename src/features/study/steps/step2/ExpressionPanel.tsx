import { useEffect, useState, useSyncExternalStore } from 'react';
import { IconBookmark, IconLoader, IconStop, IconVolume } from '../../../../components/Icons';
import { getTtsPlayer, makeTtsKey } from '../../../../audio/ttsPlayer';
import type { TransferableExpressionV1 } from '../../../../domain/types';
import { useAppStore } from '../../../../store/useAppStore';
import { MoraRomaji } from '../../components/MoraRomaji';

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
  const isTtsError = ttsSnapshot.activeKey === activeTtsKey && ttsSnapshot.status === 'error';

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
    <section data-testid="expressions-panel" className="octo-card p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-bold text-[var(--pd-color-ink)]">可迁移表达</h3>
          <p className="mt-0.5 text-xs text-[var(--pd-color-ink-muted)]">
            本乐段共精选 {expressions.length} 条脱离歌词也高频实用的日常表达
          </p>
        </div>
      </div>

      <div role="tablist" aria-label="可迁移表达" className="mt-4 flex flex-wrap gap-2">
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
              className={`octo-press font-jp inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold sm:text-sm ${
                selected
                  ? 'octo-dark-surface bg-[var(--pd-color-navy)] text-[var(--pd-color-accent-ink)] shadow-[var(--octo-shadow-pill)]'
                  : 'bg-[var(--pd-color-surface-recessed)] text-[var(--pd-color-ink)] hover:bg-[var(--pd-color-border)]'
              }`}
            >
              <span>{expr.jp}</span>
              {exprSaved && (
                <IconBookmark
                  filled
                  className={`h-3.5 w-3.5 ${
                    selected ? 'text-[var(--pd-color-coral)]' : 'text-[var(--pd-color-accent)]'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        aria-label={activeExpr.jp}
        className="mt-5 border-t border-[var(--pd-color-border)] pt-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span className="font-jp text-xl font-bold text-[var(--pd-color-ink)]">
                {activeExpr.jp}
              </span>
              <span className="font-jp text-sm font-medium text-[var(--pd-color-ink-muted)]">
                {activeExpr.reading}
              </span>
              <MoraRomaji
                romaji={activeExpr.romaji}
                reading={activeExpr.reading}
                className="text-xs font-medium text-[var(--pd-color-ink-muted)]"
              />
            </div>
            <p className="mt-1.5 text-sm font-semibold text-[var(--pd-color-ink)]">
              {activeExpr.meaningZh}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void ttsPlayer.toggle(songId, activeExpr)}
              aria-pressed={isTtsActive}
              className={`octo-press inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold sm:text-sm ${
                isTtsActive
                  ? 'border-[var(--pd-color-success)] bg-[var(--pd-color-success)] text-[var(--pd-color-accent-ink)]'
                  : 'border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] text-[var(--pd-color-ink)] hover:border-[var(--pd-color-accent)]/40'
              }`}
            >
              {isTtsActive ? (
                ttsSnapshot.status === 'loading' ? (
                  <>
                    <IconLoader className="h-3.5 w-3.5" />
                    <span>正在加载…</span>
                  </>
                ) : (
                  <>
                    <IconStop className="h-3.5 w-3.5" />
                    <span>停止参考音</span>
                  </>
                )
              ) : (
                <>
                  <IconVolume className="h-4 w-4" />
                  <span>听口语参考音</span>
                </>
              )}
            </button>
            <button
              type="button"
              aria-pressed={isSaved}
              onClick={handleToggleSave}
              className={`octo-press inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold sm:text-sm ${
                isSaved
                  ? 'border-[var(--pd-color-accent)] bg-[var(--pd-color-accent)] text-[var(--pd-color-accent-ink)]'
                  : 'border-[var(--pd-color-border)] bg-[var(--pd-color-surface-raised)] text-[var(--pd-color-ink-muted)] hover:border-[var(--pd-color-accent)]/40 hover:text-[var(--pd-color-ink)]'
              }`}
            >
              <IconBookmark filled={isSaved} className="h-3.5 w-3.5" />
              <span>{isSaved ? '已收藏' : '收藏表达'}</span>
            </button>
          </div>
        </div>

        {isTtsError && ttsSnapshot.errorMessage && (
          <p role="status" className="mt-2.5 text-xs font-medium text-[var(--pd-color-danger)]">
            {ttsSnapshot.errorMessage}
          </p>
        )}

        <p className="mt-3.5 text-xs leading-relaxed text-[var(--pd-color-ink-muted)] sm:text-sm">
          <span className="font-semibold text-[var(--pd-color-ink)]">使用场景：</span>
          {activeExpr.usageNote}
        </p>

        <div className="mt-4 rounded-[var(--pd-radius-md)] bg-[var(--pd-color-bg)] p-4">
          <span className="text-[11px] font-semibold text-[var(--pd-color-ink-muted)]">日常例句</span>
          <p className="font-jp mt-1 text-base font-semibold text-[var(--pd-color-ink)]">
            {activeExpr.dailyExampleJp}
          </p>
          <p className="font-jp mt-0.5 text-xs text-[var(--pd-color-ink-muted)]">
            {activeExpr.dailyExampleReading}
          </p>
          <p className="mt-1 text-xs text-[var(--pd-color-ink)]/85 sm:text-sm">
            {activeExpr.dailyExampleZh}
          </p>
        </div>
      </div>
    </section>
  );
}
