import type {
  LyricLineV1,
  ReadingAidLevel,
  SegmentV1,
  SongPackV1,
  TranslationMode,
} from './types';

export const READING_AID_LABELS: Record<ReadingAidLevel, string> = {
  starter: '起步档',
  intermediate: '进阶档',
  native: '原生档',
};

export interface ReadingAidVisibility {
  showFurigana: boolean;
  showRomaji: boolean;
}

export interface TranslationDisplay {
  text: string | null;
  label: string | null;
  revealedByPeek: boolean;
}

export function getSegmentProgressKey(segment: Pick<SegmentV1, 'id' | 'sharedProgressGroup'>): string {
  return segment.sharedProgressGroup ?? segment.id;
}

export function getDefaultSegment(
  pack: Pick<SongPackV1, 'segments' | 'defaultSegmentId'>,
): SegmentV1 {
  return pack.segments.find((seg) => seg.id === pack.defaultSegmentId) ?? pack.segments[0];
}

function segmentPriority(segment: SegmentV1, defaultSegmentId: string): number {
  const isDefault = segment.id === defaultSegmentId;
  if (segment.recommended && isDefault) return 0;
  if (segment.recommended) return 1;
  if (isDefault) return 2;
  return 3;
}

export function orderSegmentsForNavigation(
  segments: readonly SegmentV1[],
  defaultSegmentId: string,
): SegmentV1[] {
  return segments
    .map((segment, index) => ({ segment, index, priority: segmentPriority(segment, defaultSegmentId) }))
    .sort((a, b) => a.priority - b.priority || a.index - b.index)
    .map((item) => item.segment);
}

export function getReadingAidVisibility(
  level: ReadingAidLevel,
  isPeeked: boolean,
): ReadingAidVisibility {
  if (level === 'starter' || isPeeked) {
    return { showFurigana: true, showRomaji: true };
  }
  if (level === 'intermediate') {
    return { showFurigana: true, showRomaji: false };
  }
  return { showFurigana: false, showRomaji: false };
}

export function getTranslationDisplay(
  line: Pick<LyricLineV1, 'naturalZh' | 'literalZh'>,
  mode: TranslationMode,
  isPeeked: boolean,
): TranslationDisplay {
  if (mode === 'natural') {
    return { text: line.naturalZh, label: '自然意译', revealedByPeek: false };
  }
  if (mode === 'literal') {
    return { text: line.literalZh, label: '结构直译', revealedByPeek: false };
  }
  if (isPeeked) {
    return { text: line.literalZh, label: '结构直译（偷看）', revealedByPeek: true };
  }
  return { text: null, label: null, revealedByPeek: false };
}
