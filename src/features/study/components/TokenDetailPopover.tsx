import { IconClose } from '../../../components/Icons';
import type { JaTokenV1 } from '../../../domain/types';
import { MoraRomaji } from './MoraRomaji';

export interface TokenDetailPopoverProps {
  token: JaTokenV1;
  onClose: () => void;
}

export function TokenDetailPopover({ token, onClose }: TokenDetailPopoverProps) {
  return (
    <div
      role="dialog"
      aria-label={`词元详情：${token.surface}`}
      data-testid="token-detail-popover"
      className="octo-popover-surface octo-surface-enter mt-4 p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="font-jp text-xl font-bold text-[var(--pd-color-ink)]">
              {token.surface}
            </span>
            <span className="font-jp text-sm font-medium text-[var(--pd-color-ink-muted)]">
              {token.reading}
            </span>
            <MoraRomaji
              romaji={token.romaji}
              reading={token.reading}
              className="text-xs font-medium text-[var(--pd-color-ink-muted)]"
            />
          </div>
          <p className="mt-1.5 text-sm font-semibold text-[var(--pd-color-ink)]">{token.glossZh}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭词元详情"
          className="octo-press inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center gap-1 rounded-full bg-[var(--pd-color-surface-recessed)] px-3 text-xs font-semibold text-[var(--pd-color-ink)] hover:bg-[var(--pd-color-border)]"
        >
          <IconClose className="h-3.5 w-3.5" />
          <span>关闭</span>
        </button>
      </div>

      <dl className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-[var(--pd-color-border)] pt-3.5 text-xs sm:grid-cols-3">
        <div>
          <dt className="text-[var(--pd-color-ink-muted)]">原型</dt>
          <dd className="font-jp mt-0.5 font-semibold text-[var(--pd-color-ink)]">{token.lemma}</dd>
        </div>
        <div>
          <dt className="text-[var(--pd-color-ink-muted)]">词性</dt>
          <dd className="mt-0.5 font-semibold text-[var(--pd-color-ink)]">{token.pos}</dd>
        </div>
        {token.conjugation && (
          <div>
            <dt className="text-[var(--pd-color-ink-muted)]">变形</dt>
            <dd className="mt-0.5 font-semibold text-[var(--pd-color-ink)]">
              {token.conjugation}
            </dd>
          </div>
        )}
      </dl>

      {token.atejiNote && (
        <div className="mt-3.5 rounded-[var(--pd-radius-sm)] bg-[var(--pd-color-coral-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--pd-color-ink)]">
          <span className="font-bold text-[var(--pd-color-accent)]">当て字说明：</span>
          <span>{token.atejiNote}</span>
        </div>
      )}
    </div>
  );
}
