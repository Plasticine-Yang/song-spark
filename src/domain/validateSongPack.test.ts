import { describe, expect, it } from 'vitest';
import indexFixture from '../test/fixtures/index-fixture.json';
import recipeFixture from '../test/fixtures/recipe-fixture-pack.json';
import prodIndex from '../../content/songs/index.json';
import recipeProdPack from '../../content/songs/recipe-tatsuro-yamashita/pack.json';
import { validateSongIndex, validateSongPack } from './validateSongPack';
import type { SongIndexV1, SongPackV1 } from './types';

function makeValidIndex(): SongIndexV1 {
  return {
    schemaVersion: 1,
    songs: [
      {
        id: 'sample-song',
        packPath: 'content/songs/sample-song/pack.json',
        title: 'サンプル曲',
        artist: 'テスト歌手',
        targetLang: 'ja',
        levelHint: 'N5–N4 · 抒情中慢板',
        durationSec: 20,
        estimatedMinutes: 6,
        segmentCount: 1,
      },
    ],
  };
}

function makeValidPack(): SongPackV1 {
  return {
    schemaVersion: 1,
    id: 'sample-song',
    targetLang: 'ja',
    title: 'サンプル曲',
    artist: 'テスト歌手',
    levelHint: 'N5–N4 · 抒情中慢板',
    durationSec: 20,
    defaultSegmentId: 'chorus-1',
    media: {
      releaseTag: 'song-media',
      archiveFile: 'sample-song.tar.gz',
      sha256: 'a'.repeat(64),
      vocalFile: 'vocal.m4a',
      instFile: 'inst.m4a',
    },
    segments: [
      {
        id: 'chorus-1',
        shortLabel: '副歌',
        title: '副歌 1',
        desc: '核心副歌乐段',
        recommended: true,
        sharedProgressGroup: 'chorus',
        startSec: 0,
        endSec: 20,
        lines: [
          {
            id: 'line-1',
            startSec: 0,
            endSec: 10,
            naturalZh: '一起走在晨光里',
            literalZh: '和[你]在晨光中一起走',
            lyricNotes: [{ tag: '省略助词', text: '口语中省略了宾格/伴随助词。' }],
            tokens: [
              {
                surface: '朝',
                reading: 'あさ',
                romaji: 'asa',
                lemma: '朝',
                pos: '名词',
                glossZh: '早晨',
                startSec: 0.5,
                endSec: 2.0,
              },
              {
                surface: '歩こう',
                reading: 'あるこう',
                romaji: 'arukō',
                lemma: '歩く',
                pos: '动词',
                glossZh: '一起走吧',
                conjugation: '意志形',
                highlight: true,
              },
            ],
          },
          {
            id: 'line-2',
            startSec: 10,
            endSec: 20,
            naturalZh: '唱出心里的歌',
            literalZh: '把心里的歌唱出来',
            tokens: [
              {
                surface: '歌おう',
                reading: 'うたおう',
                romaji: 'utaō',
                lemma: '歌う',
                pos: '动词',
                glossZh: '一起唱吧',
              },
            ],
          },
        ],
        expressions: [
          {
            id: 'expr-1',
            jp: '一緒に歩こう',
            reading: 'いっしょにあるこう',
            romaji: 'issho ni arukō',
            meaningZh: '一起走吧',
            usageNote: '日常邀约高频表达。',
            dailyExampleJp: '駅まで一緒に歩こう。',
            dailyExampleReading: 'えきまでいっしょにあるこう。',
            dailyExampleZh: '一起走到车站吧。',
            ttsFile: 'tts/expr-1.m4a',
          },
        ],
        recallItems: [
          {
            id: 'rec-1',
            lineId: 'line-1',
            type: 'choice',
            promptJpWithBlank: '朝、一緒に＿＿',
            targetSurface: '歩こう',
            targetReading: 'あるこう',
            targetMeaningZh: '一起走吧',
            options: [
              { label: '歩こう', reading: 'あるこう', isCorrect: true },
              { label: '歌おう', reading: 'うたおう', isCorrect: false },
            ],
          },
        ],
      },
    ],
  };
}

