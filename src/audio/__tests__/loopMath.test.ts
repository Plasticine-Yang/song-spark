import { describe, expect, it } from 'vitest';
import {
  computeCompensatedTime,
  findActiveLineId,
  formatTimeSec,
  resolveLoopBounds,
  wrapLoopTime,
} from '../loopMath';

describe('loopMath', () => {
  it('subtracts worklet and output latency and clamps to [0, duration]', () => {
    expect(computeCompensatedTime(10.5, 0.12, 0.01, 0.02, 180)).toBeCloseTo(10.35, 5);
    expect(computeCompensatedTime(0.05, 0.12, 0.01, 0.02, 180)).toBe(0);
    expect(computeCompensatedTime(185, 0.1, 0.01, 0.01, 180)).toBe(180);
    expect(computeCompensatedTime(5, Number.NaN, undefined, undefined, 10)).toBe(5);
  });

  it('wraps playback time inside active loop bounds', () => {
    expect(wrapLoopTime(12.5, { startSec: 10, endSec: 12 })).toBeCloseTo(10.5, 5);
    expect(wrapLoopTime(14.0, { startSec: 10, endSec: 12 })).toBeCloseTo(10.0, 5);
    expect(wrapLoopTime(9.2, { startSec: 10, endSec: 12 })).toBe(10);
    expect(wrapLoopTime(11.3, { startSec: 10, endSec: 12 })).toBeCloseTo(11.3, 5);
    expect(wrapLoopTime(5.0, null)).toBe(5.0);
  });

  it('resolves and clamps loop bounds for sequence, line, segment, and ab modes', () => {
    const duration = 60;
    expect(resolveLoopBounds({ mode: 'sequence' }, duration)).toBeNull();
    expect(resolveLoopBounds({ mode: 'line', startSec: 10, endSec: 15 }, duration)).toEqual({
      startSec: 10,
      endSec: 15,
    });
    expect(resolveLoopBounds({ mode: 'segment', startSec: -2, endSec: 70 }, duration)).toEqual({
      startSec: 0,
      endSec: 60,
    });
    expect(resolveLoopBounds({ mode: 'ab', startSec: 20, endSec: 25 }, duration)).toEqual({
      startSec: 20,
      endSec: 25,
    });
    // Invalid or inverted A-B bounds fall back to null (no loop)
    expect(resolveLoopBounds({ mode: 'ab', startSec: 25, endSec: 20 }, duration)).toBeNull();
    expect(resolveLoopBounds({ mode: 'ab', startSec: 10, endSec: 10 }, duration)).toBeNull();
    expect(resolveLoopBounds({ mode: 'line' }, duration)).toBeNull();
  });

  it('finds the active lyric line using [startSec, endSec) bounds', () => {
    const lines = [
      { id: 'l1', startSec: 10, endSec: 14 },
      { id: 'l2', startSec: 14, endSec: 19 },
      { id: 'l3', startSec: 21, endSec: 25 },
    ];
    expect(findActiveLineId(lines, 9.99)).toBeNull();
    expect(findActiveLineId(lines, 10)).toBe('l1');
    expect(findActiveLineId(lines, 13.99)).toBe('l1');
    expect(findActiveLineId(lines, 14)).toBe('l2');
    expect(findActiveLineId(lines, 20)).toBeNull();
    expect(findActiveLineId(lines, 24.5)).toBe('l3');
    expect(findActiveLineId(lines, 25)).toBeNull();
  });

  it('formats seconds as m:ss safely', () => {
    expect(formatTimeSec(0)).toBe('0:00');
    expect(formatTimeSec(9.7)).toBe('0:09');
    expect(formatTimeSec(65.2)).toBe('1:05');
    expect(formatTimeSec(-5)).toBe('0:00');
    expect(formatTimeSec(Number.NaN)).toBe('0:00');
  });
});
