import type { JaTokenV1 } from '../../../domain/types';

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
      className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="font-jp text-xl font-bold text-stone-900">{token.surface}</span>
            <span className="font-jp text-sm text-stone-700">{token.reading}</span>
            <span className="text-xs text-stone-500">{token.romaji}</span>
          </div>
          <p className="mt-1 text-sm font-medium text-stone-800">{token.glossZh}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭词元详情"
          className="min-h-10 min-w-10 shrink-0 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-600 transition hover:bg-stone-100 hover:text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          关闭
        </button>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-amber-200/70 pt-3 text-xs sm:grid-cols-3">
        <div>
          <dt className="text-stone-500">原型</dt>
          <dd className="font-jp mt-0.5 font-medium text-stone-900">{token.lemma}</dd>
        </div>
        <div>
          <dt className="text-stone-500">词性</dt>
          <dd className="mt-0.5 font-medium text-stone-900">{token.pos}</dd>
        </div>
        {token.conjugation && (
          <div>
            <dt className="text-stone-500">变形</dt>
            <dd className="mt-0.5 font-medium text-stone-900">{token.conjugation}</dd>
          </div>
        )}
      </dl>

      {token.atejiNote && (
        <div className="mt-3 rounded-lg border border-amber-300/80 bg-white/80 px-3 py-2 text-xs text-amber-950">
          <span className="font-semibold text-amber-800">当て字说明：</span>
          <span>{token.atejiNote}</span>
        </div>
      )}
    </div>
  );
}
