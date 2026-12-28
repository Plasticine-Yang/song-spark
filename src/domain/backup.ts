import { sanitizePersistedState, STORAGE_VERSION } from './persistence';
import type { PersistedStateV1 } from './types';

export const BACKUP_FORMAT = 'song-spark-backup' as const;
export const BACKUP_VERSION = 1 as const;

export interface SongSparkBackupV1 {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  data: PersistedStateV1;
}

export interface BackupSummary {
  songCount: number;
  completedSegmentCount: number;
  expressionCount: number;
  lineCount: number;
}

export type ParseBackupResult =
  | { ok: true; data: PersistedStateV1; summary: BackupSummary }
  | { ok: false; error: string };

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function summarizePersistedState(state: PersistedStateV1): BackupSummary {
  let songCount = 0;
  let completedSegmentCount = 0;

  for (const song of Object.values(state.progress)) {
    let hasProgress = false;
    for (const seg of Object.values(song.segments)) {
      if (seg.completedAt) {
        completedSegmentCount += 1;
        hasProgress = true;
      } else if (seg.checklist.some(Boolean)) {
        hasProgress = true;
      }
    }
    if (hasProgress) {
      songCount += 1;
    }
  }

  return {
    songCount,
    completedSegmentCount,
    expressionCount: state.collections.expressions.length,
    lineCount: state.collections.lines.length,
  };
}

export function serializeAppBackup(state: PersistedStateV1, now: Date = new Date()): string {
  const clean = sanitizePersistedState({
    storageVersion: STORAGE_VERSION,
    preferences: state.preferences,
    progress: state.progress,
    collections: state.collections,
  });

  const payload: SongSparkBackupV1 = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    data: clean,
  };

  return `${JSON.stringify(payload, null, 2)}\n`;
}

export function parseAppBackup(rawJson: string): ParseBackupResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error: '导入失败：文件不是有效的 JSON 格式。',
    };
  }

  if (!isPlainRecord(parsed)) {
    return {
      ok: false,
      error: '导入失败：不支持的备份文件格式或版本号。',
    };
  }

  let candidate: unknown = null;
  if (
    parsed.format === BACKUP_FORMAT &&
    parsed.version === BACKUP_VERSION &&
    isPlainRecord(parsed.data) &&
    parsed.data.storageVersion === STORAGE_VERSION
  ) {
    candidate = parsed.data;
  } else if (parsed.storageVersion === STORAGE_VERSION && !('format' in parsed)) {
    candidate = parsed;
  }

  if (!candidate) {
    return {
      ok: false,
      error: '导入失败：不支持的备份文件格式或版本号。',
    };
  }

  const data = sanitizePersistedState(candidate);
  return {
    ok: true,
    data,
    summary: summarizePersistedState(data),
  };
}

export function buildBackupFilename(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `song-spark-backup-${year}-${month}-${day}.json`;
}

export function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error('读取文件失败。'));
    };
    reader.readAsText(file);
  });
}
