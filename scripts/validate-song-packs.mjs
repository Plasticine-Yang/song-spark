import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  isSafeRelativePath,
  validateSongIndex,
  validateSongPack,
} from '../src/domain/songPackValidatorCore.mjs';

const INDEX_REL_PATH = 'content/songs/index.json';

function isWithinDir(parentDir, candidatePath) {
  const resolvedParent = path.resolve(parentDir);
  const resolvedCandidate = path.resolve(candidatePath);
  return resolvedCandidate === resolvedParent || resolvedCandidate.startsWith(resolvedParent + path.sep);
}

function isSafeSongId(id) {
  return isSafeRelativePath(id) && !id.includes('/');
}

function readJsonFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return { ok: false, error: 'file does not exist' };
  }
  const stat = fs.statSync(filePath);
  if (!stat.isFile()) {
    return { ok: false, error: 'path is not a regular file' };
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    return { ok: true, data: JSON.parse(raw) };
  } catch (err) {
    return { ok: false, error: `invalid JSON: ${err instanceof Error ? err.message : String(err)}` };
  }
}

/**
 * Returns the deduplicated list of required relative media paths for a validated SongPackV1.
 * @param {import('../src/domain/types').SongPackV1} pack
 * @returns {string[]}
 */
export function collectRequiredMediaFiles(pack) {
  const files = new Set();
  files.add(pack.media.vocalFile);
  files.add(pack.media.instFile);
  for (const segment of pack.segments) {
    for (const expr of segment.expressions) {
      files.add(expr.ttsFile);
    }
  }
  return Array.from(files);
}

/**
 * Validates content/songs/index.json, every referenced pack.json, and optionally
 * verifies that required media files exist and are non-empty under public/media/<songId>/.
 *
 * @param {{ rootDir?: string, checkMedia?: boolean }} [options]
 */
export function validateSongPacksAtRoot({ rootDir = process.cwd(), checkMedia = false } = {}) {
  const resolvedRoot = path.resolve(rootDir);
  const errors = [];
  const songs = [];

  const pushError = (file, fieldPath, message) => {
    errors.push({ file, path: fieldPath, message });
  };

  const indexPath = path.resolve(resolvedRoot, INDEX_REL_PATH);
  const indexRead = readJsonFile(indexPath);
  if (!indexRead.ok) {
    pushError(INDEX_REL_PATH, '', indexRead.error);
    return { ok: false, errors, songCount: 0, songs };
  }

  const indexResult = validateSongIndex(indexRead.data);
  if (!indexResult.ok) {
    for (const err of indexResult.errors) {
      pushError(INDEX_REL_PATH, err.path, err.message);
    }
    return { ok: false, errors, songCount: 0, songs };
  }

  const indexData = indexResult.data;
  const mediaRoot = path.resolve(resolvedRoot, 'public', 'media');

  indexData.songs.forEach((entry, idx) => {
    const entryPrefix = `songs[${idx}]`;

    if (!isSafeSongId(entry.id)) {
      pushError(INDEX_REL_PATH, `${entryPrefix}.id`, `song id must be a single safe path segment: ${entry.id}`);
      return;
    }

    const packPath = path.resolve(resolvedRoot, entry.packPath);
    if (!isSafeRelativePath(entry.packPath) || !isWithinDir(resolvedRoot, packPath)) {
      pushError(INDEX_REL_PATH, `${entryPrefix}.packPath`, `unsafe packPath: ${entry.packPath}`);
      return;
    }

    const packRead = readJsonFile(packPath);
    if (!packRead.ok) {
      pushError(entry.packPath, '', packRead.error);
      return;
    }

    const packResult = validateSongPack(packRead.data);
    if (!packResult.ok) {
      for (const err of packResult.errors) {
        pushError(entry.packPath, err.path, err.message);
      }
      return;
    }

    const pack = packResult.data;
    if (!isSafeSongId(pack.id)) {
      pushError(entry.packPath, 'id', `song id must be a single safe path segment: ${pack.id}`);
    }
    if (pack.id !== entry.id) {
      pushError(
        entry.packPath,
        'id',
        `pack id "${pack.id}" does not match index id "${entry.id}"`,
      );
    }
    if (entry.segmentCount !== pack.segments.length) {
      pushError(
        INDEX_REL_PATH,
        `${entryPrefix}.segmentCount`,
        `segmentCount (${entry.segmentCount}) does not match pack segments length (${pack.segments.length})`,
      );
    }

    const mediaFiles = collectRequiredMediaFiles(pack);
    if (checkMedia && isSafeSongId(pack.id)) {
      const songMediaDir = path.resolve(mediaRoot, pack.id);
      if (!isWithinDir(mediaRoot, songMediaDir)) {
        pushError(entry.packPath, 'id', `song media directory escapes public/media: ${pack.id}`);
      } else {
        for (const relFile of mediaFiles) {
          const fullPath = path.resolve(songMediaDir, relFile);
          const displayFile = path.posix.join('public/media', pack.id, relFile);
          if (!isWithinDir(songMediaDir, fullPath)) {
            pushError(displayFile, 'media', `media path escapes song directory: ${relFile}`);
            continue;
          }
          if (!fs.existsSync(fullPath)) {
            pushError(displayFile, 'media', 'required media file is missing');
            continue;
          }
          const stat = fs.statSync(fullPath);
          if (!stat.isFile()) {
            pushError(displayFile, 'media', 'required media path is not a regular file');
            continue;
          }
          if (stat.size <= 0) {
            pushError(displayFile, 'media', 'required media file is empty');
          }
        }
      }
    }

    songs.push({
      id: pack.id,
      packPath: entry.packPath,
      pack,
      mediaFiles,
    });
  });

  return {
    ok: errors.length === 0,
    errors,
    songCount: songs.length,
    songs,
  };
}

function runCli() {
  const args = process.argv.slice(2);
  const checkMedia = args.includes('--check-media');

  const result = validateSongPacksAtRoot({ rootDir: process.cwd(), checkMedia });
  if (!result.ok) {
    console.error(`Song pack validation failed (${result.errors.length} error${result.errors.length === 1 ? '' : 's'}):`);
    for (const err of result.errors) {
      const loc = err.path ? `${err.file}:${err.path}` : err.file;
      console.error(`  - ${loc}: ${err.message}`);
    }
    process.exit(1);
  }

  console.log(
    `Validated ${result.songCount} song pack${result.songCount === 1 ? '' : 's'}${checkMedia ? ' (including media files)' : ''}.`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  runCli();
}
