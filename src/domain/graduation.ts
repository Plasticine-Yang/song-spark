import { getSegmentProgressKey } from './segments';
import type { ListeningMode, ReadingAidLevel, SegmentProgressV1, SongPackV1 } from './types';

export type SingPresetId = 'warmup' | 'guide' | 'inst';

export interface SingPreset {
  id: SingPresetId;
  rate: number;
  listeningMode: ListeningMode;
  readingAid: ReadingAidLevel;
  label: string;
  description: string;
}

export interface ChallengeBadgeInput {
  readingAid: ReadingAidLevel;
  listeningMode: ListeningMode;
  rate: number;
}

export interface ChallengeBadge {
  label: string;
  rank: number;
}

export interface SongProgressInput {
  segments: Record<string, SegmentProgressV1>;
}

export const SING_PRESETS: readonly SingPreset[] = [
  {
    id: 'warmup',
    rate: 0.75,
    listeningMode: 'full',
    readingAid: 'starter',
    label: '0.75x 原唱热身',
    description: '放慢语速，配合完整原唱与假名/罗马音熟悉旋律与咬字。',
  },
  {
    id: 'guide',
    rate: 1.0,
    listeningMode: 'guide',
    readingAid: 'intermediate',
    label: '1.0x 微导唱 · 去罗马音',
    description: '恢复原速，仅保留微弱原声导唱并撤除罗马音。',
  },
  {
    id: 'inst',
    rate: 1.0,
    listeningMode: 'inst',
    readingAid: 'native',
    label: '1.0x 纯伴奏 · 零注音',
    description: '纯伴奏独立验收，完全撤除假名与罗马音注脚。',
  },
] as const;

export const SELF_CHECK_ITEMS: readonly string[] = [
  '能跟着节奏把本乐段完整唱/读下来',
  '遇到长音、促音或当て字唱音能准确对应歌词',
  '不依赖罗马音提示也能理解本段大意并自然开口',
] as const;

const READING_TIER: Record<ReadingAidLevel, { tier: number; label: string }> = {
  starter: { tier: 0, label: '带注音' },
  intermediate: { tier: 1, label: '去罗马音' },
  native: { tier: 2, label: '零注音' },
};

const LISTENING_TIER: Record<ListeningMode, { tier: number; label: string }> = {
  full: { tier: 0, label: '原唱' },
  vocal: { tier: 1, label: '纯人声' },
  guide: { tier: 2, label: '微导唱' },
  inst: { tier: 3, label: '纯伴奏' },
};

export function computeChallengeBadge({
  readingAid,
  listeningMode,
  rate,
}: ChallengeBadgeInput): ChallengeBadge {
  const isFullSpeed = rate >= 0.99;
  const reading = READING_TIER[readingAid];
  const listening = LISTENING_TIER[listeningMode];
  const speedBonus = isFullSpeed ? 1 : 0;

  const rank = listening.tier * 10 + reading.tier * 3 + speedBonus;

  if (listeningMode === 'full' && readingAid === 'starter') {
    return {
      label: isFullSpeed ? '原唱通关' : '原唱热身通关',
      rank,
    };
  }

  const baseLabel = `${reading.label} · ${listening.label}通关`;
  return {
    label: isFullSpeed ? baseLabel : `慢速 · ${baseLabel}`,
    rank,
  };
}

const BADGE_RANK_BY_LABEL: ReadonlyMap<string, number> = (() => {
  const map = new Map<string, number>();
  const readingLevels: ReadingAidLevel[] = ['starter', 'intermediate', 'native'];
  const listeningModes: ListeningMode[] = ['full', 'vocal', 'guide', 'inst'];
  const rates = [0.75, 1.0];

  for (const listeningMode of listeningModes) {
    for (const readingAid of readingLevels) {
      for (const rate of rates) {
        const badge = computeChallengeBadge({ readingAid, listeningMode, rate });
        map.set(badge.label, badge.rank);
      }
    }
  }
  return map;
})();

export function getBadgeRank(label: string | undefined): number {
  if (!label) {
    return -1;
  }
  return BADGE_RANK_BY_LABEL.get(label) ?? -1;
}

export function pickHigherBadge(
  existingLabel: string | undefined,
  candidateLabel: string,
): string {
  const existingRank = getBadgeRank(existingLabel);
  const candidateRank = getBadgeRank(candidateLabel);
  if (existingLabel && existingRank > candidateRank) {
    return existingLabel;
  }
  return candidateLabel;
}

export function getUniqueSegmentProgressKeys(pack: Pick<SongPackV1, 'segments'>): string[] {
  const seen = new Set<string>();
  const keys: string[] = [];
  for (const segment of pack.segments) {
    const key = getSegmentProgressKey(segment);
    if (!seen.has(key)) {
      seen.add(key);
      keys.push(key);
    }
  }
  return keys;
}

export function countCompletedUniqueSegments(
  pack: Pick<SongPackV1, 'segments'>,
  songProgress: SongProgressInput | undefined,
): { completed: number; total: number } {
  const keys = getUniqueSegmentProgressKeys(pack);
  let completed = 0;
  for (const key of keys) {
    if (songProgress?.segments[key]?.completedAt) {
      completed += 1;
    }
  }
  return { completed, total: keys.length };
}

export function isSongGraduated(
  pack: Pick<SongPackV1, 'segments'>,
  songProgress: SongProgressInput | undefined,
): boolean {
  const { completed, total } = countCompletedUniqueSegments(pack, songProgress);
  return total > 0 && completed >= total;
}
