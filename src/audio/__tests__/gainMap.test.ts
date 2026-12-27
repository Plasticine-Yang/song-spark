import { describe, expect, it } from 'vitest';
import {
  clampPlaybackRate,
  CROSSFADE_DURATION_SEC,
  getGainsForListeningMode,
  LISTENING_MODES,
  semitonesForRate,
  SPEED_PRESETS,
} from '../gainMap';

describe('gainMap', () => {
  it('maps each listening mode to the spec vocal and instrumental gains', () => {
    expect(getGainsForListeningMode('full')).toEqual({ vocal: 1.0, inst: 1.0 });
    expect(getGainsForListeningMode('vocal')).toEqual({ vocal: 1.0, inst: 0.0 });
    expect(getGainsForListeningMode('guide')).toEqual({ vocal: 0.3, inst: 0.9 });
    expect(getGainsForListeningMode('inst')).toEqual({ vocal: 0.0, inst: 1.0 });
  });

  it('uses a 15-50 ms crossfade duration and defines the four preset speeds', () => {
    expect(CROSSFADE_DURATION_SEC).toBeGreaterThanOrEqual(0.015);
    expect(CROSSFADE_DURATION_SEC).toBeLessThanOrEqual(0.05);
    expect(SPEED_PRESETS).toEqual([0.6, 0.75, 0.9, 1.0]);
    expect(LISTENING_MODES.map((m) => m.id)).toEqual(['full', 'vocal', 'guide', 'inst']);
  });

  it('computes pitch-preserving semitone compensation for playback rates', () => {
    expect(semitonesForRate(1.0)).toBeCloseTo(0, 6);
    expect(semitonesForRate(0.5)).toBeCloseTo(12, 6);
    expect(semitonesForRate(0.6)).toBeCloseTo(8.843588, 4);
    expect(semitonesForRate(0.75)).toBeCloseTo(4.98045, 4);
    expect(semitonesForRate(0.9)).toBeCloseTo(1.824037, 4);
    expect(semitonesForRate(1.25)).toBeCloseTo(-3.863137, 4);
  });

  it('clamps playback rates to the supported 0.5x-1.25x range', () => {
    expect(clampPlaybackRate(0.2)).toBe(0.5);
    expect(clampPlaybackRate(0.5)).toBe(0.5);
    expect(clampPlaybackRate(0.75)).toBe(0.75);
    expect(clampPlaybackRate(1.25)).toBe(1.25);
    expect(clampPlaybackRate(2.0)).toBe(1.25);
    expect(clampPlaybackRate(Number.NaN)).toBe(1.0);
  });
});
