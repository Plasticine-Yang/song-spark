import { getAudioEngine } from '../../../../audio/engineInstance';
import { useActiveLineId } from '../../../../audio/useActiveLineId';
import { getReadingAidVisibility, getTranslationDisplay } from '../../../../domain/segments';
import type { LyricLineV1, ReadingAidLevel, SegmentV1, TranslationMode } from '../../../../domain/types';

export interface TeleprompterPanelProps {
  segment: SegmentV1;
  readingAid: ReadingAidLevel;
  translationMode: TranslationMode;
  selectedLineId: string | null;
  peekedLineIds: readonly string[];
  onSelectLine: (line: LyricLineV1) => void;
  onTogglePeekLine: (lineId: string) => void;
}

function formatTime(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

export function TeleprompterPanel({
  segment,
  readingAid,
  translationMode,
  selectedLineId,
  peekedLineIds,
  onSelectLine,
  onTogglePeekLine,
}: TeleprompterPanelProps) {
  const engine = getAudioEngine();
  const syncedLineId = useActiveLineId(segment.lines, engine);
  const activeLineId = syncedLineId ?? selectedLineId;
  const canPeek = readingAid !== 'starter' || translationMode === 'hidden';

  const handleLineClick = (line: LyricLineV1) => {
    onSelectLine(line);
    engine.seek(line.startSec);
    const status = engine.getSnapshot().status;
    if (status === 'ready' || status === 'degraded') {
      void engine.play(line.startSec);
    }
  };

  return (
    <div
      data-testid="step4-teleprompter"
      className="rounded-2xl border border-slate-800 bg-slate-950 p-4 text-slate-50 shadow-inner sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 pb-3">
        <div className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />
          <h3 className="text-sm font-semibold tracking-wide text-slate-100">
            高对比度跟唱提词器
          </h3>
          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
            {readingAid === 'starter'
              ? '注音档位：起步档'
              : readingAid === 'intermediate'
                ? '注音档位：进阶档'
                : '注音档位：原生档'}
          </span>
        </div>
        <p className="text-xs text-slate-400">
          {canPeek ? '点击乐句跳播 · 可点按「偷看」临时浮现注音' : '点击任意乐句即可跳播跟唱'}
        </p>
      </div>

      <ol className="space-y-3">
        {segment.lines.map((line, index) => {
          const isActive = activeLineId === line.id;
          const isPeeked = peekedLineIds.includes(line.id);
          const visibility = getReadingAidVisibility(readingAid, isPeeked);
          const translation = getTranslationDisplay(line, translationMode, isPeeked);

          return (
            <li
              key={line.id}
              data-testid={`teleprompter-line-${line.id}`}
              data-active={isActive ? 'true' : 'false'}
              className={`rounded-xl border transition ${
                isActive
                  ? 'border-amber-400/80 bg-slate-900 shadow-[0_0_0_1px_rgba(251,191,36,0.28)]'
                  : 'border-slate-800/90 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-900/80'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3 p-4">
                <button
                  type="button"
                  onClick={() => handleLineClick(line)}
                  className="min-w-0 flex-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px]">
                    <span
                      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-semibold ${
                        isActive ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {index + 1}
                    </span>
                    <span className="font-mono text-slate-400">
                      {formatTime(line.startSec)} – {formatTime(line.endSec)}
                    </span>
                    {isActive && (
                      <span className="rounded bg-amber-400/20 px-1.5 py-0.5 font-semibold text-amber-300">
                        {syncedLineId === line.id ? '正在跟唱' : '当前乐句'}
                      </span>
                    )}
                  </div>

                  <div className="font-jp flex flex-wrap items-end gap-x-2 gap-y-2.5">
                    {line.tokens.map((token, tokenIdx) => {
                      const needsRuby = visibility.showFurigana && token.reading !== token.surface;
                      const hasAteji = Boolean(token.atejiNote);

                      return (
                        <span
                          key={`${line.id}-${tokenIdx}-${token.surface}`}
                          className="inline-flex flex-col items-center leading-tight"
                          title={hasAteji ? `当て字：${token.atejiNote}` : undefined}
                        >
                          <span
                            className={`font-semibold tracking-wide ${
                              isActive
                                ? 'text-2xl text-amber-100 sm:text-[1.85rem]'
                                : 'text-xl text-slate-100 sm:text-2xl'
                            }`}
                          >
                            {needsRuby ? (
                              <ruby>
                                {token.surface}
                                <rp>(</rp>
                                <rt className="text-xs font-normal tracking-normal text-amber-300/90">
                                  {token.reading}
                                </rt>
                                <rp>)</rp>
                              </ruby>
                            ) : (
                              token.surface
                            )}
                            {hasAteji && (
                              <span
                                aria-hidden="true"
                                className="ml-0.5 align-top font-sans text-xs font-bold text-amber-400"
                              >
                                *
                              </span>
                            )}
                          </span>
                          {visibility.showRomaji && (
                            <span className="mt-1 font-sans text-[11px] font-normal leading-none tracking-normal text-slate-400">
                              {token.romaji}
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </div>

                  {translation.text && (
                    <p
                      className={`mt-2.5 text-sm leading-relaxed ${
                        isActive ? 'text-slate-200' : 'text-slate-400'
                      }`}
                    >
                      {translation.label && (
                        <span
                          className={`mr-2 rounded px-1.5 py-0.5 text-[11px] font-medium ${
                            translation.revealedByPeek
                              ? 'bg-amber-400/20 text-amber-300'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {translation.label}
                        </span>
                      )}
                      {translation.text}
                    </p>
                  )}
                </button>

                {canPeek && (
                  <button
                    type="button"
                    aria-pressed={isPeeked}
                    onClick={() => onTogglePeekLine(line.id)}
                    className={`min-h-10 shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      isPeeked
                        ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                        : 'border-slate-700 bg-slate-800/80 text-slate-200 hover:border-amber-400/70 hover:text-amber-200'
                    }`}
                  >
                    {isPeeked ? '收起偷看' : '偷看'}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
