import type {
  LyricLineV1,
  PersistedStateV1,
  SongIndexV1,
  SongPackV1,
  TransferableExpressionV1,
} from './types';

export interface ExportSongGroup {
  songId: string;
  title: string;
  artist: string;
  expressions: TransferableExpressionV1[];
  lines: LyricLineV1[];
}

export function getLineSurfaceText(line: Pick<LyricLineV1, 'tokens'>): string {
  return line.tokens.map((token) => token.surface).join('');
}

export function getLineReadingText(line: Pick<LyricLineV1, 'tokens'>): string {
  return line.tokens.map((token) => token.reading).join('');
}

export function buildExportGroups(
  songIds: readonly string[],
  loadedPacks: Record<string, SongPackV1>,
  songIndex: SongIndexV1 | null,
  collections: PersistedStateV1['collections'],
): ExportSongGroup[] {
  const uniqueSongIds = Array.from(new Set(songIds));
  const groups: ExportSongGroup[] = [];

  for (const songId of uniqueSongIds) {
    const pack = loadedPacks[songId];
    if (!pack) {
      continue;
    }
    const indexEntry = songIndex?.songs.find((song) => song.id === songId);
    const title = pack.title || indexEntry?.title || songId;
    const artist = pack.artist || indexEntry?.artist || '';

    const seenExprIds = new Set<string>();
    const expressions: TransferableExpressionV1[] = [];
    for (const ref of collections.expressions) {
      if (ref.songId !== songId || seenExprIds.has(ref.exprId)) {
        continue;
      }
      const segment = pack.segments.find((seg) => seg.id === ref.segmentId);
      const expr = segment?.expressions.find((item) => item.id === ref.exprId);
      if (expr) {
        seenExprIds.add(ref.exprId);
        expressions.push(expr);
      }
    }

    const seenLineIds = new Set<string>();
    const lines: LyricLineV1[] = [];
    for (const ref of collections.lines) {
      if (ref.songId !== songId || seenLineIds.has(ref.lineId)) {
        continue;
      }
      const segment = pack.segments.find((seg) => seg.id === ref.segmentId);
      const line = segment?.lines.find((item) => item.id === ref.lineId);
      if (line) {
        seenLineIds.add(ref.lineId);
        lines.push(line);
      }
    }

    if (expressions.length > 0 || lines.length > 0) {
      groups.push({
        songId,
        title,
        artist,
        expressions,
        lines,
      });
    }
  }

  return groups;
}

export function exportToMarkdown(groups: readonly ExportSongGroup[]): string {
  const sections: string[] = ['# Song Spark 学习笔记'];
  const nonEmptyGroups = groups.filter(
    (group) => group.expressions.length > 0 || group.lines.length > 0,
  );

  if (nonEmptyGroups.length === 0) {
    sections.push('', '暂无已收藏的可迁移表达或乐句。');
    return sections.join('\n');
  }

  for (const group of nonEmptyGroups) {
    const heading = group.artist ? `## ${group.title} — ${group.artist}` : `## ${group.title}`;
    sections.push('', heading);

    if (group.expressions.length > 0) {
      sections.push('', '### 可迁移表达');
      for (const expr of group.expressions) {
        sections.push(
          '',
          `- **${expr.jp}**（${expr.reading} · ${expr.romaji}）`,
          `  - 中文含义：${expr.meaningZh}`,
          `  - 用法提示：${expr.usageNote}`,
          `  - 日常例句：${expr.dailyExampleJp}（${expr.dailyExampleReading}）`,
          `  - 例句译文：${expr.dailyExampleZh}`,
        );
      }
    }

    if (group.lines.length > 0) {
      sections.push('', '### 乐句');
      for (const line of group.lines) {
        const surfaceText = getLineSurfaceText(line);
        sections.push(
          '',
          `- **${surfaceText}**`,
          `  - 自然意译：${line.naturalZh}`,
          `  - 结构直译：${line.literalZh}`,
        );
      }
    }
  }

  return `${sections.join('\n')}\n`;
}

function sanitizeTsvCell(value: string): string {
  return value.replace(/\r\n|\r|\n/g, '<br>').replace(/\t/g, ' ');
}

export function exportToAnkiTsv(groups: readonly ExportSongGroup[]): string {
  const rows: string[] = [];

  for (const group of groups) {
    for (const expr of group.expressions) {
      const front = `${sanitizeTsvCell(expr.jp)}<br>${sanitizeTsvCell(expr.reading)}`;
      const back = [
        sanitizeTsvCell(expr.meaningZh),
        `用法：${sanitizeTsvCell(expr.usageNote)}`,
        `例句：${sanitizeTsvCell(expr.dailyExampleJp)}（${sanitizeTsvCell(expr.dailyExampleReading)}）— ${sanitizeTsvCell(expr.dailyExampleZh)}`,
      ].join('<br>');
      rows.push(`${front}\t${back}`);
    }

    for (const line of group.lines) {
      const front = `${sanitizeTsvCell(getLineSurfaceText(line))}<br>${sanitizeTsvCell(getLineReadingText(line))}`;
      const back = [
        sanitizeTsvCell(line.naturalZh),
        `结构直译：${sanitizeTsvCell(line.literalZh)}`,
      ].join('<br>');
      rows.push(`${front}\t${back}`);
    }
  }

  return rows.join('\n');
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
