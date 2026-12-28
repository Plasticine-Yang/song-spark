import { getAudioEngine } from '../../../../audio/engineInstance';
import { formatTimeSec } from '../../../../audio/loopMath';
import { useActiveLineId } from '../../../../audio/useActiveLineId';
import {
  getReadingAidVisibility,
  getTranslationDisplay,
  READING_AID_LABELS,
} from '../../../../domain/segments';
import type {
  LyricLineV1,
  ReadingAidLevel,
  SegmentV1,
  TranslationMode,
} from '../../../../domain/types';
import { TokenLine } from '../../components/TokenLine';

export interface TeleprompterPanelProps {
  segment: SegmentV1;
  readingAid: ReadingAidLevel;
  translationMode: TranslationMode;
  selectedLineId: string | null;
  peekedLineIds: readonly string[];
  onSelectLine: (line: LyricLineV1) => void;
  onTogglePeekLine: (lineId: string) => void;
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
    if (status === 'ready' || status === 'degraded' || status === 'loading') {
      void engine.play(line.startSec);
    }
  };

  return (
    <div
      data-testid="step4-teleprompter"
      data-surface="dark"
      className="octo-teleprompter octo-dark-surface overflow-hidden p-4 sm:p-6"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pd-color-accent-ink)]/12 pb-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="font-display text-sm font-bold tracking-tight text-[var(--pd-color-accent-ink)]">
            高对比度跟唱提词器
          </h3>
          <span className="rounded-full bg-[var(--pd-color-accent-ink)]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--pd-color-coral)]">
            {READING_AID_LABELS[readingAid]}
          </span>
        </div>
        <p className="text-xs text-[var(--pd-color-accent-ink)]/70">
          {canPeek ? '点击乐句跳播 · 可点按「偷看」临时浮现注音' : '点击任意乐句即可跳播跟唱'}
        </p>
      </div>

      <ol className="divide-y divide-[var(--pd-color-accent-ink)]/10">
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
              className={`rounded-[var(--pd-radius-md)] transition-colors duration-[var(--pd-motion-fast)] ${
                isActive ? 'bg-[var(--pd-color-accent-ink)]/8' : 'hover:bg-[var(--pd-color-accent-ink)]/4'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3 px-3 py-4 sm:px-4">
                <button
                  type="button"
                  onClick={() => handleLineClick(line)}
                  className="min-w-0 flex-1 rounded-[var(--pd-radius-sm)] text-left"
                >
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px]">
                    <span
                      className={`octo-nums inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-bold ${
                        isActive
                          ? 'bg-[var(--pd-color-coral)] text-[var(--pd-color-navy)]'
                          : 'bg-[var(--pd-color-accent-ink)]/12 text-[var(--pd-color-accent-ink)]/80'
                      }`}
                    >
                      {index + 1}
                    </span>
                    <span className="octo-nums text-[var(--pd-color-accent-ink)]/65">
                      {formatTimeSec(line.startSec)} – {formatTimeSec(line.endSec)}
                    </span>
                    {isActive && (
                      <span className="font-semibold text-[var(--pd-color-coral)]">
                        {syncedLineId === line.id ? '正在跟唱' : '当前乐句'}
                      </span>
                    )}
                  </div>

                  <TokenLine
                    tokens={line.tokens}
                    showFurigana={visibility.showFurigana}
                    showRomaji={visibility.showRomaji}
                    surface="dark"
                    emphasis={isActive ? 'active' : 'normal'}
                  />

                  {translation.text && (
                    <p
                      className={`mt-2.5 text-sm leading-relaxed ${
                        isActive
                          ? 'text-[var(--pd-color-accent-ink)]/90'
                          : 'text-[var(--pd-color-accent-ink)]/65'
                      }`}
                    >
                      {translation.label && (
                        <span
                          className={`mr-2 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            translation.revealedByPeek
                              ? 'bg-[var(--pd-color-coral)]/20 text-[var(--pd-color-coral)]'
                              : 'bg-[var(--pd-color-accent-ink)]/12 text-[var(--pd-color-accent-ink)]/80'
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
                    className={`octo-press min-h-10 shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                      isPeeked
                        ? 'border-[var(--pd-color-coral)] bg-[var(--pd-color-coral)] text-[var(--pd-color-navy)]'
                        : 'border-[var(--pd-color-accent-ink)]/20 bg-[var(--pd-color-accent-ink)]/8 text-[var(--pd-color-accent-ink)] hover:border-[var(--pd-color-coral)]/70'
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