describe('validateSongIndex', () => {
  it('accepts a valid SongIndexV1 object', () => {
    const res = validateSongIndex(makeValidIndex());
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.songs).toHaveLength(1);
      expect(res.errors).toEqual([]);
    }
  });

  it('rejects invalid schemaVersion values', () => {
    for (const version of [undefined, 2, '1', 0]) {
      const bad = { ...makeValidIndex(), schemaVersion: version };
      const res = validateSongIndex(bad);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors.some((e) => e.path === 'schemaVersion')).toBe(true);
      }
    }
  });

  it('rejects duplicate song ids and unsafe packPath values', () => {
    const index = makeValidIndex();
    index.songs.push({ ...index.songs[0], packPath: '../secret/pack.json' });
    const res = validateSongIndex(index);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.path.includes('id'))).toBe(true);
      expect(res.errors.some((e) => e.path.includes('packPath'))).toBe(true);
    }

    const abs = makeValidIndex();
    abs.songs[0].packPath = '/content/songs/sample-song/pack.json';
    expect(validateSongIndex(abs).ok).toBe(false);
  });

  it('rejects missing required fields and non-positive numeric metadata', () => {
    const index = makeValidIndex();
    index.songs[0].title = '';
    index.songs[0].estimatedMinutes = 0;
    index.songs[0].segmentCount = 1.5;
    index.songs[0].durationSec = -1;
    const res = validateSongIndex(index);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.path.includes('title'))).toBe(true);
      expect(res.errors.some((e) => e.path.includes('estimatedMinutes'))).toBe(true);
      expect(res.errors.some((e) => e.path.includes('segmentCount'))).toBe(true);
      expect(res.errors.some((e) => e.path.includes('durationSec'))).toBe(true);
    }
  });
});

