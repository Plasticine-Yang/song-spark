const SUPPORTED_SCHEMA_VERSION = 1;
const SUPPORTED_LANGS = new Set(['ja']);
const VALID_RECALL_TYPES = new Set(['choice', 'flip']);
const SHA256_RE = /^[0-9a-f]{64}$/i;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Checks that a path is a clean relative POSIX path without leading slashes,
 * backslashes, drive prefixes, or `..` traversal segments.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isSafeRelativePath(value) {
  if (!isNonEmptyString(value)) return false;
  if (value.startsWith('/') || value.includes('\\') || value.includes('\0')) return false;
  if (/^[a-zA-Z]:/.test(value)) return false;
  const parts = value.split('/');
  for (const part of parts) {
    if (part === '' || part === '.' || part === '..') return false;
  }
  return true;
}

function pushError(errors, path, message) {
  errors.push({ path, message });
}

function validateToken(token, path, lineStart, lineEnd, errors) {
  if (!isPlainObject(token)) {
    pushError(errors, path, 'token must be an object');
    return;
  }

  for (const field of ['surface', 'reading', 'romaji', 'lemma', 'pos', 'glossZh']) {
    if (!isNonEmptyString(token[field])) {
      pushError(errors, `${path}.${field}`, `${field} must be a non-empty string`);
    }
  }

  const hasStart = token.startSec !== undefined;
  const hasEnd = token.endSec !== undefined;
  if (hasStart || hasEnd) {
    if (!isFiniteNumber(token.startSec) || token.startSec < 0) {
      pushError(errors, `${path}.startSec`, 'token startSec must be a finite number >= 0');
    }
    if (!isFiniteNumber(token.endSec) || token.endSec < 0) {
      pushError(errors, `${path}.endSec`, 'token endSec must be a finite number >= 0');
    }
    if (isFiniteNumber(token.startSec) && isFiniteNumber(token.endSec)) {
      if (token.endSec <= token.startSec) {
        pushError(errors, `${path}.endSec`, 'token endSec must be greater than startSec');
      }
      if (isFiniteNumber(lineStart) && token.startSec < lineStart) {
        pushError(errors, `${path}.startSec`, 'token startSec must be >= line startSec');
      }
      if (isFiniteNumber(lineEnd) && token.endSec > lineEnd) {
        pushError(errors, `${path}.endSec`, 'token endSec must be <= line endSec');
      }
    }
  }
}

function validateLyricLine(line, path, segStart, segEnd, prevStartSec, seenLineIds, errors) {
  if (!isPlainObject(line)) {
    pushError(errors, path, 'line must be an object');
    return prevStartSec;
  }

  if (!isNonEmptyString(line.id)) {
    pushError(errors, `${path}.id`, 'line id must be a non-empty string');
  } else if (seenLineIds.has(line.id)) {
    pushError(errors, `${path}.id`, `duplicate line id: ${line.id}`);
  } else {
    seenLineIds.add(line.id);
  }

  let nextPrevStart = prevStartSec;
  if (!isFiniteNumber(line.startSec) || line.startSec < 0) {
    pushError(errors, `${path}.startSec`, 'line startSec must be a finite number >= 0');
  } else {
    if (isFiniteNumber(segStart) && line.startSec < segStart) {
      pushError(errors, `${path}.startSec`, 'line startSec must be >= segment startSec');
    }
    if (prevStartSec !== null && line.startSec < prevStartSec) {
      pushError(errors, `${path}.startSec`, 'line startSec must be >= previous line startSec');
    }
    nextPrevStart = line.startSec;
  }

  if (!isFiniteNumber(line.endSec) || line.endSec < 0) {
    pushError(errors, `${path}.endSec`, 'line endSec must be a finite number >= 0');
  } else {
    if (isFiniteNumber(line.startSec) && line.endSec <= line.startSec) {
      pushError(errors, `${path}.endSec`, 'line endSec must be greater than line startSec');
    }
    if (isFiniteNumber(segEnd) && line.endSec > segEnd) {
      pushError(errors, `${path}.endSec`, 'line endSec must be <= segment endSec');
    }
  }

  if (!isNonEmptyString(line.naturalZh)) {
    pushError(errors, `${path}.naturalZh`, 'naturalZh must be a non-empty string');
  }
  if (!isNonEmptyString(line.literalZh)) {
    pushError(errors, `${path}.literalZh`, 'literalZh must be a non-empty string');
  }

  if (line.lyricNotes !== undefined) {
    if (!Array.isArray(line.lyricNotes)) {
      pushError(errors, `${path}.lyricNotes`, 'lyricNotes must be an array');
    } else {
      line.lyricNotes.forEach((note, idx) => {
        const notePath = `${path}.lyricNotes[${idx}]`;
        if (!isPlainObject(note)) {
          pushError(errors, notePath, 'lyricNote must be an object');
          return;
        }
        if (!isNonEmptyString(note.tag)) {
          pushError(errors, `${notePath}.tag`, 'tag must be a non-empty string');
        }
        if (!isNonEmptyString(note.text)) {
          pushError(errors, `${notePath}.text`, 'text must be a non-empty string');
        }
      });
    }
  }

  if (!Array.isArray(line.tokens) || line.tokens.length === 0) {
    pushError(errors, `${path}.tokens`, 'tokens must be a non-empty array');
  } else {
    line.tokens.forEach((token, idx) => {
      validateToken(token, `${path}.tokens[${idx}]`, line.startSec, line.endSec, errors);
    });
  }

  return nextPrevStart;
}

