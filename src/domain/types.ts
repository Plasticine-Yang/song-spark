export type TargetLanguage = 'ja';

export type ListeningMode = 'full' | 'vocal' | 'guide' | 'inst';

export type ReadingAidLevel = 'starter' | 'intermediate' | 'native';

export type TranslationMode = 'natural' | 'literal' | 'hidden';

export type LearningStage = 'hear' | 'breakdown' | 'recall' | 'sing';

export type StudyViewMode = 'guided' | 'free';

export type LoopMode = 'sequence' | 'line' | 'segment' | 'ab';

export type RecallItemType = 'choice' | 'flip';

export interface SongIndexEntryV1 {
  id: string;
  packPath: string;
  title: string;
  artist: string;
  targetLang: TargetLanguage;
  levelHint: string;
  durationSec: number;
  estimatedMinutes: number;
  segmentCount: number;
}

export interface SongIndexV1 {
  schemaVersion: 1;
  songs: SongIndexEntryV1[];
}

export interface SongMediaV1 {
  releaseTag: string;
  archiveFile: string;
  sha256: string;
  vocalFile: string;
  instFile: string;
}

export interface LyricNoteV1 {
  tag:
    | '当て字/义训'
    | '省略助词'
    | '口语缩约'
    | '动词变形'
    | '助词用法'
    | '歌词修辞'
    | '语体提示'
    | '外来语'
    | '重复强化'
    | string;
  text: string;
}

export interface JaTokenV1 {
  surface: string;
  reading: string;
  romaji: string;
  lemma: string;
  pos: string;
  glossZh: string;
  conjugation?: string;
  highlight?: boolean;
  atejiNote?: string;
  startSec?: number;
  endSec?: number;
}

export interface LyricLineV1 {
  id: string;
  startSec: number;
  endSec: number;
  naturalZh: string;
  literalZh: string;
  lyricNotes?: LyricNoteV1[];
  tokens: JaTokenV1[];
}

export interface TransferableExpressionV1 {
  id: string;
  jp: string;
  reading: string;
  romaji: string;
  meaningZh: string;
  usageNote: string;
  dailyExampleJp: string;
  dailyExampleReading: string;
  dailyExampleZh: string;
  ttsFile: string;
}

export interface RecallOptionV1 {
  label: string;
  reading: string;
  isCorrect: boolean;
}

export interface RecallItemV1 {
  id: string;
  lineId: string;
  type: RecallItemType;
  promptJpWithBlank: string;
  targetSurface: string;
  targetReading: string;
  targetMeaningZh: string;
  options: RecallOptionV1[];
}

export interface SegmentV1 {
  id: string;
  shortLabel: string;
  title: string;
  desc: string;
  recommended?: boolean;
  sharedProgressGroup?: string;
  startSec: number;
  endSec: number;
  lines: LyricLineV1[];
  expressions: TransferableExpressionV1[];
  recallItems: RecallItemV1[];
}

export interface SongPackV1 {
  schemaVersion: 1;
  id: string;
  targetLang: TargetLanguage;
  title: string;
  artist: string;
  subtitle?: string;
  levelHint: string;
  durationSec: number;
  defaultSegmentId: string;
  media: SongMediaV1;
  segments: SegmentV1[];
}

export interface SegmentProgressV1 {
  checklist: [boolean, boolean, boolean];
  completedAt?: string;
  highestBadge?: string;
}

export interface SavedExpressionRef {
  songId: string;
  segmentId: string;
  exprId: string;
  savedAt: string;
}

export interface SavedLineRef {
  songId: string;
  segmentId: string;
  lineId: string;
  savedAt: string;
}

export interface PersistedStateV1 {
  storageVersion: 1;
  preferences: {
    readingAid: ReadingAidLevel;
    translationMode: TranslationMode;
    headphoneMode: boolean;
    recordingOffsetMs: number;
  };
  progress: Record<
    string,
    {
      segments: Record<string, SegmentProgressV1>;
    }
  >;
  collections: {
    expressions: SavedExpressionRef[];
    lines: SavedLineRef[];
  };
}

export interface ValidationIssue {
  path: string;
  message: string;
}

export type ValidationResult<T> =
  | { ok: true; data: T; errors: [] }
  | { ok: false; errors: ValidationIssue[] };
