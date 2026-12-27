import type { JaTokenV1 } from '../../../domain/types';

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
      ? 'text-2xl font-semibold text-amber-100 sm:text-[1.85rem]'
      : 'text-xl font-semibold text-slate-100 sm:text-2xl'
    : size === 'lg'
      ? 'text-2xl font-medium leading-relaxed text-stone-900 sm:text-[1.75rem]'
      : 'text-lg font-medium leading-relaxed text-stone-900 sm:text-xl';

  const rtClass = isDark
    ? 'text-xs font-normal tracking-normal text-amber-300/90'
    : 'font-normal tracking-normal text-stone-500';

  const romajiClass = isDark
    ? 'mt-1 font-sans text-[11px] font-normal leading-none tracking-normal text-slate-400'
    : 'mt-0.5 font-sans text-[11px] font-normal leading-none tracking-normal text-stone-500';

  const atejiStarClass = isDark
    ? 'ml-0.5 self-start font-sans text-xs font-bold text-amber-400'
    : 'ml-0.5 self-start font-sans text-[10px] font-bold text-amber-600';

  const gapClass = isDark ? 'gap-x-2 gap-y-2.5' : 'gap-x-1.5 gap-y-2';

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
            {showRomaji && <span className={romajiClass}>{token.romaji}</span>}
          </span>
        );

        const markerClasses = isDark
          ? ''
          : hasAteji
            ? 'decoration-amber-500/80 underline decoration-dotted underline-offset-4'
            : isHighlighted
              ? 'bg-amber-50/80'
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
              className={`group relative inline-flex min-h-10 items-end rounded-lg border px-1.5 py-1 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                isSelected
                  ? 'border-amber-500 bg-amber-100/90 shadow-xs'
                  : hasAteji
                    ? 'border-amber-200 bg-amber-50/70 hover:border-amber-400 hover:bg-amber-100/70'
                    : isHighlighted
                      ? 'border-stone-200 bg-stone-50 hover:border-amber-300 hover:bg-amber-50/60'
                      : 'border-transparent hover:border-stone-200 hover:bg-stone-100/80'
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
            className={`inline-flex items-end rounded ${isDark ? '' : 'px-0.5'} ${markerClasses}`}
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
