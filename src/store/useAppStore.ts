import { create } from 'zustand';
import { loadSongIndex, loadSongPackByPath, SongDataError } from '../domain/catalogLoader';
import {
  clampRecordingOffsetMs,
  createDefaultPersistedState,
  loadPersistedState,
  savePersistedState,
  STORAGE_VERSION,
} from '../domain/persistence';
import type {
  LearningStage,
  PersistedStateV1,
  ReadingAidLevel,
  SavedExpressionRef,
  SavedLineRef,
  SegmentProgressV1,
  SongIndexV1,
  SongPackV1,
  StudyViewMode,
  TranslationMode,
  ValidationIssue,
} from '../domain/types';

export type AppRoute = { name: 'catalog' } | { name: 'study'; songId: string };

export interface LoadErrorState {
  kind: 'index' | 'pack' | 'network' | 'not-found';
  message: string;
  issues: ValidationIssue[];
}

export interface AppState {
  route: AppRoute;
  songIndex: SongIndexV1 | null;
  loadedPacks: Record<string, SongPackV1>;
  loadingCatalog: boolean;
  loadingSongId: string | null;
  loadError: LoadErrorState | null;

  activeSegmentId: string | null;
  activeLineId: string | null;
  stage: LearningStage;
  viewMode: StudyViewMode;
  selectedTokenKey: string | null;
  peekedLineIds: string[];

  readingAid: ReadingAidLevel;
  translationMode: TranslationMode;
  headphoneMode: boolean;
  recordingOffsetMs: number;

  progress: PersistedStateV1['progress'];
  collections: PersistedStateV1['collections'];
  collectionDrawerOpen: boolean;
  takeawayModalOpen: boolean;

  setRouteFromHash: (hash: string) => void;
  openSong: (songId: string) => void;
  goToCatalog: () => void;
  loadCatalog: () => Promise<SongIndexV1 | null>;
  loadSongPack: (songId: string) => Promise<SongPackV1 | null>;
  clearLoadError: () => void;

  setActiveSegmentId: (segmentId: string | null) => void;
  setActiveLineId: (lineId: string | null) => void;
  setStage: (stage: LearningStage) => void;
  setViewMode: (mode: StudyViewMode) => void;
  setSelectedTokenKey: (key: string | null) => void;
  togglePeekLine: (lineId: string) => void;
  clearPeeks: () => void;

  setReadingAid: (level: ReadingAidLevel) => void;
  setTranslationMode: (mode: TranslationMode) => void;
  setHeadphoneMode: (enabled: boolean) => void;
  setRecordingOffsetMs: (offsetMs: number) => void;

  setCollectionDrawerOpen: (open: boolean) => void;
  setTakeawayModalOpen: (open: boolean) => void;

  toggleChecklistItem: (songId: string, progressKey: string, index: 0 | 1 | 2) => void;
  completeSegment: (songId: string, progressKey: string, badge?: string) => void;
  toggleSavedExpression: (ref: Omit<SavedExpressionRef, 'savedAt'>) => void;
  toggleSavedLine: (ref: Omit<SavedLineRef, 'savedAt'>) => void;
  hydratePersistedState: (state: PersistedStateV1) => void;
}

