import type {
  PersistedStateV1,
  ReadingAidLevel,
  SavedExpressionRef,
  SavedLineRef,
  SegmentProgressV1,
  TranslationMode,
} from './types';

export const STORAGE_KEY = 'song-spark:v1';
export const STORAGE_VERSION = 1 as const;

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

const VALID_READING_AIDS = new Set<ReadingAidLevel>(['starter', 'intermediate', 'native']);
const VALID_TRANSLATION_MODES = new Set<TranslationMode>(['natural', 'literal', 'hidden']);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

export function clampRecordingOffsetMs(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  return Math.max(-500, Math.min(500, Math.round(value)));
}

export function createDefaultPersistedState(): PersistedStateV1 {
  return {
    storageVersion: STORAGE_VERSION,
    preferences: {
      readingAid: 'starter',
      translationMode: 'natural',
      headphoneMode: true,
      recordingOffsetMs: 0,
    },
    progress: {},
    collections: {
      expressions: [],
      lines: [],
    },
  };
}

function sanitizePreferences(raw: unknown): PersistedStateV1['preferences'] {
  const defaults = createDefaultPersistedState().preferences;
  if (!isPlainRecord(raw)) {
    return defaults;
  }
  const readingAid = VALID_READING_AIDS.has(raw.readingAid as ReadingAidLevel)
    ? (raw.readingAid as ReadingAidLevel)
    : defaults.readingAid;
  const translationMode = VALID_TRANSLATION_MODES.has(raw.translationMode as TranslationMode)
    ? (raw.translationMode as TranslationMode)
    : defaults.translationMode;
  const headphoneMode =
    typeof raw.headphoneMode === 'boolean' ? raw.headphoneMode : defaults.headphoneMode;
  const recordingOffsetMs = clampRecordingOffsetMs(raw.recordingOffsetMs);

  return {
    readingAid,
    translationMode,
    headphoneMode,
    recordingOffsetMs,
  };
}

function sanitizeChecklist(raw: unknown): [boolean, boolean, boolean] {
  if (!Array.isArray(raw)) {
    return [false, false, false];
  }
  return [raw[0] === true, raw[1] === true, raw[2] === true];
}

function sanitizeSegmentProgress(raw: unknown): SegmentProgressV1 | null {
  if (!isPlainRecord(raw)) {
    return null;
  }
  const entry: SegmentProgressV1 = {
    checklist: sanitizeChecklist(raw.checklist),
  };
  if (isNonEmptyString(raw.completedAt)) {
    entry.completedAt = raw.completedAt;
  }
  if (isNonEmptyString(raw.highestBadge)) {
    entry.highestBadge = raw.highestBadge;
  }
  return entry;
}

function sanitizeProgress(raw: unknown): PersistedStateV1['progress'] {
  if (!isPlainRecord(raw)) {
    return {};
  }
  const result: PersistedStateV1['progress'] = {};
  for (const [songId, songValue] of Object.entries(raw)) {
    if (!songId || FORBIDDEN_KEYS.has(songId) || !isPlainRecord(songValue)) {
      continue;
    }
    const rawSegments = songValue.segments;
    if (!isPlainRecord(rawSegments)) {
      continue;
    }
    const segments: Record<string, SegmentProgressV1> = {};
    for (const [segmentKey, segValue] of Object.entries(rawSegments)) {
      if (!segmentKey || FORBIDDEN_KEYS.has(segmentKey)) {
        continue;
      }
      const sanitized = sanitizeSegmentProgress(segValue);
      if (sanitized) {
        segments[segmentKey] = sanitized;
      }
    }
    result[songId] = { segments };
  }
  return result;
}

function sanitizeSavedExpressions(raw: unknown): SavedExpressionRef[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const seen = new Set<string>();
  const out: SavedExpressionRef[] = [];
  for (const item of raw) {
    if (
      isPlainRecord(item) &&
      isNonEmptyString(item.songId) &&
      isNonEmptyString(item.segmentId) &&
      isNonEmptyString(item.exprId) &&
      isNonEmptyString(item.savedAt)
    ) {
      const key = `${item.songId}:${item.segmentId}:${item.exprId}`;
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      out.push({
        songId: item.songId,
        segmentId: item.segmentId,
        exprId: item.exprId,
        savedAt: item.savedAt,
      });
    }
  }
  return out;
}

function sanitizeSavedLines(raw: unknown): SavedLineRef[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const seen = new Set<string>();
  const out: SavedLineRef[] = [];
  for (const item of raw) {
    if (
      isPlainRecord(item) &&
      isNonEmptyString(item.songId) &&
      isNonEmptyString(item.segmentId) &&
      isNonEmptyString(item.lineId) &&
      isNonEmptyString(item.savedAt)
    ) {
      const key = `${item.songId}:${item.segmentId}:${item.lineId}`;
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      out.push({
        songId: item.songId,
        segmentId: item.segmentId,
        lineId: item.lineId,
        savedAt: item.savedAt,
      });
    }
  }
  return out;
}

export function sanitizePersistedState(raw: unknown): PersistedStateV1 {
  if (!isPlainRecord(raw) || raw.storageVersion !== STORAGE_VERSION) {
    return createDefaultPersistedState();
  }
  const rawCollections = isPlainRecord(raw.collections) ? raw.collections : {};
  return {
    storageVersion: STORAGE_VERSION,
    preferences: sanitizePreferences(raw.preferences),
    progress: sanitizeProgress(raw.progress),
    collections: {
      expressions: sanitizeSavedExpressions(rawCollections.expressions),
      lines: sanitizeSavedLines(rawCollections.lines),
    },
  };
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadPersistedState(storage?: StorageLike | null): PersistedStateV1 {
  const target = storage === undefined ? getDefaultStorage() : storage;
  if (!target) {
    return createDefaultPersistedState();
  }
  try {
    const raw = target.getItem(STORAGE_KEY);
    if (!raw) {
      return createDefaultPersistedState();
    }
    const parsed: unknown = JSON.parse(raw);
    return sanitizePersistedState(parsed);
  } catch {
    return createDefaultPersistedState();
  }
}

export function savePersistedState(
  state: PersistedStateV1,
  storage?: StorageLike | null,
): boolean {
  const target = storage === undefined ? getDefaultStorage() : storage;
  if (!target) {
    return false;
  }
  try {
    const clean = sanitizePersistedState({
      storageVersion: STORAGE_VERSION,
      preferences: state.preferences,
      progress: state.progress,
      collections: state.collections,
    });
    target.setItem(STORAGE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}