describe('validateSongPack', () => {
  it('accepts a valid SongPackV1 fixture', () => {
    const res = validateSongPack(makeValidPack());
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.id).toBe('sample-song');
      expect(res.errors).toEqual([]);
    }
  });

  it('rejects invalid schemaVersion and missing required top-level fields', () => {
    const bad = { ...makeValidPack(), schemaVersion: 2, title: '', artist: '' };
    const res = validateSongPack(bad);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.path === 'schemaVersion')).toBe(true);
      expect(res.errors.some((e) => e.path === 'title')).toBe(true);
      expect(res.errors.some((e) => e.path === 'artist')).toBe(true);
    }
  });

  it('rejects broken defaultSegmentId and duplicate segment ids', () => {
    const pack = makeValidPack();
    pack.defaultSegmentId = 'missing-seg';
    pack.segments.push({ ...pack.segments[0] });
    const res = validateSongPack(pack);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.path === 'defaultSegmentId')).toBe(true);
      expect(res.errors.some((e) => e.path.includes('segments[1].id'))).toBe(true);
    }
  });

  it('rejects invalid media sha256 and path traversal in media / ttsFile', () => {
    const pack = makeValidPack();
    pack.media.sha256 = 'not-a-sha';
    pack.media.vocalFile = '../vocal.m4a';
    pack.media.instFile = '/abs/inst.m4a';
    pack.media.archiveFile = 'dir\\file.tar.gz';
    pack.segments[0].expressions[0].ttsFile = '../../evil.m4a';
    const res = validateSongPack(pack);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.path === 'media.sha256')).toBe(true);
      expect(res.errors.some((e) => e.path === 'media.vocalFile')).toBe(true);
      expect(res.errors.some((e) => e.path === 'media.instFile')).toBe(true);
      expect(res.errors.some((e) => e.path === 'media.archiveFile')).toBe(true);
      expect(res.errors.some((e) => e.path.includes('ttsFile'))).toBe(true);
    }
  });

  it('rejects inverted or out-of-bounds segment and line timelines', () => {
    const pack = makeValidPack();
    pack.segments[0].startSec = -1;
    pack.segments[0].endSec = 25;
    pack.segments[0].lines[0].startSec = 12;
    pack.segments[0].lines[0].endSec = 10;
    pack.segments[0].lines[1].startSec = 5;
    pack.segments[0].lines[1].endSec = 30;
    const res = validateSongPack(pack);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.path === 'segments[0].startSec')).toBe(true);
      expect(res.errors.some((e) => e.path === 'segments[0].endSec')).toBe(true);
      expect(res.errors.some((e) => e.path.includes('lines[0].endSec'))).toBe(true);
      expect(res.errors.some((e) => e.path.includes('lines[1].startSec'))).toBe(true);
      expect(res.errors.some((e) => e.path.includes('lines[1].endSec'))).toBe(true);
    }
  });

  it('rejects empty naturalZh, literalZh, tokens[], and inverted optional token timing', () => {
    const pack = makeValidPack();
    pack.segments[0].lines[0].naturalZh = '   ';
    pack.segments[0].lines[0].literalZh = '';
    pack.segments[0].lines[0].tokens[0].startSec = 5;
    pack.segments[0].lines[0].tokens[0].endSec = 2;
    pack.segments[0].lines[1].tokens = [];
    const res = validateSongPack(pack);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.path.includes('lines[0].naturalZh'))).toBe(true);
      expect(res.errors.some((e) => e.path.includes('lines[0].literalZh'))).toBe(true);
      expect(res.errors.some((e) => e.path.includes('tokens[0].endSec'))).toBe(true);
      expect(res.errors.some((e) => e.path.includes('lines[1].tokens'))).toBe(true);
    }
  });

  it('rejects invalid recallItems (unknown lineId, invalid type, <2 options, no isCorrect)', () => {
    const pack = makeValidPack();
    pack.segments[0].recallItems = [
      {
        id: 'bad-1',
        lineId: 'does-not-exist',
        type: 'typing' as 'choice',
        promptJpWithBlank: '＿＿',
        targetSurface: '歩こう',
        targetReading: 'あるこう',
        targetMeaningZh: '一起走吧',
        options: [{ label: '歩こう', reading: 'あるこう', isCorrect: false }],
      },
    ];
    const res = validateSongPack(pack);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.path.includes('recallItems[0].lineId'))).toBe(true);
      expect(res.errors.some((e) => e.path.includes('recallItems[0].type'))).toBe(true);
      expect(res.errors.some((e) => e.path.includes('recallItems[0].options'))).toBe(true);
    }
  });

  it('rejects recallItems referencing a lineId from a different segment', () => {
    const pack = makeValidPack();
    pack.durationSec = 40;
    pack.segments.push({
      ...pack.segments[0],
      id: 'verse-2',
      shortLabel: '主歌',
      title: '主歌 2',
      startSec: 20,
      endSec: 40,
      lines: [
        {
          id: 'line-other',
          startSec: 20,
          endSec: 30,
          naturalZh: '晚风吹过',
          literalZh: '晚风吹过',
          tokens: [
            {
              surface: '風',
              reading: 'かぜ',
              romaji: 'kaze',
              lemma: '風',
              pos: '名词',
              glossZh: '风',
            },
          ],
        },
      ],
      expressions: [],
      recallItems: [
        {
          id: 'rec-cross',
          lineId: 'line-1',
          type: 'flip',
          promptJpWithBlank: '＿＿',
          targetSurface: '歩こう',
          targetReading: 'あるこう',
          targetMeaningZh: '一起走吧',
          options: [
            { label: '歩こう', reading: 'あるこう', isCorrect: true },
            { label: '風', reading: 'かぜ', isCorrect: false },
          ],
        },
      ],
    });
    const res = validateSongPack(pack);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.path === 'segments[1].recallItems[0].lineId')).toBe(true);
    }
  });

  it('validates the repository fixture index.json and recipe-fixture/pack.json', () => {
    const idxRes = validateSongIndex(indexFixture);
    expect(idxRes.ok).toBe(true);

    const packRes = validateSongPack(recipeFixture);
    expect(packRes.ok).toBe(true);

    if (idxRes.ok && packRes.ok) {
      const entry = idxRes.data.songs.find((s) => s.id === packRes.data.id);
      expect(entry).toBeDefined();
      expect(entry?.segmentCount).toBe(packRes.data.segments.length);
      expect(entry?.durationSec).toBe(packRes.data.durationSec);
      expect(packRes.data.segments[0].id).toBe('verse-1');
      expect(packRes.data.defaultSegmentId).toBe('chorus-1');
    }
  });

  it('validates the production index.json and recipe-tatsuro-yamashita/pack.json', () => {
    const idxRes = validateSongIndex(prodIndex);
    expect(idxRes.ok).toBe(true);

    const packRes = validateSongPack(recipeProdPack);
    expect(packRes.ok).toBe(true);

    if (idxRes.ok && packRes.ok) {
      const entry = idxRes.data.songs.find((s) => s.id === packRes.data.id);
      expect(entry).toBeDefined();
      expect(entry?.segmentCount).toBe(packRes.data.segments.length);
      expect(entry?.durationSec).toBe(packRes.data.durationSec);
      expect(packRes.data.defaultSegmentId).toBe('chorus');
    }
  });
});