function validateExpression(expr, path, seenExprIds, errors) {
  if (!isPlainObject(expr)) {
    pushError(errors, path, 'expression must be an object');
    return;
  }

  if (!isNonEmptyString(expr.id)) {
    pushError(errors, `${path}.id`, 'expression id must be a non-empty string');
  } else if (seenExprIds.has(expr.id)) {
    pushError(errors, `${path}.id`, `duplicate expression id: ${expr.id}`);
  } else {
    seenExprIds.add(expr.id);
  }

  for (const field of [
    'jp',
    'reading',
    'romaji',
    'meaningZh',
    'usageNote',
    'dailyExampleJp',
    'dailyExampleReading',
    'dailyExampleZh',
  ]) {
    if (!isNonEmptyString(expr[field])) {
      pushError(errors, `${path}.${field}`, `${field} must be a non-empty string`);
    }
  }

  if (!isSafeRelativePath(expr.ttsFile)) {
    pushError(errors, `${path}.ttsFile`, 'ttsFile must be a safe relative path');
  }
}

function validateRecallItem(item, path, segmentLineIds, seenRecallIds, errors) {
  if (!isPlainObject(item)) {
    pushError(errors, path, 'recallItem must be an object');
    return;
  }

  if (!isNonEmptyString(item.id)) {
    pushError(errors, `${path}.id`, 'recallItem id must be a non-empty string');
  } else if (seenRecallIds.has(item.id)) {
    pushError(errors, `${path}.id`, `duplicate recallItem id: ${item.id}`);
  } else {
    seenRecallIds.add(item.id);
  }

  if (!isNonEmptyString(item.lineId) || !segmentLineIds.has(item.lineId)) {
    pushError(errors, `${path}.lineId`, 'lineId must reference a line in the same segment');
  }

  if (!VALID_RECALL_TYPES.has(item.type)) {
    pushError(errors, `${path}.type`, "type must be 'choice' or 'flip'");
  }

  for (const field of ['promptJpWithBlank', 'targetSurface', 'targetReading', 'targetMeaningZh']) {
    if (!isNonEmptyString(item[field])) {
      pushError(errors, `${path}.${field}`, `${field} must be a non-empty string`);
    }
  }

  if (!Array.isArray(item.options) || item.options.length < 2) {
    pushError(errors, `${path}.options`, 'options must contain at least 2 entries');
  } else {
    let correctCount = 0;
    item.options.forEach((opt, idx) => {
      const optPath = `${path}.options[${idx}]`;
      if (!isPlainObject(opt)) {
        pushError(errors, optPath, 'option must be an object');
        return;
      }
      if (!isNonEmptyString(opt.label)) {
        pushError(errors, `${optPath}.label`, 'option label must be a non-empty string');
      }
      if (!isNonEmptyString(opt.reading)) {
        pushError(errors, `${optPath}.reading`, 'option reading must be a non-empty string');
      }
      if (typeof opt.isCorrect !== 'boolean') {
        pushError(errors, `${optPath}.isCorrect`, 'option isCorrect must be a boolean');
      } else if (opt.isCorrect) {
        correctCount += 1;
      }
    });
    if (correctCount < 1) {
      pushError(errors, `${path}.options`, 'options must include at least one isCorrect: true entry');
    }
  }
}

