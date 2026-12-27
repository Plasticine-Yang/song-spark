export interface LiteralTranslationProps {
  text: string;
}

const BRACKET_SEGMENT_RE = /(\[[^\]]+\])/g;

export function LiteralTranslation({ text }: LiteralTranslationProps) {
  const parts = text.split(BRACKET_SEGMENT_RE);

  return (
    <span data-testid="literal-translation" className="text-sm leading-relaxed text-stone-700">
      {parts.map((part, index) => {
        if (part.startsWith('[') && part.endsWith(']') && part.length > 2) {
          return (
            <mark
              key={`${index}-${part}`}
              data-omitted-particle="true"
              className="mx-0.5 rounded bg-amber-100 px-1 py-0.5 text-xs font-semibold text-amber-900 ring-1 ring-amber-300/80"
            >
              {part}
            </mark>
          );
        }
        return <span key={`${index}-${part}`}>{part}</span>;
      })}
    </span>
  );
}
