import type { ListeningMode } from '../domain/types';

export interface StemGains {
  vocal: number;
  inst: number;
}

export interface ListeningModeMeta {
  id: ListeningMode;
  label: string;
  shortLabel: string;
}

export const CROSSFADE_DURATION_SEC = 0.03;

export const MIN_PLAYBACK_RATE = 0.5;
export const MAX_PLAYBACK_RATE = 1.25;

export const SPEED_PRESETS = [0.6, 0.75, 0.9, 1.0] as const;

export const LISTENING_MODES: readonly ListeningModeMeta[] = [
  { id: 'full', label: '完整原唱', shortLabel: '原唱' },
  { id: 'vocal', label: '纯人声清唱', shortLabel: '纯人声' },
  { id: 'guide', label: '微原声导唱', shortLabel: '微导唱' },
  { id: 'inst', label: '纯伴奏验收', shortLabel: '纯伴奏' },
] as const;

const MODE_GAINS: Record<ListeningMode, StemGains> = {
  full: { vocal: 1.0, inst: 1.0 },
  vocal: { vocal: 1.0, inst: 0.0 },
  guide: { vocal: 0.3, inst: 0.9 },
  inst: { vocal: 0.0, inst: 1.0 },
};

export function getGainsForListeningMode(mode: ListeningMode): StemGains {
  return { ...MODE_GAINS[mode] };
}

export function clampPlaybackRate(rate: number): number {
  if (!Number.isFinite(rate) || rate <= 0) {
    return 1.0;
  }
  return Math.max(MIN_PLAYBACK_RATE, Math.min(MAX_PLAYBACK_RATE, rate));
}

export function semitonesForRate(rate: number): number {
  const safeRate = clampPlaybackRate(rate);
  const semitones = -12 * Math.log2(safeRate);
  return Object.is(semitones, -0) ? 0 : semitones;
}
