import { describe, expect, it } from 'vitest';
import recipeFixture from '../../../content/songs/recipe-fixture/pack.json';
import type { SegmentProgressV1, SongPackV1 } from '../types';
import {
  SING_PRESETS,
  computeChallengeBadge,
  countCompletedUniqueSegments,
  getUniqueSegmentProgressKeys,
  isSongGraduated,
  pickHigherBadge,
} from '../graduation';

const fixturePack = recipeFixture as SongPackV1;

describe('graduation domain logic', () => {
  it('defines the three canonical singing challenge presets', () => {
    expect(SING_PRESETS).toEqual([
      expect.objectContaining({
        id: 'warmup',
        rate: 0.75,
        listeningMode: 'full',
        readingAid: 'starter',
        label: '0.75x 原唱热身',
      }),
      expect.objectContaining({
        id: 'guide',
        rate: 1.0,
        listeningMode: 'guide',
        readingAid: 'intermediate',
        label: '1.0x 微导唱 · 去罗马音',
      }),
      expect.objectContaining({
        id: 'inst',
        rate: 1.0,
        listeningMode: 'inst',
        readingAid: 'native',
        label: '1.0x 纯伴奏 · 零注音',
      }),
    ]);
  });

  it('computes scoreless challenge badges with strictly increasing ranks', () => {
    const warmup = computeChallengeBadge({
      readingAid: 'starter',
      listeningMode: 'full',
      rate: 0.75,
    });
    const guide = computeChallengeBadge({
      readingAid: 'intermediate',
      listeningMode: 'guide',
      rate: 1.0,
    });
    const instIntermediate = computeChallengeBadge({
      readingAid: 'intermediate',
      listeningMode: 'inst',
      rate: 1.0,
    });
    const instNative = computeChallengeBadge({
      readingAid: 'native',
      listeningMode: 'inst',
      rate: 1.0,
    });

    expect(warmup.label).toBe('原唱热身通关');
    expect(guide.label).toBe('去罗马音 · 微导唱通关');
    expect(instIntermediate.label).toBe('去罗马音 · 纯伴奏通关');
    expect(instNative.label).toBe('零注音 · 纯伴奏通关');

    expect(warmup.rank).toBeLessThan(guide.rank);
    expect(guide.rank).toBeLessThan(instIntermediate.rank);
    expect(instIntermediate.rank).toBeLessThan(instNative.rank);
  });

  it('handles intermediate and slow combinations deterministically', () => {
    const slowInstNative = computeChallengeBadge({
      readingAid: 'native',
      listeningMode: 'inst',
      rate: 0.75,
    });
    const fullInstNative = computeChallengeBadge({
      readingAid: 'native',
      listeningMode: 'inst',
      rate: 1.0,
    });
    const vocalStarter = computeChallengeBadge({
      readingAid: 'starter',
      listeningMode: 'vocal',
      rate: 1.0,
    });

    expect(slowInstNative.rank).toBeLessThan(fullInstNative.rank);
    expect(vocalStarter.label).toContain('纯人声');
  });

  it('upgrades highestBadge via pickHigherBadge and never downgrades', () => {
    expect(pickHigherBadge(undefined, '原唱热身通关')).toBe('原唱热身通关');
    expect(pickHigherBadge('原唱热身通关', '去罗马音 · 微导唱通关')).toBe('去罗马音 · 微导唱通关');
    expect(pickHigherBadge('去罗马音 · 纯伴奏通关', '原唱热身通关')).toBe('去罗马音 · 纯伴奏通关');
    expect(pickHigherBadge('零注音 · 纯伴奏通关', '去罗马音 · 微导唱通关')).toBe('零注音 · 纯伴奏通关');
    expect(pickHigherBadge('未知旧徽标', '原唱热身通关')).toBe('原唱热身通关');
  });

  it('deduplicates repeated chorus segments by sharedProgressGroup when counting completion', () => {
    const keys = getUniqueSegmentProgressKeys(fixturePack);
    // verse-1, chorus (shared by chorus-1 and chorus-2), bridge
    expect(keys).toEqual(['verse-1', 'chorus', 'bridge']);

    const makeDone = (badge: string): SegmentProgressV1 => ({
      checklist: [true, true, true],
      completedAt: '2026-01-01T00:00:00.000Z',
      highestBadge: badge,
    });

    const partial = {
      segments: {
        chorus: makeDone('原唱热身通关'),
      },
    };
    expect(countCompletedUniqueSegments(fixturePack, partial)).toEqual({ completed: 1, total: 3 });
    expect(isSongGraduated(fixturePack, partial)).toBe(false);

    const complete = {
      segments: {
        'verse-1': makeDone('原唱热身通关'),
        chorus: makeDone('去罗马音 · 纯伴奏通关'),
        bridge: makeDone('去罗马音 · 微导唱通关'),
      },
    };
    expect(countCompletedUniqueSegments(fixturePack, complete)).toEqual({ completed: 3, total: 3 });
    expect(isSongGraduated(fixturePack, complete)).toBe(true);
  });

  it('reports not graduated for undefined progress or empty pack', () => {
    expect(countCompletedUniqueSegments(fixturePack, undefined)).toEqual({ completed: 0, total: 3 });
    expect(isSongGraduated(fixturePack, undefined)).toBe(false);

    const emptyPack: SongPackV1 = { ...fixturePack, segments: [] };
    expect(countCompletedUniqueSegments(emptyPack, { segments: {} })).toEqual({ completed: 0, total: 0 });
    expect(isSongGraduated(emptyPack, { segments: {} })).toBe(false);
  });
});