export function validateSongIndex(input) {
  const errors = [];
  if (!isPlainObject(input)) {
    pushError(errors, '', 'SongIndex must be an object');
    return { ok: false, errors };
  }

  if (input.schemaVersion !== SUPPORTED_SCHEMA_VERSION) {
    pushError(errors, 'schemaVersion', `schemaVersion must be ${SUPPORTED_SCHEMA_VERSION}`);
  }

  if (!Array.isArray(input.songs) || input.songs.length === 0) {
    pushError(errors, 'songs', 'songs must be a non-empty array');
    return { ok: false, errors };
  }

  const seenIds = new Set();
  input.songs.forEach((song, idx) => {
    const path = `songs[${idx}]`;
    if (!isPlainObject(song)) {
      pushError(errors, path, 'song entry must be an object');
      return;
    }

    if (!isNonEmptyString(song.id)) {
      pushError(errors, `${path}.id`, 'id must be a non-empty string');
    } else if (seenIds.has(song.id)) {
      pushError(errors, `${path}.id`, `duplicate song id: ${song.id}`);
    } else {
      seenIds.add(song.id);
    }

    if (!isSafeRelativePath(song.packPath)) {
      pushError(errors, `${path}.packPath`, 'packPath must be a safe relative path');
    }
    if (!isNonEmptyString(song.title)) {
      pushError(errors, `${path}.title`, 'title must be a non-empty string');
    }
    if (!isNonEmptyString(song.artist)) {
      pushError(errors, `${path}.artist`, 'artist must be a non-empty string');
    }
    if (!SUPPORTED_LANGS.has(song.targetLang)) {
      pushError(errors, `${path}.targetLang`, "targetLang must be 'ja'");
    }
    if (!isNonEmptyString(song.levelHint)) {
      pushError(errors, `${path}.levelHint`, 'levelHint must be a non-empty string');
    }
    if (!isFiniteNumber(song.durationSec) || song.durationSec <= 0) {
      pushError(errors, `${path}.durationSec`, 'durationSec must be a positive number');
    }
    if (!isFiniteNumber(song.estimatedMinutes) || song.estimatedMinutes <= 0) {
      pushError(errors, `${path}.estimatedMinutes`, 'estimatedMinutes must be a positive number');
    }
    if (!Number.isInteger(song.segmentCount) || song.segmentCount <= 0) {
      pushError(errors, `${path}.segmentCount`, 'segmentCount must be a positive integer');
    }
  });

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, data: input, errors: [] };
}

