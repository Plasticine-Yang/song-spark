import { describe, expect, it } from 'vitest';
import {
  STORAGE_KEY,
  STORAGE_VERSION,
  createDefaultPersistedState,
  loadPersistedState,
  savePersistedState,
} from '../persistence';
import type { PersistedStateV1 } from '../types';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
    dump() {
      return Object.fromEntries(store.entries());
    },
  };
}

describe('persistence', () => {
  it('uses canonical storage key and version 1 defaults', () => {
    expect(STORAGE_KEY).toBe('song-spark:v1');
    expect(STORAGE_VERSION).toBe(1);
    expect(createDefaultPersistedState()).toEqual({
      storageVersion: 1,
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
    });
  });

  it('round-trips a valid PersistedStateV1 payload through storage', () => {
    const storage = createMemoryStorage();
    const state: PersistedStateV1 = {
      storageVersion: 1,
      preferences: {
        readingAid: 'intermediate',
        translationMode: 'literal',
        headphoneMode: false,
        recordingOffsetMs: -120,
      },
      progress: {
        'recipe-fixture': {
          segments: {
            chorus: {
              checklist: [true, true, true],
              completedAt: '2026-12-27T10:00:00.000Z',
              highestBadge: '去罗马音 · 纯伴奏通关',
            },
          },
        },
      },
      collections: {
        expressions: [
          {
            songId: 'recipe-fixture',
            segmentId: 'chorus-1',
            exprId: 'expr-tsukurou',
            savedAt: '2026-12-27T10:05:00.000Z',
          },
        ],
        lines: [
          {
            songId: 'recipe-fixture',
            segmentId: 'chorus-1',
            lineId: 'c1-l1',
            savedAt: '2026-12-27T10:06:00.000Z',
          },
        ],
      },
    };

    const ok = savePersistedState(state, storage);
    expect(ok).toBe(true);
    expect(loadPersistedState(storage)).toEqual(state);
  });

  it('resets to defaults on storageVersion mismatch', () => {
    const storage = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({
        storageVersion: 2,
        preferences: {
          readingAid: 'native',
          translationMode: 'hidden',
          headphoneMode: false,
          recordingOffsetMs: 250,
        },
        progress: {},
        collections: { expressions: [], lines: [] },
      }),
    });

    expect(loadPersistedState(storage)).toEqual(createDefaultPersistedState());
  });

  it('falls back to defaults on malformed JSON or non-object payloads', () => {
    expect(loadPersistedState(createMemoryStorage({ [STORAGE_KEY]: '{not-json' }))).toEqual(
      createDefaultPersistedState(),
    );
    expect(loadPersistedState(createMemoryStorage({ [STORAGE_KEY]: 'null' }))).toEqual(
      createDefaultPersistedState(),
    );
    expect(loadPersistedState(createMemoryStorage({ [STORAGE_KEY]: '[]' }))).toEqual(
      createDefaultPersistedState(),
    );
  });

  it('sanitizes invalid enums, booleans, checklist tuples, collections, and clamps recordingOffsetMs', () => {
    const storage = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({
        storageVersion: 1,
        preferences: {
          readingAid: 'bogus',
          translationMode: 'secret',
          headphoneMode: 'yes',
          recordingOffsetMs: 999,
          extraPref: 'strip-me',
        },
        progress: {
          'song-a': {
            segments: {
              chorus: {
                checklist: [true, 'bad', false],
                completedAt: '2026-12-27T00:00:00.000Z',
                highestBadge: '原唱热身通关',
                recordingBlob: 'should-not-survive',
              },
              invalidSeg: 'not-an-object',
            },
          },
          'song-bad': null,
        },
        collections: {
          expressions: [
            { songId: 'song-a', segmentId: 'chorus-1', exprId: 'e1', savedAt: '2026-12-27T00:00:00.000Z' },
            { songId: 'song-a', exprId: 'missing-segment' },
            null,
          ],
          lines: [
            { songId: 'song-a', segmentId: 'chorus-1', lineId: 'l1', savedAt: '2026-12-27T00:00:00.000Z' },
            { songId: '', segmentId: 'chorus-1', lineId: 'l2', savedAt: '2026-12-27T00:00:00.000Z' },
          ],
        },
        recordings: ['audio-bytes'],
        audioBuffers: [1, 2, 3],
      }),
    });

    const loaded = loadPersistedState(storage);
    expect(loaded).toEqual({
      storageVersion: 1,
      preferences: {
        readingAid: 'starter',
        translationMode: 'natural',
        headphoneMode: true,
        recordingOffsetMs: 500,
      },
      progress: {
        'song-a': {
          segments: {
            chorus: {
              checklist: [true, false, false],
              completedAt: '2026-12-27T00:00:00.000Z',
              highestBadge: '原唱热身通关',
            },
          },
        },
      },
      collections: {
        expressions: [
          { songId: 'song-a', segmentId: 'chorus-1', exprId: 'e1', savedAt: '2026-12-27T00:00:00.000Z' },
        ],
        lines: [
          { songId: 'song-a', segmentId: 'chorus-1', lineId: 'l1', savedAt: '2026-12-27T00:00:00.000Z' },
        ],
      },
    });
    expect(JSON.stringify(loaded)).not.toContain('recordings');
    expect(JSON.stringify(loaded)).not.toContain('audioBuffers');
    expect(JSON.stringify(loaded)).not.toContain('recordingBlob');

    // Negative clamp and NaN fallback
    const negStorage = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({
        storageVersion: 1,
        preferences: { recordingOffsetMs: -999 },
      }),
    });
    expect(loadPersistedState(negStorage).preferences.recordingOffsetMs).toBe(-500);

    const nanStorage = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({
        storageVersion: 1,
        preferences: { recordingOffsetMs: 'not-a-number' },
      }),
    });
    expect(loadPersistedState(nanStorage).preferences.recordingOffsetMs).toBe(0);
  });

  it('strips extra and accidental audio keys when saving', () => {
    const storage = createMemoryStorage();
    const dirty = {
      ...createDefaultPersistedState(),
      preferences: {
        readingAid: 'native' as const,
        translationMode: 'hidden' as const,
        headphoneMode: false,
        recordingOffsetMs: -750,
        secretAudioKey: 'nope',
      },
      recordings: [{ blob: 'binary-audio' }],
      audioBuffer: [0.1, 0.2],
    } as unknown as PersistedStateV1;

    expect(savePersistedState(dirty, storage)).toBe(true);
    const raw = storage.getItem(STORAGE_KEY)!;
    const parsed = JSON.parse(raw);

    expect(parsed).toEqual({
      storageVersion: 1,
      preferences: {
        readingAid: 'native',
        translationMode: 'hidden',
        headphoneMode: false,
        recordingOffsetMs: -500,
      },
      progress: {},
      collections: {
        expressions: [],
        lines: [],
      },
    });
    expect(raw).not.toContain('recordings');
    expect(raw).not.toContain('audioBuffer');
    expect(raw).not.toContain('secretAudioKey');
  });

  it('handles throwing storage gracefully on load and save', () => {
    const throwingStorage = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
    };

    expect(loadPersistedState(throwingStorage)).toEqual(createDefaultPersistedState());
    expect(savePersistedState(createDefaultPersistedState(), throwingStorage)).toBe(false);
  });
});
