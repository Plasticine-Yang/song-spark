// Pure in-memory observable state for the throwaway UI prototype (no persistence).
import { RECIPE_SONG_PACK } from './data/recipe-song-pack.js';

export const VARIANTS = [
  { key: 'A', name: '分栏精学工作台' },
  { key: 'B', name: '沉浸单栏剧场' },
  { key: 'C', name: '闯关微课卡片流' },
];

export const STAGES = [
  { id: 'hear', num: 1, label: '听感入场' },
  { id: 'understand', num: 2, label: '精学拆解' },
  { id: 'recall', num: 3, label: '轻提取自测' },
  { id: 'sing', num: 4, label: '跟唱验收' },
];

export const READING_AIDS = [
  { id: 'starter', label: '起步档', desc: '汉字+假名+罗马音' },
  { id: 'intermediate', label: '进阶档', desc: '汉字+假名' },
  { id: 'native', label: '原生档', desc: '零注音' },
];

export const LISTENING_MODES = [
  { id: 'full', label: '原唱' },
  { id: 'vocal', label: '纯人声' },
  { id: 'guide', label: '微导唱' },
  { id: 'inst', label: '纯伴奏' },
];

export const RATES = [0.6, 0.75, 0.9, 1.0];

function readInitialVariant() {
  const param = new URLSearchParams(window.location.search).get('variant');
  if (param && ['A', 'B', 'C'].includes(param.toUpperCase())) return param.toUpperCase();
  return 'A';
}

const defaultSegment =
  RECIPE_SONG_PACK.segments.find((s) => s.id === RECIPE_SONG_PACK.defaultSegmentId) ||
  RECIPE_SONG_PACK.segments[0];

const listeners = new Set();

export const state = {
  variant: readInitialVariant(),
  viewMode: 'guided', // 'guided' | 'free'
  segmentId: defaultSegment.id,
  stage: 'hear', // 'hear' | 'understand' | 'recall' | 'sing'
  activeLineId: defaultSegment.lines[0].id,
  selectedTokenKey: null,
  readingAid: 'starter', // 'starter' | 'intermediate' | 'native'
  translationMode: 'natural', // 'natural' | 'literal' | 'hidden'
  peekedLineId: null,
  listeningMode: 'full', // 'full' | 'vocal' | 'guide' | 'inst'
  playbackRate: 1.0,
  loopMode: 'none', // 'none' | 'line' | 'segment'
  headphoneMode: true,
  recordingOffsetMs: 0,
  recallMode: 'choice', // 'choice' | 'flip'
  recallIndex: 0,
  recallAnswers: {}, // { [itemId]: { chosenIdx, correct } | { flipped: true } }
  collectedExprIds: new Set(),
  segmentChecklist: {}, // { [segId]: [bool, bool, bool] }
  completedSegments: {}, // { [segId]: { badge: string } }
  drawerOpen: false, // used by Variant B focus drawer
  drawerTab: 'breakdown', // 'breakdown' | 'expressions' | 'recall' | 'sing'
  modalSummaryOpen: false, // Song Takeaway card
  lastActionNote: '已就绪 · 推荐从副歌开始',
  // Audio runtime snapshot (mirrored for rendering)
  isPlaying: false,
  currentTime: defaultSegment.lines[0].startSec,
  duration: RECIPE_SONG_PACK.durationSec,
  isRecording: false,
  hasRecording: false,
  recordingDuration: 0,
  recordingForLineId: null,
  recordingPlaying: null, // null | 'original' | 'self' | 'compare'
  recordingError: null,
  ttsPlayingId: null,
};

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function emit(note) {
  if (typeof note === 'string') state.lastActionNote = note;
  for (const fn of listeners) fn(state);
}

export function setState(patch, note) {
  Object.assign(state, patch);
  emit(note);
}

export function getSegment(id = state.segmentId) {
  return RECIPE_SONG_PACK.segments.find((s) => s.id === id) || RECIPE_SONG_PACK.segments[0];
}

export function getAllLines() {
  return RECIPE_SONG_PACK.segments.flatMap((s) =>
    s.lines.map((line) => ({ ...line, segmentId: s.id, segmentTitle: s.title }))
  );
}

export function getLineById(lineId) {
  for (const seg of RECIPE_SONG_PACK.segments) {
    const found = seg.lines.find((l) => l.id === lineId);
    if (found) return { line: found, segment: seg };
  }
  const seg = getSegment();
  return { line: seg.lines[0], segment: seg };
}

export function getChecklist(segId = state.segmentId) {
  if (!state.segmentChecklist[segId]) {
    state.segmentChecklist[segId] = [false, false, false];
  }
  return state.segmentChecklist[segId];
}

export function computeChallengeBadge() {
  const aidLabel = state.readingAid === 'native' ? '零注音' : state.readingAid === 'intermediate' ? '去罗马音' : '起步档';
  const modeLabel = LISTENING_MODES.find((m) => m.id === state.listeningMode)?.label || '原唱';
  return `${aidLabel} · ${modeLabel}通关`;
}
