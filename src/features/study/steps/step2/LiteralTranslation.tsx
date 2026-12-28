export interface LiteralTranslationProps {
  text: string;
}

const BRACKET_SEGMENT_RE = /(\[[^\]]+\])/g;

export function LiteralTranslation({ text }: LiteralTranslationProps) {
  const parts = text.split(BRACKET_SEGMENT_RE);

  return (
    <span
      data-testid="literal-translation"
      className="text-sm leading-relaxed text-[var(--pd-color-ink-muted)]"
    >
      {parts.map((part, index) => {
        if (part.startsWith('[') && part.endsWith(']') && part.length > 2) {
          return (
            <mark
              key={`${index}-${part}`}
              data-omitted-particle="true"
              className="mx-0.5 rounded-[var(--pd-radius-sm)] bg-[var(--pd-color-coral-soft)] px-1.5 py-0.5 text-xs font-bold text-[var(--pd-color-accent)]"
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
