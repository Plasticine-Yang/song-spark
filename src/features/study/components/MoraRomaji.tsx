import { segmentRomajiMorae } from '../../../domain/romajiMora';

export interface MoraRomajiProps {
  romaji: string;
  reading?: string;
  surface?: 'light' | 'dark';
  className?: string;
}

/**
 * Renders romaji split into Japanese morae (拍) with subtle CSS middot separators.
 * Because dots are rendered via `::before`, copied text and DOM `textContent` remain
 * the exact original continuous romaji string.
 */
export function MoraRomaji({
  romaji,
  reading,
  surface = 'light',
  className = '',
}: MoraRomajiProps) {
  const parts = segmentRomajiMorae(romaji, reading);

  return (
    <span
      data-romaji={romaji}
      className={`mora-romaji ${surface === 'dark' ? 'mora-romaji-dark' : ''} ${className}`}
    >
      {parts.map((part, partIdx) =>
        part.type === 'literal' ? (
          <span key={`lit-${partIdx}`} className="mora-literal">
            {part.text}
          </span>
        ) : (
          <span key={`word-${partIdx}`} className="mora-word">
            {part.morae.map((mora, moraIdx) => (
              <span key={`mora-${moraIdx}`} className="mora-unit">
                {mora}
              </span>
            ))}
          </span>
        ),
      )}
    </span>
  );
}