export function validateSongPack(input) {
  const errors = [];
  if (!isPlainObject(input)) {
    pushError(errors, '', 'SongPack must be an object');
    return { ok: false, errors };
  }

  if (input.schemaVersion !== SUPPORTED_SCHEMA_VERSION) {
    pushError(errors, 'schemaVersion', `schemaVersion must be ${SUPPORTED_SCHEMA_VERSION}`);
  }

  for (const field of ['id', 'title', 'artist', 'levelHint', 'defaultSegmentId']) {
    if (!isNonEmptyString(input[field])) {
      pushError(errors, field, `${field} must be a non-empty string`);
    }
  }

  if (!SUPPORTED_LANGS.has(input.targetLang)) {
    pushError(errors, 'targetLang', "targetLang must be 'ja'");
  }

  const durationSec = input.durationSec;
  if (!isFiniteNumber(durationSec) || durationSec <= 0) {
    pushError(errors, 'durationSec', 'durationSec must be a positive number');
  }

  if (!isPlainObject(input.media)) {
    pushError(errors, 'media', 'media must be an object');
  } else {
    if (!isNonEmptyString(input.media.releaseTag)) {
      pushError(errors, 'media.releaseTag', 'releaseTag must be a non-empty string');
    }
    if (!isSafeRelativePath(input.media.archiveFile)) {
      pushError(errors, 'media.archiveFile', 'archiveFile must be a safe relative path');
    }
    if (typeof input.media.sha256 !== 'string' || !SHA256_RE.test(input.media.sha256)) {
      pushError(errors, 'media.sha256', 'sha256 must be a 64-character hex string');
    }
    if (!isSafeRelativePath(input.media.vocalFile)) {
      pushError(errors, 'media.vocalFile', 'vocalFile must be a safe relative path');
    }
    if (!isSafeRelativePath(input.media.instFile)) {
      pushError(errors, 'media.instFile', 'instFile must be a safe relative path');
    }
  }

  const seenSegmentIds = new Set();
  const seenLineIds = new Set();
  const seenExprIds = new Set();
  const seenRecallIds = new Set();

  if (!Array.isArray(input.segments) || input.segments.length === 0) {
    pushError(errors, 'segments', 'segments must be a non-empty array');
  } else {
    input.segments.forEach((seg, segIdx) => {
      const segPath = `segments[${segIdx}]`;
      if (!isPlainObject(seg)) {
        pushError(errors, segPath, 'segment must be an object');
        return;
      }

      if (!isNonEmptyString(seg.id)) {
        pushError(errors, `${segPath}.id`, 'segment id must be a non-empty string');
      } else if (seenSegmentIds.has(seg.id)) {
        pushError(errors, `${segPath}.id`, `duplicate segment id: ${seg.id}`);
      } else {
        seenSegmentIds.add(seg.id);
      }

      for (const field of ['shortLabel', 'title', 'desc']) {
        if (!isNonEmptyString(seg[field])) {
          pushError(errors, `${segPath}.${field}`, `${field} must be a non-empty string`);
        }
      }

      if (!isFiniteNumber(seg.startSec) || seg.startSec < 0) {
        pushError(errors, `${segPath}.startSec`, 'segment startSec must be a finite number >= 0');
      }
      if (!isFiniteNumber(seg.endSec) || seg.endSec < 0) {
        pushError(errors, `${segPath}.endSec`, 'segment endSec must be a finite number >= 0');
      } else {
        if (isFiniteNumber(seg.startSec) && seg.endSec <= seg.startSec) {
          pushError(errors, `${segPath}.endSec`, 'segment endSec must be greater than startSec');
        }
        if (isFiniteNumber(durationSec) && seg.endSec > durationSec) {
          pushError(errors, `${segPath}.endSec`, 'segment endSec must be <= durationSec');
        }
      }

      const segmentLineIds = new Set();
      if (!Array.isArray(seg.lines) || seg.lines.length === 0) {
        pushError(errors, `${segPath}.lines`, 'lines must be a non-empty array');
      } else {
        let prevStart = null;
        seg.lines.forEach((line, lineIdx) => {
          prevStart = validateLyricLine(
            line,
            `${segPath}.lines[${lineIdx}]`,
            seg.startSec,
            seg.endSec,
            prevStart,
            seenLineIds,
            errors,
          );
          if (isPlainObject(line) && isNonEmptyString(line.id)) {
            segmentLineIds.add(line.id);
          }
        });
      }

      if (!Array.isArray(seg.expressions)) {
        pushError(errors, `${segPath}.expressions`, 'expressions must be an array');
      } else {
        seg.expressions.forEach((expr, exprIdx) => {
          validateExpression(expr, `${segPath}.expressions[${exprIdx}]`, seenExprIds, errors);
        });
      }

      if (!Array.isArray(seg.recallItems)) {
        pushError(errors, `${segPath}.recallItems`, 'recallItems must be an array');
      } else {
        seg.recallItems.forEach((item, recallIdx) => {
          validateRecallItem(
            item,
            `${segPath}.recallItems[${recallIdx}]`,
            segmentLineIds,
            seenRecallIds,
            errors,
          );
        });
      }
    });
  }

  if (isNonEmptyString(input.defaultSegmentId) && !seenSegmentIds.has(input.defaultSegmentId)) {
    pushError(errors, 'defaultSegmentId', `defaultSegmentId "${input.defaultSegmentId}" not found in segments`);
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, data: input, errors: [] };
}
