import type { LoopMode } from '../domain/types';

export interface LoopBounds {
  startSec: number;
  endSec: number;
}

export interface LoopConfig {
  mode: LoopMode;
  startSec?: number;
  endSec?: number;
}

export interface TimedLine {
  id: string;
  startSec: number;
  endSec: number;
}

export const LOOP_MODES: readonly { id: LoopMode; label: string; shortLabel: string }[] = [
  { id: 'sequence', label: '顺序播放', shortLabel: '顺序' },
  { id: 'line', label: '单句循环', shortLabel: '单句' },
  { id: 'segment', label: '乐段循环', shortLabel: '乐段' },
  { id: 'ab', label: 'A–B 循环', shortLabel: 'A–B' },
] as const;

export function computeCompensatedTime(
  rawTimeSec: number,
  stretchLatencySec: number,
  baseLatencySec: number | undefined,
  outputLatencySec: number | undefined,
  durationSec: number,
): number {
  const safeRaw = Number.isFinite(rawTimeSec) ? rawTimeSec : 0;
  const safeStretch = Number.isFinite(stretchLatencySec) && stretchLatencySec > 0 ? stretchLatencySec : 0;
  const safeBase = typeof baseLatencySec === 'number' && Number.isFinite(baseLatencySec) && baseLatencySec > 0 ? baseLatencySec : 0;
  const safeOutput =
    typeof outputLatencySec === 'number' && Number.isFinite(outputLatencySec) && outputLatencySec > 0 ? outputLatencySec : 0;
  const safeDuration = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;

  const compensated = safeRaw - (safeStretch + safeBase + safeOutput);
  if (compensated <= 0) {
    return 0;
  }
  if (safeDuration > 0 && compensated >= safeDuration) {
    return safeDuration;
  }
  return compensated;
}

export function resolveLoopBounds(config: LoopConfig, durationSec: number): LoopBounds | null {
  if (config.mode === 'sequence') {
    return null;
  }
  const safeDuration = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
  if (safeDuration <= 0) {
    return null;
  }
  const rawStart = config.startSec;
  const rawEnd = config.endSec;
  if (typeof rawStart !== 'number' || typeof rawEnd !== 'number') {
    return null;
  }
  if (!Number.isFinite(rawStart) || !Number.isFinite(rawEnd)) {
    return null;
  }
  const startSec = Math.max(0, Math.min(safeDuration, rawStart));
  const endSec = Math.max(0, Math.min(safeDuration, rawEnd));
  if (endSec <= startSec) {
    return null;
  }
  return { startSec, endSec };
}

export function wrapLoopTime(timeSec: number, bounds: LoopBounds | null): number {
  if (!bounds) {
    return Math.max(0, timeSec);
  }
  const length = bounds.endSec - bounds.startSec;
  if (length <= 0) {
    return bounds.startSec;
  }
  if (timeSec < bounds.startSec) {
    return bounds.startSec;
  }
  if (timeSec >= bounds.endSec) {
    return bounds.startSec + ((timeSec - bounds.startSec) % length);
  }
  return timeSec;
}

export function findActiveLineId(lines: readonly TimedLine[], timeSec: number): string | null {
  for (const line of lines) {
    if (timeSec >= line.startSec && timeSec < line.endSec) {
      return line.id;
    }
  }
  return null;
}

export function formatTimeSec(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) {
    return '0:00';
  }
  const whole = Math.floor(sec);
  const mins = Math.floor(whole / 60);
  const rem = whole % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}
