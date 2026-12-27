import { resolveAppAssetUrl } from './assets';
import { validateSongIndex, validateSongPack } from './validateSongPack';
import type { SongIndexV1, SongPackV1, ValidationIssue } from './types';

export class SongDataError extends Error {
  readonly kind: 'index' | 'pack' | 'network';
  readonly issues: ValidationIssue[];

  constructor(kind: 'index' | 'pack' | 'network', message: string, issues: ValidationIssue[] = []) {
    super(message);
    this.name = 'SongDataError';
    this.kind = kind;
    this.issues = issues;
  }
}

async function fetchJson(relPath: string): Promise<unknown> {
  const url = resolveAppAssetUrl(relPath);
  const res = await fetch(url);
  if (!res.ok) {
    throw new SongDataError('network', `无法加载 ${relPath}（HTTP ${res.status}）`);
  }
  return res.json();
}

export async function loadSongIndex(): Promise<SongIndexV1> {
  const raw = await fetchJson('content/songs/index.json');
  const result = validateSongIndex(raw);
  if (!result.ok) {
    const summary = result.errors.map((e) => `${e.path || '<root>'}: ${e.message}`).join('; ');
    throw new SongDataError('index', `曲库索引校验失败：${summary}`, result.errors);
  }
  return result.data;
}

export async function loadSongPackByPath(packPath: string): Promise<SongPackV1> {
  const raw = await fetchJson(packPath);
  const result = validateSongPack(raw);
  if (!result.ok) {
    const summary = result.errors.map((e) => `${e.path || '<root>'}: ${e.message}`).join('; ');
    throw new SongDataError('pack', `歌曲学习包校验失败：${summary}`, result.errors);
  }
  return result.data;
}
