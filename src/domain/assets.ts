import { isSafeRelativePath } from './validateSongPack';

function getNormalizedBase(): string {
  const base = import.meta.env.BASE_URL ?? './';
  if (base === './' || base === '') {
    return './';
  }
  return base.endsWith('/') ? base : `${base}/`;
}

export function resolveAppAssetUrl(relPath: string): string {
  const cleaned = relPath.replace(/^\.?\//, '');
  if (!isSafeRelativePath(cleaned)) {
    throw new Error(`Unsafe asset path: ${relPath}`);
  }
  return `${getNormalizedBase()}${cleaned}`;
}

export function resolveSongMediaUrl(songId: string, filePath: string): string {
  if (!isSafeRelativePath(songId) || songId.includes('/')) {
    throw new Error(`Unsafe songId: ${songId}`);
  }
  const cleanedFile = filePath.replace(/^\.?\//, '');
  if (!isSafeRelativePath(cleanedFile)) {
    throw new Error(`Unsafe media file path: ${filePath}`);
  }
  return resolveAppAssetUrl(`media/${songId}/${cleanedFile}`);
}
