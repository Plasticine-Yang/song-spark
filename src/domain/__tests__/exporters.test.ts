import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  buildBackupFilename,
  parseAppBackup,
  serializeAppBackup,
  summarizePersistedState,
} from '../backup';
import { downloadTextFile } from '../exporters';
import { STORAGE_VERSION } from '../persistence';
import type { PersistedStateV1 } from '../types';

const sampleState: PersistedStateV1 = {
  storageVersion: STORAGE_VERSION,
  preferences: {
    readingAid: 'intermediate',
    translationMode: 'literal',
    headphoneMode: false,
    recordingOffsetMs: -80,
  },
  progress: {
    'song-a': {
      segments: {
        chorus: {
          checklist: [true, true, true],
          completedAt: '2026-12-28T10:00:00.000Z',
          highestBadge: '零注音 · 纯伴奏通关',
        },
        verse1: {
          checklist: [true, false, false],
        },
      },
    },
    'song-b': {
      segments: {
        intro: {
          checklist: [false, false, false],
        },
      },
    },
  },
  collections: {
    expressions: [
      {
        songId: 'song-a',
        segmentId: 'chorus',
        exprId: 'expr-1',
        savedAt: '2026-12-28T10:01:00.000Z',
      },
    ],
    lines: [
      {
        songId: 'song-a',
        segmentId: 'chorus',
        lineId: 'L1',
        savedAt: '2026-12-28T10:02:00.000Z',
      },
    ],
  },
};

describe('backup and exporters', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('summarizes persisted progress and collections accurately', () => {
    expect(summarizePersistedState(sampleState)).toEqual({
      songCount: 1,
      completedSegmentCount: 1,
      expressionCount: 1,
      lineCount: 1,
    });
  });

  it('round-trips a full app-level JSON backup across songs, progress, collections, and preferences', () => {
    const fixedDate = new Date('2026-12-29T08:00:00.000Z');
    const json = serializeAppBackup(sampleState, fixedDate);
    const parsedRaw = JSON.parse(json);

    expect(parsedRaw.format).toBe(BACKUP_FORMAT);
    expect(parsedRaw.version).toBe(BACKUP_VERSION);
    expect(parsedRaw.exportedAt).toBe(fixedDate.toISOString());

    const result = parseAppBackup(json);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toEqual(sampleState);
      expect(result.summary).toEqual({
        songCount: 1,
        completedSegmentCount: 1,
        expressionCount: 1,
        lineCount: 1,
      });
    }
  });

  it('accepts raw PersistedStateV1 payloads and deduplicates saved references while stripping forbidden keys', () => {
    const raw = JSON.stringify({
      storageVersion: 1,
      preferences: { readingAid: 'native', recordingOffsetMs: 999 },
      progress: {
        __proto__: { polluted: true },
        'song-x': {
          segments: {
            s1: { checklist: [true, true, true], completedAt: '2026-12-28T00:00:00.000Z' },
          },
        },
      },
      collections: {
        expressions: [
          { songId: 'song-x', segmentId: 's1', exprId: 'e1', savedAt: '2026-12-28T00:00:00.000Z' },
          { songId: 'song-x', segmentId: 's1', exprId: 'e1', savedAt: '2026-12-29T00:00:00.000Z' },
        ],
        lines: [
          { songId: 'song-x', segmentId: 's1', lineId: 'l1', savedAt: '2026-12-28T00:00:00.000Z' },
          { songId: 'song-x', segmentId: 's1', lineId: 'l1', savedAt: '2026-12-29T00:00:00.000Z' },
        ],
      },
    });

    const result = parseAppBackup(raw);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.preferences.recordingOffsetMs).toBe(500);
      expect(result.data.collections.expressions).toHaveLength(1);
      expect(result.data.collections.lines).toHaveLength(1);
      expect(Object.prototype.hasOwnProperty.call(result.data.progress, '__proto__')).toBe(false);
    }
  });

  it('rejects malformed JSON, non-objects, and unsupported backup formats/versions', () => {
    expect(parseAppBackup('{broken')).toEqual({
      ok: false,
      error: '导入失败：文件不是有效的 JSON 格式。',
    });
    expect(parseAppBackup('[]').ok).toBe(false);
    expect(parseAppBackup(JSON.stringify({ format: 'other', version: 1, data: sampleState })).ok).toBe(
      false,
    );
    expect(
      parseAppBackup(JSON.stringify({ format: BACKUP_FORMAT, version: 99, data: sampleState })).ok,
    ).toBe(false);
  });

  it('formats dated backup filenames and triggers Blob download cleanly', () => {
    expect(buildBackupFilename(new Date(2026, 11, 29))).toBe('song-spark-backup-2026-12-29.json');

    const createObjectURL = vi.fn(() => 'blob:mock-url');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    downloadTextFile('song-spark-backup.json', '{}', 'application/json;charset=utf-8');

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
  });
});