export function parseHashRoute(hash: string): AppRoute {
  const match = hash.match(/^#\/song\/([^/?#]+)$/);
  if (match) {
    try {
      return { name: 'study', songId: decodeURIComponent(match[1]) };
    } catch {
      return { name: 'catalog' };
    }
  }
  return { name: 'catalog' };
}

export function routeToHash(route: AppRoute): string {
  if (route.name === 'study') {
    return `#/song/${encodeURIComponent(route.songId)}`;
  }
  return '#/';
}

function emptySegmentProgress(): SegmentProgressV1 {
  return {
    checklist: [false, false, false],
  };
}

function toLoadError(err: unknown): LoadErrorState {
  if (err instanceof SongDataError) {
    return { kind: err.kind, message: err.message, issues: err.issues };
  }
  return {
    kind: 'network',
    message: err instanceof Error ? err.message : '加载失败，请稍后重试。',
    issues: [],
  };
}

export function getSegmentProgressKey(segment: { id: string; sharedProgressGroup?: string }): string {
  return segment.sharedProgressGroup ?? segment.id;
}

export function countCompletedSegments(
  songId: string,
  pack: SongPackV1 | undefined,
  totalFromIndex: number,
  progress: PersistedStateV1['progress'],
): { completed: number; total: number } {
  const songProgress = progress[songId]?.segments;
  if (!pack) {
    return { completed: 0, total: totalFromIndex };
  }
  let completed = 0;
  for (const segment of pack.segments) {
    const key = getSegmentProgressKey(segment);
    if (songProgress?.[key]?.completedAt) {
      completed += 1;
    }
  }
  return { completed, total: pack.segments.length };
}

const initialPersisted =
  typeof window !== 'undefined' ? loadPersistedState() : createDefaultPersistedState();

export const useAppStore = create<AppState>((set, get) => ({
  route: typeof window !== 'undefined' ? parseHashRoute(window.location.hash) : { name: 'catalog' },
  songIndex: null,
  loadedPacks: {},
  loadingCatalog: false,
  loadingSongId: null,
  loadError: null,

  activeSegmentId: null,
  activeLineId: null,
  stage: 'hear',
  viewMode: 'guided',
  selectedTokenKey: null,
  peekedLineIds: [],

  readingAid: initialPersisted.preferences.readingAid,
  translationMode: initialPersisted.preferences.translationMode,
  headphoneMode: initialPersisted.preferences.headphoneMode,
  recordingOffsetMs: initialPersisted.preferences.recordingOffsetMs,

  progress: initialPersisted.progress,
  collections: initialPersisted.collections,
  collectionDrawerOpen: false,
  takeawayModalOpen: false,

  setRouteFromHash: (hash) => {
    const next = parseHashRoute(hash);
    const current = get().route;
    const sameRoute =
      current.name === next.name &&
      (current.name === 'catalog' || (next.name === 'study' && current.songId === next.songId));
    if (sameRoute) {
      return;
    }
    set({ route: next, loadError: null, selectedTokenKey: null, peekedLineIds: [] });
  },

  openSong: (songId) => {
    const route: AppRoute = { name: 'study', songId };
    if (typeof window !== 'undefined') {
      const targetHash = routeToHash(route);
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
    }
    const existing = get().loadedPacks[songId];
    const defaultSeg = existing
      ? existing.segments.find((s) => s.id === existing.defaultSegmentId) ?? existing.segments[0]
      : undefined;
    set({
      route,
      loadError: null,
      activeSegmentId: defaultSeg?.id ?? null,
      activeLineId: defaultSeg?.lines[0]?.id ?? null,
      stage: 'hear',
      viewMode: 'guided',
      selectedTokenKey: null,
      peekedLineIds: [],
    });
  },

  goToCatalog: () => {
    const route: AppRoute = { name: 'catalog' };
    if (typeof window !== 'undefined' && window.location.hash !== '#/') {
      window.location.hash = '#/';
    }
    set({
      route,
      loadError: null,
      takeawayModalOpen: false,
      selectedTokenKey: null,
      peekedLineIds: [],
    });
  },

  loadCatalog: async () => {
    set({ loadingCatalog: true, loadError: null });
    try {
      const index = await loadSongIndex();
      set({ songIndex: index, loadingCatalog: false });
      return index;
    } catch (err) {
      set({ loadingCatalog: false, loadError: toLoadError(err) });
      return null;
    }
  },

  loadSongPack: async (songId) => {
    const cached = get().loadedPacks[songId];
    if (cached) {
      const currentActive = get().activeSegmentId;
      const belongs = currentActive && cached.segments.some((s) => s.id === currentActive);
      if (!belongs) {
        const defaultSeg =
          cached.segments.find((s) => s.id === cached.defaultSegmentId) ?? cached.segments[0];
        set({
          activeSegmentId: defaultSeg?.id ?? null,
          activeLineId: defaultSeg?.lines[0]?.id ?? null,
        });
      }
      return cached;
    }

    const currentRoute = get().route;
    const isCurrentStudySong = currentRoute.name === 'study' && currentRoute.songId === songId;
    set(isCurrentStudySong ? { loadingSongId: songId, loadError: null } : { loadingSongId: songId });
    try {
      let index = get().songIndex;
      if (!index) {
        index = await get().loadCatalog();
        if (!index) {
          set({ loadingSongId: null });
          return null;
        }
      }
      const entry = index.songs.find((s) => s.id === songId);
      if (!entry) {
        set(
          isCurrentStudySong
            ? {
                loadingSongId: null,
                loadError: {
                  kind: 'not-found',
                  message: `曲库中未找到歌曲：${songId}`,
                  issues: [],
                },
              }
            : { loadingSongId: null },
        );
        return null;
      }

      const pack = await loadSongPackByPath(entry.packPath);
      const defaultSeg =
        pack.segments.find((s) => s.id === pack.defaultSegmentId) ?? pack.segments[0];
      set((state) => {
        const nextLoaded = { ...state.loadedPacks, [songId]: pack };
        if (state.route.name === 'study' && state.route.songId === songId) {
          return {
            loadedPacks: nextLoaded,
            loadingSongId: null,
            loadError: null,
            activeSegmentId: defaultSeg?.id ?? null,
            activeLineId: defaultSeg?.lines[0]?.id ?? null,
            stage: 'hear',
            viewMode: 'guided',
            selectedTokenKey: null,
            peekedLineIds: [],
          };
        }
        return {
          loadedPacks: nextLoaded,
          loadingSongId: null,
        };
      });
      return pack;
    } catch (err) {
      set(
        isCurrentStudySong
          ? { loadingSongId: null, loadError: toLoadError(err) }
          : { loadingSongId: null },
      );
      return null;
    }
  },

  clearLoadError: () => set({ loadError: null }),

  setActiveSegmentId: (segmentId) => {
    set({ activeSegmentId: segmentId, selectedTokenKey: null, peekedLineIds: [] });
  },

  setActiveLineId: (lineId) => set({ activeLineId: lineId, selectedTokenKey: null }),

  setStage: (stage) => set({ stage, selectedTokenKey: null }),

  setViewMode: (viewMode) => set({ viewMode, selectedTokenKey: null }),

  setSelectedTokenKey: (selectedTokenKey) => set({ selectedTokenKey }),

  togglePeekLine: (lineId) =>
    set((state) => {
      const exists = state.peekedLineIds.includes(lineId);
      return {
        peekedLineIds: exists
          ? state.peekedLineIds.filter((id) => id !== lineId)
          : [...state.peekedLineIds, lineId],
      };
    }),

  clearPeeks: () => set({ peekedLineIds: [] }),

  setReadingAid: (readingAid) => set({ readingAid, peekedLineIds: [] }),

  setTranslationMode: (translationMode) => set({ translationMode, peekedLineIds: [] }),

  setHeadphoneMode: (headphoneMode) => set({ headphoneMode }),

  setRecordingOffsetMs: (offsetMs) =>
    set({ recordingOffsetMs: Math.max(-500, Math.min(500, Math.round(offsetMs))) }),

  setCollectionDrawerOpen: (collectionDrawerOpen) => set({ collectionDrawerOpen }),

  setTakeawayModalOpen: (takeawayModalOpen) => set({ takeawayModalOpen }),

  toggleChecklistItem: (songId, progressKey, index) =>
    set((state) => {
      const song = state.progress[songId] ?? { segments: {} };
      const seg = song.segments[progressKey] ?? emptySegmentProgress();
      const checklist: [boolean, boolean, boolean] = [...seg.checklist];
      checklist[index] = !checklist[index];
      return {
        progress: {
          ...state.progress,
          [songId]: {
            segments: {
              ...song.segments,
              [progressKey]: { ...seg, checklist },
            },
          },
        },
      };
    }),

  completeSegment: (songId, progressKey, badge) =>
    set((state) => {
      const song = state.progress[songId] ?? { segments: {} };
      const seg = song.segments[progressKey] ?? emptySegmentProgress();
      return {
        progress: {
          ...state.progress,
          [songId]: {
            segments: {
              ...song.segments,
              [progressKey]: {
                ...seg,
                checklist: [true, true, true],
                completedAt: new Date().toISOString(),
                highestBadge: badge ?? seg.highestBadge,
              },
            },
          },
        },
      };
    }),

  toggleSavedExpression: (ref) =>
    set((state) => {
      const idx = state.collections.expressions.findIndex(
        (item) =>
          item.songId === ref.songId &&
          item.segmentId === ref.segmentId &&
          item.exprId === ref.exprId,
      );
      const next =
        idx >= 0
          ? state.collections.expressions.filter((_, i) => i !== idx)
          : [...state.collections.expressions, { ...ref, savedAt: new Date().toISOString() }];
      return {
        collections: {
          ...state.collections,
          expressions: next,
        },
      };
    }),

  toggleSavedLine: (ref) =>
    set((state) => {
      const idx = state.collections.lines.findIndex(
        (item) =>
          item.songId === ref.songId &&
          item.segmentId === ref.segmentId &&
          item.lineId === ref.lineId,
      );
      const next =
        idx >= 0
          ? state.collections.lines.filter((_, i) => i !== idx)
          : [...state.collections.lines, { ...ref, savedAt: new Date().toISOString() }];
      return {
        collections: {
          ...state.collections,
          lines: next,
        },
      };
    }),

  hydratePersistedState: (persisted) =>
    set({
      readingAid: persisted.preferences.readingAid,
      translationMode: persisted.preferences.translationMode,
      headphoneMode: persisted.preferences.headphoneMode,
      recordingOffsetMs: clampRecordingOffsetMs(persisted.preferences.recordingOffsetMs),
      progress: persisted.progress,
      collections: persisted.collections,
    }),
}));

if (typeof window !== 'undefined') {
  useAppStore.subscribe((state, prevState) => {
    const changed =
      state.readingAid !== prevState.readingAid ||
      state.translationMode !== prevState.translationMode ||
      state.headphoneMode !== prevState.headphoneMode ||
      state.recordingOffsetMs !== prevState.recordingOffsetMs ||
      state.progress !== prevState.progress ||
      state.collections !== prevState.collections;

    if (!changed) {
      return;
    }

    savePersistedState({
      storageVersion: STORAGE_VERSION,
      preferences: {
        readingAid: state.readingAid,
        translationMode: state.translationMode,
        headphoneMode: state.headphoneMode,
        recordingOffsetMs: state.recordingOffsetMs,
      },
      progress: state.progress,
      collections: state.collections,
    });
  });
}
