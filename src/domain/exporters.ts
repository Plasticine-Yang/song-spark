import type { LyricLineV1 } from './types';

export function getLineSurfaceText(line: Pick<LyricLineV1, 'tokens'>): string {
  return line.tokens.map((token) => token.surface).join('');
}

export function getLineReadingText(line: Pick<LyricLineV1, 'tokens'>): string {
  return line.tokens.map((token) => token.reading).join('');
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
