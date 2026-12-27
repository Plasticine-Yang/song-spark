import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { isSafeRelativePath } from '../src/domain/songPackValidatorCore.mjs';
import { validateSongPacksAtRoot } from './validate-song-packs.mjs';

function isWithinDir(parentDir, candidatePath) {
  const resolvedParent = path.resolve(parentDir);
  const resolvedCandidate = path.resolve(candidatePath);
  return resolvedCandidate === resolvedParent || resolvedCandidate.startsWith(resolvedParent + path.sep);
}

function sha256File(filePath) {
  const hash = createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function sha256Buffer(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

/**
 * Generates a lightweight, valid PCM WAV buffer (8kHz mono 16-bit, 0.1s).
 */
function createMinimalWavBuffer() {
  const sampleRate = 8000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const numSamples = 800;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numSamples * blockAlign;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i += 1) {
    const sample = Math.round(Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 2048);
    buffer.writeInt16LE(sample, 44 + i * 2);
  }
  return buffer;
}

function parseGitHubRepoFromUrl(remoteUrl) {
  const trimmed = remoteUrl.trim();
  const match = trimmed.match(/github\.com[:/]([^/\s]+\/[^/\s]+?)(?:\.git)?\/?$/i);
  return match ? match[1] : null;
}

function inferRepoFromGit(rootDir) {
  try {
    const output = execFileSync('git', ['-C', rootDir, 'remote', 'get-url', 'origin'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return parseGitHubRepoFromUrl(output);
  } catch {
    return null;
  }
}

async function defaultFetchArchive({ url, headers }) {
  const response = await fetch(url, { headers, redirect: 'follow' });
  if (!response.ok) {
    throw new Error(`Failed to download ${url}: HTTP ${response.status} ${response.statusText}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

function validateArchiveEntryPath(rawEntry) {
  if (rawEntry.includes('\0') || rawEntry.includes('\\')) {
    throw new Error(`Unsafe archive entry path (traversal or invalid separator): ${rawEntry}`);
  }
  if (rawEntry.startsWith('/') || /^[a-zA-Z]:/.test(rawEntry)) {
    throw new Error(`Unsafe archive entry path (absolute path): ${rawEntry}`);
  }
  const strippedLeadingDot = rawEntry.replace(/^(?:\.\/)+/, '');
  const trimmed = strippedLeadingDot.replace(/\/+$/, '');
  if (trimmed === '' || trimmed === '.') {
    return;
  }
  if (!isSafeRelativePath(trimmed)) {
    throw new Error(`Unsafe archive entry path (traversal detected): ${rawEntry}`);
  }
}

function validateTarArchiveEntries(archivePath) {
  const listOutput = execFileSync('tar', ['-tzf', archivePath], { encoding: 'utf8' });
  const entries = listOutput.split(/\r?\n/).filter((line) => line.length > 0);
  if (entries.length === 0) {
    throw new Error(`Archive is empty: ${archivePath}`);
  }
  for (const entry of entries) {
    validateArchiveEntryPath(entry);
  }

  const verboseOutput = execFileSync('tar', ['-tvzf', archivePath], { encoding: 'utf8' });
  const verboseLines = verboseOutput.split(/\r?\n/).filter((line) => line.length > 0);
  for (const line of verboseLines) {
    const typeChar = line[0];
    if (typeChar === 'l' || typeChar === 'h') {
      throw new Error(`Archive contains unsupported symlink or hardlink entry: ${line}`);
    }
    if (typeChar !== '-' && typeChar !== 'd') {
      throw new Error(`Archive contains unsupported entry type "${typeChar}": ${line}`);
    }
  }
}

function verifyRequiredMediaInDir(dir, songId, mediaFiles) {
  for (const relFile of mediaFiles) {
    const fullPath = path.resolve(dir, relFile);
    if (!isSafeRelativePath(relFile) || !isWithinDir(dir, fullPath)) {
      throw new Error(`Unsafe media path for song "${songId}": ${relFile}`);
    }
    if (!fs.existsSync(fullPath)) {
      throw new Error(`Missing required media file for song "${songId}": ${relFile}`);
    }
    const stat = fs.lstatSync(fullPath);
    if (!stat.isFile()) {
      throw new Error(`Required media path is not a regular file for song "${songId}": ${relFile}`);
    }
    if (stat.size <= 0) {
      throw new Error(`Required media file is empty for song "${songId}": ${relFile}`);
    }
  }
}

function atomicReplaceDir(stagingDir, targetDir) {
  const parentDir = path.dirname(targetDir);
  const backupDir = fs.existsSync(targetDir)
    ? path.join(parentDir, `.backup-${path.basename(targetDir)}-${process.pid}-${Date.now()}`)
    : null;

  if (backupDir) {
    fs.renameSync(targetDir, backupDir);
  }
  try {
    fs.renameSync(stagingDir, targetDir);
  } catch (err) {
    if (backupDir && fs.existsSync(backupDir) && !fs.existsSync(targetDir)) {
      fs.renameSync(backupDir, targetDir);
    }
    throw err;
  }
  if (backupDir && fs.existsSync(backupDir)) {
    fs.rmSync(backupDir, { recursive: true, force: true });
  }
}

function syncFixtureSong(mediaRoot, song) {
  const targetDir = path.resolve(mediaRoot, song.id);
  if (!isWithinDir(mediaRoot, targetDir)) {
    throw new Error(`Song media directory escapes public/media: ${song.id}`);
  }
  fs.mkdirSync(mediaRoot, { recursive: true });
  const stagingDir = fs.mkdtempSync(path.join(mediaRoot, '.staging-'));
  const wavBytes = createMinimalWavBuffer();

  try {
    for (const relFile of song.mediaFiles) {
      const dest = path.resolve(stagingDir, relFile);
      if (!isSafeRelativePath(relFile) || !isWithinDir(stagingDir, dest)) {
        throw new Error(`Unsafe media path for song "${song.id}": ${relFile}`);
      }
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, wavBytes);
    }
    verifyRequiredMediaInDir(stagingDir, song.id, song.mediaFiles);
    atomicReplaceDir(stagingDir, targetDir);
  } finally {
    if (fs.existsSync(stagingDir)) {
      fs.rmSync(stagingDir, { recursive: true, force: true });
    }
  }
}

async function syncReleaseSong({
  rootDir,
  cacheDir,
  mediaRoot,
  song,
  repo,
  fetchArchive,
}) {
  const { pack } = song;
  const { releaseTag, archiveFile } = pack.media;
  const expectedSha = pack.media.sha256.toLowerCase();

  if (!isSafeRelativePath(archiveFile)) {
    throw new Error(`Unsafe archiveFile for song "${song.id}": ${archiveFile}`);
  }

  const archivePath = path.resolve(cacheDir, archiveFile);
  if (!isWithinDir(cacheDir, archivePath)) {
    throw new Error(`Archive path escapes cache directory for song "${song.id}": ${archiveFile}`);
  }

  let cacheHit = false;
  if (fs.existsSync(archivePath)) {
    const stat = fs.statSync(archivePath);
    if (stat.isFile() && sha256File(archivePath) === expectedSha) {
      cacheHit = true;
    } else {
      fs.rmSync(archivePath, { recursive: true, force: true });
    }
  }

  if (!cacheHit) {
    const resolvedRepo = repo || process.env.GITHUB_REPOSITORY || inferRepoFromGit(rootDir);
    if (!resolvedRepo) {
      throw new Error(
        `Cannot infer GitHub repository for downloading "${archiveFile}". Set GITHUB_REPOSITORY or configure git origin.`,
      );
    }

    const encodedArchivePath = archiveFile
      .split('/')
      .map((part) => encodeURIComponent(part))
      .join('/');
    const url = `https://github.com/${resolvedRepo}/releases/download/${encodeURIComponent(releaseTag)}/${encodedArchivePath}`;
    const headers = {};
    if (process.env.GITHUB_TOKEN) {
      headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    }

    fs.mkdirSync(path.dirname(archivePath), { recursive: true });
    const tempArchivePath = `${archivePath}.tmp-${process.pid}-${Date.now()}`;

    try {
      const rawBytes = await fetchArchive({
        url,
        songId: song.id,
        releaseTag,
        archiveFile,
        headers,
      });
      const bytes = Buffer.isBuffer(rawBytes) ? rawBytes : Buffer.from(rawBytes);
      fs.writeFileSync(tempArchivePath, bytes);

      const actualSha = sha256Buffer(bytes);
      if (actualSha !== expectedSha) {
        fs.rmSync(tempArchivePath, { force: true });
        fs.rmSync(archivePath, { force: true });
        throw new Error(
          `SHA-256 mismatch for song "${song.id}" (${archiveFile}): expected ${expectedSha}, got ${actualSha}`,
        );
      }

      fs.renameSync(tempArchivePath, archivePath);
    } catch (err) {
      if (fs.existsSync(tempArchivePath)) {
        fs.rmSync(tempArchivePath, { force: true });
      }
      throw err;
    }
  }

  const targetDir = path.resolve(mediaRoot, song.id);
  if (!isWithinDir(mediaRoot, targetDir)) {
    throw new Error(`Song media directory escapes public/media: ${song.id}`);
  }

  fs.mkdirSync(mediaRoot, { recursive: true });
  const stagingDir = fs.mkdtempSync(path.join(mediaRoot, '.staging-'));

  try {
    validateTarArchiveEntries(archivePath);
    execFileSync('tar', ['-xzf', archivePath, '-C', stagingDir]);
    verifyRequiredMediaInDir(stagingDir, song.id, song.mediaFiles);
    atomicReplaceDir(stagingDir, targetDir);
  } finally {
    if (fs.existsSync(stagingDir)) {
      fs.rmSync(stagingDir, { recursive: true, force: true });
    }
  }

  return { cacheHit };
}

/**
 * Syncs media assets for all songs listed in content/songs/index.json into public/media/<songId>/.
 *
 * @param {{
 *   rootDir?: string,
 *   cacheDir?: string,
 *   mode?: 'release' | 'fixture',
 *   repo?: string,
 *   fetchArchive?: (args: {
 *     url: string,
 *     songId: string,
 *     releaseTag: string,
 *     archiveFile: string,
 *     headers: Record<string, string>,
 *   }) => Promise<Buffer | Uint8Array | ArrayBuffer>,
 * }} [options]
 */
export async function syncSongMedia({
  rootDir = process.cwd(),
  cacheDir,
  mode,
  repo,
  fetchArchive = defaultFetchArchive,
} = {}) {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedMode = mode ?? process.env.SONG_MEDIA_MODE ?? 'release';
  if (resolvedMode !== 'release' && resolvedMode !== 'fixture') {
    throw new Error(`Unsupported SONG_MEDIA_MODE "${resolvedMode}". Expected "release" or "fixture".`);
  }

  const validation = validateSongPacksAtRoot({ rootDir: resolvedRoot, checkMedia: false });
  if (!validation.ok) {
    const details = validation.errors
      .map((err) => `${err.path ? `${err.file}:${err.path}` : err.file}: ${err.message}`)
      .join('\n  - ');
    throw new Error(`Song pack validation failed before media sync:\n  - ${details}`);
  }

  const mediaRoot = path.resolve(resolvedRoot, 'public', 'media');
  const resolvedCacheDir = cacheDir
    ? path.resolve(cacheDir)
    : path.resolve(resolvedRoot, '.cache', 'song-media');

  const songResults = [];
  for (const song of validation.songs) {
    if (resolvedMode === 'fixture') {
      syncFixtureSong(mediaRoot, song);
      songResults.push({ id: song.id, cacheHit: false, fileCount: song.mediaFiles.length });
    } else {
      const { cacheHit } = await syncReleaseSong({
        rootDir: resolvedRoot,
        cacheDir: resolvedCacheDir,
        mediaRoot,
        song,
        repo,
        fetchArchive,
      });
      songResults.push({ id: song.id, cacheHit, fileCount: song.mediaFiles.length });
    }
  }

  return {
    mode: resolvedMode,
    songs: songResults,
  };
}

async function runCli() {
  const args = process.argv.slice(2);
  const mode = args.includes('--fixture')
    ? 'fixture'
    : (process.env.SONG_MEDIA_MODE || 'release');

  try {
    const summary = await syncSongMedia({ rootDir: process.cwd(), mode });
    const cacheHits = summary.songs.filter((s) => s.cacheHit).length;
    console.log(
      `Synced media for ${summary.songs.length} song${summary.songs.length === 1 ? '' : 's'} in "${summary.mode}" mode` +
        (summary.mode === 'release' ? ` (${cacheHits} cache hit${cacheHits === 1 ? '' : 's'})` : '') +
        '.',
    );
  } catch (err) {
    console.error(`Media sync failed: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  runCli();
}
