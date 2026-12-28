import type { JaTokenV1 } from '../../../domain/types';
import { MoraRomaji } from './MoraRomaji';

export interface TokenLineProps {
  tokens: JaTokenV1[];
  showFurigana: boolean;
  showRomaji: boolean;
  interactive?: boolean;
  selectedTokenIndex?: number | null;
  onSelectToken?: (index: number, token: JaTokenV1) => void;
  size?: 'md' | 'lg';
  surface?: 'light' | 'dark';
  emphasis?: 'normal' | 'active';
  className?: string;
}

export function TokenLine({
  tokens,
  showFurigana,
  showRomaji,
  interactive = false,
  selectedTokenIndex = null,
  onSelectToken,
  size = 'md',
  surface = 'light',
  emphasis = 'normal',
  className = '',
}: TokenLineProps) {
  const isClickable = interactive || Boolean(onSelectToken);
  const isDark = surface === 'dark';

  const surfaceClass = isDark
    ? emphasis === 'active'
      ? 'text-2xl font-semibold text-[var(--pd-color-accent-ink)] sm:text-[1.9rem]'
      : 'text-xl font-semibold text-[var(--pd-color-accent-ink)]/90 sm:text-2xl'
    : size === 'lg'
      ? 'text-2xl font-semibold leading-relaxed text-[var(--pd-color-ink)] sm:text-[1.8rem]'
      : 'text-lg font-semibold leading-relaxed text-[var(--pd-color-ink)] sm:text-xl';

  const rtClass = isDark
    ? 'text-xs font-medium tracking-normal text-[var(--pd-color-coral)]'
    : 'font-medium tracking-normal text-[var(--pd-color-ink-muted)]';

  const romajiClass = isDark
    ? 'mt-1.5 text-xs font-medium leading-none text-[var(--pd-color-accent-ink)]/80'
    : 'mt-1 text-xs font-medium leading-none text-[var(--pd-color-ink-muted)]';

  const highlightedRomajiClass = isDark
    ? romajiClass
    : 'mt-1 text-xs font-medium leading-none text-[var(--pd-color-ink)]/78';

  const atejiStarClass = isDark
    ? 'ml-0.5 self-start text-xs font-bold text-[var(--pd-color-coral)]'
    : 'ml-0.5 self-start text-[11px] font-bold text-[var(--pd-color-accent)]';

  // Keep inter-word spacing visibly larger than intra-word mora dot margin (0.14em).
  const gapClass = isDark ? 'gap-x-3 gap-y-3' : 'gap-x-2.5 gap-y-2.5';

  return (
    <div className={`font-jp flex flex-wrap items-end ${gapClass} ${className}`}>
      {tokens.map((token, index) => {
        const isSelected = selectedTokenIndex === index;
        const needsRuby = showFurigana && token.reading !== token.surface;
        const hasAteji = Boolean(token.atejiNote);
        const isHighlighted = Boolean(token.highlight);

        const content = (
          <span className="inline-flex flex-col items-center leading-tight">
            <span className={`${surfaceClass} tracking-wide`}>
              {needsRuby ? (
                <ruby>
                  {token.surface}
                  <rp>(</rp>
                  <rt className={rtClass}>{token.reading}</rt>
                  <rp>)</rp>
                </ruby>
              ) : (
                token.surface
              )}
            </span>
            {showRomaji && (
              <MoraRomaji
                romaji={token.romaji}
                reading={token.reading}
                surface={surface}
                className={isHighlighted || hasAteji ? highlightedRomajiClass : romajiClass}
              />
            )}
          </span>
        );

        const markerClasses = isDark
          ? ''
          : hasAteji
            ? 'underline decoration-[var(--pd-color-accent)]/75 decoration-dotted underline-offset-4'
            : isHighlighted
              ? 'bg-[var(--pd-color-coral-soft)]/70 px-2 py-1'
              : '';

        if (isClickable && onSelectToken) {
          return (
            <button
              key={`${index}-${token.surface}`}
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onSelectToken(index, token);
              }}
              aria-pressed={isSelected}
              title={hasAteji ? `当て字：${token.atejiNote}` : `${token.glossZh}（点击查看词元详情）`}
              className={`octo-press relative inline-flex min-h-10 items-end rounded-[var(--pd-radius-sm)] border px-2 py-1 text-left ${
                isSelected
                  ? 'border-[var(--pd-color-accent)] bg-[var(--pd-color-coral-soft)]'
                  : hasAteji
                    ? 'border-[var(--pd-color-accent)]/35 bg-[var(--pd-color-coral-soft)]/60 hover:border-[var(--pd-color-accent)]/70'
                    : isHighlighted
                      ? 'border-[var(--pd-color-border)] bg-[var(--pd-color-bg)] hover:border-[var(--pd-color-accent)]/40'
                      : 'border-transparent hover:border-[var(--pd-color-border)] hover:bg-[var(--pd-color-bg)]/80'
              }`}
            >
              {content}
              {hasAteji && (
                <span aria-hidden="true" className={atejiStarClass}>
                  *
                </span>
              )}
            </button>
          );
        }

        return (
          <span
            key={`${index}-${token.surface}`}
            title={hasAteji ? `当て字：${token.atejiNote}` : undefined}
            className={`inline-flex items-end rounded-[var(--pd-radius-sm)] ${isDark ? '' : 'px-1 py-0.5'} ${markerClasses}`}
          >
            {content}
            {hasAteji && (
              <span aria-hidden="true" className={atejiStarClass}>
                *
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}
