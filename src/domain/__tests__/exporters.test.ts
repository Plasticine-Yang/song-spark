import { afterEach, describe, expect, it, vi } from 'vitest';
import recipeFixture from '../../../content/songs/recipe-fixture/pack.json';
import {
  buildExportGroups,
  downloadTextFile,
  exportToAnkiTsv,
  exportToMarkdown,
  type ExportSongGroup,
} from '../exporters';
import type { LyricLineV1, SongPackV1, TransferableExpressionV1 } from '../types';

const fixturePack = recipeFixture as SongPackV1;

const secondSongExpr: TransferableExpressionV1 = {
  id: 'expr-s2-1',
  jp: 'また明日\tね',
  reading: 'またあした\nね',
  romaji: 'mata ashita ne',
  meaningZh: '明天见\r\n啦',
  usageNote: '分别时的\t常用语',
  dailyExampleJp: 'じゃあ、\nまた明日ね。',
  dailyExampleReading: 'じゃあ、\tまたあしたね。',
  dailyExampleZh: '那明天\r见啦。',
  ttsFile: 'tts/expr-s2-1.m4a',
};

const secondSongLine: LyricLineV1 = {
  id: 's2-l1',
  startSec: 0,
  endSec: 4,
  naturalZh: '晚风\t轻轻吹',
  literalZh: '夜晚的风\r\n正在轻轻地\n吹',
  tokens: [
    { surface: '夜風\t', reading: 'よかぜ\t', romaji: 'yokaze', lemma: '夜風', pos: '名词', glossZh: '晚风' },
    { surface: 'が\n吹く', reading: 'が\nふく', romaji: 'ga fuku', lemma: '吹く', pos: '动词', glossZh: '吹' },
  ],
};

describe('exporters', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('builds export groups cleanly from loaded packs and collections', () => {
    const groups = buildExportGroups(
      ['recipe-fixture', 'unknown-song'],
      { 'recipe-fixture': fixturePack },
      null,
      {
        expressions: [
          {
            songId: 'recipe-fixture',
            segmentId: 'chorus-1',
            exprId: 'expr-tsukurou',
            savedAt: '2026-12-27T00:00:00.000Z',
          },
          {
            songId: 'recipe-fixture',
            segmentId: 'chorus-1',
            exprId: 'missing-expr',
            savedAt: '2026-12-27T00:00:00.000Z',
          },
          {
            songId: 'unknown-song',
            segmentId: 's1',
            exprId: 'e1',
            savedAt: '2026-12-27T00:00:00.000Z',
          },
        ],
        lines: [
          {
            songId: 'recipe-fixture',
            segmentId: 'chorus-1',
            lineId: 'c1-l1',
            savedAt: '2026-12-27T00:00:00.000Z',
          },
        ],
      },
    );

    expect(groups).toHaveLength(1);
    expect(groups[0].songId).toBe('recipe-fixture');
    expect(groups[0].title).toBe(fixturePack.title);
    expect(groups[0].artist).toBe(fixturePack.artist);
    expect(groups[0].expressions.map((e) => e.id)).toEqual(['expr-tsukurou']);
    expect(groups[0].lines.map((l) => l.id)).toEqual(['c1-l1']);
  });

  it('exports friendly markdown message when there are no saved items', () => {
    const md = exportToMarkdown([]);
    expect(md).toContain('# Song Spark 学习笔记');
    expect(md).toContain('暂无已收藏');

    expect(exportToAnkiTsv([])).toBe('');
  });

  it('exports multi-song markdown sections with all required expression and line fields', () => {
    const chorus = fixturePack.segments.find((s) => s.id === 'chorus-1')!;
    const expr = chorus.expressions[0];
    const line = chorus.lines[0];

    const groups: ExportSongGroup[] = [
      {
        songId: fixturePack.id,
        title: fixturePack.title,
        artist: fixturePack.artist,
        expressions: [expr],
        lines: [line],
      },
      {
        songId: 'second-song',
        title: '夜風のメロディ',
        artist: 'Test Artist',
        expressions: [secondSongExpr],
        lines: [secondSongLine],
      },
    ];

    const md = exportToMarkdown(groups);

    expect(md).toContain(`## ${fixturePack.title} — ${fixturePack.artist}`);
    expect(md).toContain('## 夜風のメロディ — Test Artist');

    // Expression fields
    expect(md).toContain('### 可迁移表达');
    expect(md).toContain(expr.jp);
    expect(md).toContain(expr.reading);
    expect(md).toContain(expr.romaji);
    expect(md).toContain(expr.meaningZh);
    expect(md).toContain(expr.usageNote);
    expect(md).toContain(expr.dailyExampleJp);
    expect(md).toContain(expr.dailyExampleZh);

    // Line fields
    expect(md).toContain('### 乐句');
    expect(md).toContain('ふたりの魔法作ろう');
    expect(md).toContain(line.naturalZh);
    expect(md).toContain(line.literalZh);
  });

  it('exports headerless 2-column Anki TSV with strictly one tab per line even with raw tabs and newlines', () => {
    const groups: ExportSongGroup[] = [
      {
        songId: 'second-song',
        title: '夜風のメロディ',
        artist: 'Test Artist',
        expressions: [secondSongExpr],
        lines: [secondSongLine],
      },
    ];

    const tsv = exportToAnkiTsv(groups);
    const lines = tsv.split('\n');

    expect(lines).toHaveLength(2);
    for (const row of lines) {
      expect(row).not.toContain('\r');
      const cols = row.split('\t');
      expect(cols).toHaveLength(2);
      expect(cols[0].length).toBeGreaterThan(0);
      expect(cols[1].length).toBeGreaterThan(0);
    }

    const [exprFront, exprBack] = lines[0].split('\t');
    expect(exprFront).toContain('また明日 ね');
    expect(exprFront).toContain('またあした<br>ね');
    expect(exprBack).toContain('明天见<br>啦');
    expect(exprBack).toContain('分别时的 常用语');
    expect(exprBack).toContain('じゃあ、<br>また明日ね。');
    expect(exprBack).toContain('那明天<br>见啦。');

    const [lineFront, lineBack] = lines[1].split('\t');
    expect(lineFront).toContain('夜風 が<br>吹く');
    expect(lineFront).toContain('よかぜ が<br>ふく');
    expect(lineBack).toContain('晚风 轻轻吹');
    expect(lineBack).toContain('夜晚的风<br>正在轻轻地<br>吹');

    // No header row
    expect(lines[0]).not.toMatch(/^Front\tBack/i);
  });

  it('triggers a Blob anchor download and cleans up object URL', () => {
    const createObjectURL = vi.fn(() => 'blob:mock-url');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL });

    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    downloadTextFile('song-spark-notes.md', '# Hello', 'text/markdown;charset=utf-8');

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
  });
});
