import { beforeEach, describe, expect, it } from 'vitest';
import { resolveAppAssetUrl, resolveSongMediaUrl } from '../domain/assets';
import { countCompletedUniqueSegments } from '../domain/graduation';
import { getSegmentProgressKey } from '../domain/segments';
import {
  parseHashRoute,
  routeToHash,
  useAppStore,
} from './useAppStore';
import type { SongPackV1 } from '../domain/types';
import recipeFixture from '../../content/songs/recipe-fixture/pack.json';

describe('assets & store helpers', () => {
  beforeEach(() => {
    useAppStore.setState({
      route: { name: 'catalog' },
      peekedLineIds: [],
      progress: {},
      collections: { expressions: [], lines: [] },
      readingAid: 'starter',
      translationMode: 'natural',
      headphoneMode: true,
      recordingOffsetMs: 0,
    });
  });

  it('resolves safe app and song media urls and blocks traversal', () => {
    expect(resolveAppAssetUrl('content/songs/index.json')).toMatch(/content\/songs\/index\.json$/);
    expect(resolveSongMediaUrl('recipe-fixture', 'vocal.m4a')).toMatch(
      /media\/recipe-fixture\/vocal\.m4a$/,
    );
    expect(() => resolveAppAssetUrl('../secret.json')).toThrow();
    expect(() => resolveSongMediaUrl('../bad', 'vocal.m4a')).toThrow();
    expect(() => resolveSongMediaUrl('recipe-fixture', '../vocal.m4a')).toThrow();
  });

  it('parses and formats hash routes cleanly', () => {
    expect(parseHashRoute('')).toEqual({ name: 'catalog' });
    expect(parseHashRoute('#/')).toEqual({ name: 'catalog' });
    expect(parseHashRoute('#/song/recipe-fixture')).toEqual({
      name: 'study',
      songId: 'recipe-fixture',
    });
    expect(routeToHash({ name: 'study', songId: 'recipe-fixture' })).toBe('#/song/recipe-fixture');
    expect(routeToHash({ name: 'catalog' })).toBe('#/');
  });

  it('handles peek toggles, sharedProgressGroup completion, collections, and hydration', () => {
    const store = useAppStore.getState();
    store.togglePeekLine('c1-l1');
    store.togglePeekLine('c1-l2');
    expect(useAppStore.getState().peekedLineIds).toEqual(['c1-l1', 'c1-l2']);
    store.togglePeekLine('c1-l1');
    expect(useAppStore.getState().peekedLineIds).toEqual(['c1-l2']);
    store.clearPeeks();
    expect(useAppStore.getState().peekedLineIds).toEqual([]);

    const pack = recipeFixture as SongPackV1;
    const chorus1 = pack.segments.find((s) => s.id === 'chorus-1')!;
    const chorus2 = pack.segments.find((s) => s.id === 'chorus-2')!;
    expect(getSegmentProgressKey(chorus1)).toBe('chorus');
    expect(getSegmentProgressKey(chorus2)).toBe('chorus');

    store.toggleChecklistItem('recipe-fixture', 'chorus', 0);
    expect(useAppStore.getState().progress['recipe-fixture'].segments.chorus.checklist).toEqual([
      true,
      false,
      false,
    ]);
    store.completeSegment('recipe-fixture', 'chorus', '去罗马音 · 纯伴奏通关');
    expect(
      useAppStore.getState().progress['recipe-fixture'].segments.chorus.checklist,
    ).toEqual([true, false, false]);
    expect(
      countCompletedUniqueSegments(pack, useAppStore.getState().progress['recipe-fixture']),
    ).toEqual({ completed: 1, total: 3 });

    store.toggleSavedExpression({ songId: 'recipe-fixture', segmentId: 'chorus-1', exprId: 'expr-tsukurou' });
    store.toggleSavedLine({ songId: 'recipe-fixture', segmentId: 'chorus-1', lineId: 'c1-l1' });
    expect(useAppStore.getState().collections.expressions).toHaveLength(1);
    expect(useAppStore.getState().collections.lines).toHaveLength(1);
    store.toggleSavedExpression({ songId: 'recipe-fixture', segmentId: 'chorus-1', exprId: 'expr-tsukurou' });
    expect(useAppStore.getState().collections.expressions).toHaveLength(0);

    store.hydratePersistedState({
      storageVersion: 1,
      preferences: {
        readingAid: 'intermediate',
        translationMode: 'literal',
        headphoneMode: false,
        recordingOffsetMs: 999,
      },
      progress: {},
      collections: { expressions: [], lines: [] },
    });
    expect(useAppStore.getState().readingAid).toBe('intermediate');
    expect(useAppStore.getState().translationMode).toBe('literal');
    expect(useAppStore.getState().headphoneMode).toBe(false);
    expect(useAppStore.getState().recordingOffsetMs).toBe(500);
  });
});
