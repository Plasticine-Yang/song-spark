import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { validateSongPacksAtRoot } from '../validate-song-packs.mjs';
import { syncSongMedia } from '../sync-song-media.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const VALIDATE_CLI = path.join(REPO_ROOT, 'scripts/validate-song-packs.mjs');

const tempDirs: string[] = [];

function createTempRoot(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'song-spark-media-test-'));
  tempDirs.push(dir);
  return dir;
}

function writeJson(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function copyFixtureCatalog(rootDir: string): {
  indexPath: string;
  packPath: string;
  index: Record<string, any>;
  pack: Record<string, any>;
} {
  const index = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'src/test/fixtures/index-fixture.json'), 'utf8'),
  );
  const pack = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'src/test/fixtures/recipe-fixture-pack.json'), 'utf8'),
  );
  const indexPath = path.join(rootDir, 'content/songs/index.json');
  const packPath = path.join(rootDir, 'content/songs/recipe-fixture/pack.json');
  writeJson(indexPath, index);
  writeJson(packPath, pack);
  return { indexPath, packPath, index, pack };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('validateSongPacksAtRoot', () => {
  it('passes for the valid fixture catalog when checkMedia is false', () => {
    const rootDir = createTempRoot();
    copyFixtureCatalog(rootDir);

    const result = validateSongPacksAtRoot({ rootDir, checkMedia: false });

    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.songCount).toBe(1);
    expect(result.songs[0].id).toBe('recipe-fixture');
  });

  it('rejects unsupported schemaVersion', () => {
    const rootDir = createTempRoot();
    const { packPath, pack } = copyFixtureCatalog(rootDir);
    pack.schemaVersion = 2;
    writeJson(packPath, pack);

    const result = validateSongPacksAtRoot({ rootDir, checkMedia: false });

    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.path === 'schemaVersion')).toBe(true);
  });

  it('rejects inverted line timestamps', () => {
    const rootDir = createTempRoot();
    const { packPath, pack } = copyFixtureCatalog(rootDir);
    pack.segments[0].lines[0].startSec = 5;
    pack.segments[0].lines[0].endSec = 2;
    writeJson(packPath, pack);

    const result = validateSongPacksAtRoot({ rootDir, checkMedia: false });

    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.path.includes('endSec'))).toBe(true);
  });

  it('rejects missing required fields', () => {
    const rootDir = createTempRoot();
    const { packPath, pack } = copyFixtureCatalog(rootDir);
    delete pack.title;
    writeJson(packPath, pack);

    const result = validateSongPacksAtRoot({ rootDir, checkMedia: false });

    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.path === 'title')).toBe(true);
  });

  it('rejects mismatched index segmentCount', () => {
    const rootDir = createTempRoot();
    const { indexPath, index } = copyFixtureCatalog(rootDir);
    index.songs[0].segmentCount = 99;
    writeJson(indexPath, index);

    const result = validateSongPacksAtRoot({ rootDir, checkMedia: false });

    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.path === 'songs[0].segmentCount')).toBe(true);
  });

  it('rejects missing or empty media files when checkMedia is true and CLI exits non-zero', () => {
    const rootDir = createTempRoot();
    const { pack } = copyFixtureCatalog(rootDir);

    const result = validateSongPacksAtRoot({ rootDir, checkMedia: true });
    expect(result.ok).toBe(false);
    expect(
      result.errors.some((e) => e.file.includes(pack.media.vocalFile)),
    ).toBe(true);

    const cli = spawnSync(process.execPath, [VALIDATE_CLI, '--check-media'], {
      cwd: rootDir,
      encoding: 'utf8',
    });
    expect(cli.status).toBe(1);
    expect(cli.stderr).toContain('validation failed');
  });

  it('rejects empty media file when checkMedia is true', () => {
    const rootDir = createTempRoot();
    const { pack } = copyFixtureCatalog(rootDir);
    const vocalPath = path.join(rootDir, 'public/media', pack.id, pack.media.vocalFile);
    fs.mkdirSync(path.dirname(vocalPath), { recursive: true });
    fs.writeFileSync(vocalPath, Buffer.alloc(0));

    const result = validateSongPacksAtRoot({ rootDir, checkMedia: true });
    expect(result.ok).toBe(false);
    expect(
      result.errors.some(
        (e) => e.file.includes(pack.media.vocalFile) && e.message.includes('empty'),
      ),
    ).toBe(true);
  });
});

function sha256Hex(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex');
}

function createTarGz(entries: Record<string, Buffer | string>, extraSetup?: (stageDir: string) => void): Buffer {
  const stageDir = createTempRoot();
  const archiveDir = createTempRoot();
  const archivePath = path.join(archiveDir, 'archive.tar.gz');

  for (const [relPath, content] of Object.entries(entries)) {
    const fullPath = path.join(stageDir, relPath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content);
  }
  if (extraSetup) {
    extraSetup(stageDir);
  }

  const names = fs.readdirSync(stageDir);
  execFileSync('tar', ['-czf', archivePath, '-C', stageDir, ...names]);
  return fs.readFileSync(archivePath);
}

function getAllRequiredMediaFiles(pack: Record<string, any>): string[] {
  const set = new Set<string>([pack.media.vocalFile, pack.media.instFile]);
  for (const seg of pack.segments) {
    for (const expr of seg.expressions) {
      set.add(expr.ttsFile);
    }
  }
  return Array.from(set);
}

describe('syncSongMedia', () => {
  it('generates all required offline fixture WAV files in fixture mode', async () => {
    const rootDir = createTempRoot();
    const { pack } = copyFixtureCatalog(rootDir);

    const summary = await syncSongMedia({ rootDir, mode: 'fixture' });

    expect(summary.mode).toBe('fixture');
    expect(summary.songs[0].id).toBe(pack.id);
    const validation = validateSongPacksAtRoot({ rootDir, checkMedia: true });
    expect(validation.ok).toBe(true);

    const vocalBytes = fs.readFileSync(
      path.join(rootDir, 'public/media', pack.id, pack.media.vocalFile),
    );
    expect(vocalBytes.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(vocalBytes.subarray(8, 12).toString('ascii')).toBe('WAVE');
    expect(fs.existsSync(path.join(rootDir, '.cache'))).toBe(false);
  });

  it('downloads, verifies sha256, and extracts a valid release archive', async () => {
    const rootDir = createTempRoot();
    const cacheDir = path.join(rootDir, '.cache/song-media');
    const { packPath, pack } = copyFixtureCatalog(rootDir);

    const entries: Record<string, Buffer> = {};
    for (const rel of getAllRequiredMediaFiles(pack)) {
      entries[rel] = Buffer.from(`audio:${rel}`);
    }
    const archiveBytes = createTarGz(entries);
    pack.media.sha256 = sha256Hex(archiveBytes);
    writeJson(packPath, pack);

    const fetchArchive = vi.fn(async () => archiveBytes);

    const summary = await syncSongMedia({
      rootDir,
      cacheDir,
      mode: 'release',
      repo: 'example/song-spark',
      fetchArchive,
    });

    expect(fetchArchive).toHaveBeenCalledTimes(1);
    expect(fetchArchive).toHaveBeenCalledWith(
      expect.objectContaining({
        url: `https://github.com/example/song-spark/releases/download/${pack.media.releaseTag}/${pack.media.archiveFile}`,
      }),
    );
    expect(summary.songs[0].cacheHit).toBe(false);
    expect(validateSongPacksAtRoot({ rootDir, checkMedia: true }).ok).toBe(true);
    expect(fs.existsSync(path.join(cacheDir, pack.media.archiveFile))).toBe(true);
  });

  it('reuses valid cached archive and skips fetchArchive', async () => {
    const rootDir = createTempRoot();
    const cacheDir = path.join(rootDir, '.cache/song-media');
    const { packPath, pack } = copyFixtureCatalog(rootDir);

    const entries: Record<string, Buffer> = {};
    for (const rel of getAllRequiredMediaFiles(pack)) {
      entries[rel] = Buffer.from(`cached:${rel}`);
    }
    const archiveBytes = createTarGz(entries);
    pack.media.sha256 = sha256Hex(archiveBytes);
    writeJson(packPath, pack);

    fs.mkdirSync(cacheDir, { recursive: true });
    fs.writeFileSync(path.join(cacheDir, pack.media.archiveFile), archiveBytes);

    const fetchArchive = vi.fn(async () => {
      throw new Error('fetchArchive should not be called on cache hit');
    });

    const summary = await syncSongMedia({
      rootDir,
      cacheDir,
      mode: 'release',
      fetchArchive,
    });

    expect(fetchArchive).not.toHaveBeenCalled();
    expect(summary.songs[0].cacheHit).toBe(true);
    expect(validateSongPacksAtRoot({ rootDir, checkMedia: true }).ok).toBe(true);
  });

  it('rejects tampered sha256, deletes invalid file, and leaves no broken song output', async () => {
    const rootDir = createTempRoot();
    const cacheDir = path.join(rootDir, '.cache/song-media');
    const { packPath, pack } = copyFixtureCatalog(rootDir);

    const entries: Record<string, Buffer> = {};
    for (const rel of getAllRequiredMediaFiles(pack)) {
      entries[rel] = Buffer.from(`good:${rel}`);
    }
    const goodArchive = createTarGz(entries);
    const badArchive = Buffer.concat([goodArchive, Buffer.from('tampered')]);
    pack.media.sha256 = sha256Hex(goodArchive);
    writeJson(packPath, pack);

    const fetchArchive = vi.fn(async () => badArchive);

    await expect(
      syncSongMedia({
        rootDir,
        cacheDir,
        mode: 'release',
        repo: 'example/song-spark',
        fetchArchive,
      }),
    ).rejects.toThrow(/sha-?256/i);

    expect(fs.existsSync(path.join(cacheDir, pack.media.archiveFile))).toBe(false);
    expect(fs.existsSync(path.join(rootDir, 'public/media', pack.id))).toBe(false);
  });

  it('rejects archive containing path traversal entry (../evil)', async () => {
    const rootDir = createTempRoot();
    const cacheDir = path.join(rootDir, '.cache/song-media');
    const { packPath, pack } = copyFixtureCatalog(rootDir);

    const archiveDir = createTempRoot();
    const stageDir = createTempRoot();
    const archivePath = path.join(archiveDir, 'evil.tar.gz');
    for (const rel of getAllRequiredMediaFiles(pack)) {
      const fullPath = path.join(stageDir, rel);
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, Buffer.from(`ok:${rel}`));
    }
    execFileSync('tar', ['-czf', archivePath, '-C', stageDir, ...fs.readdirSync(stageDir)]);
    const traversalScript = [
      'import tarfile, io',
      'buf = io.BytesIO(open(r"' + archivePath + '", "rb").read())',
      'with tarfile.open(fileobj=buf, mode="r:gz") as src, tarfile.open(r"' + archivePath + '", mode="w:gz") as dst:',
      '    for m in src.getmembers():',
      '        dst.addfile(m, src.extractfile(m) if m.isfile() else None)',
      '    data = b"evil"',
      '    info = tarfile.TarInfo(name="../evil")',
      '    info.size = len(data)',
      '    dst.addfile(info, io.BytesIO(data))',
    ].join('\n');
    execFileSync('python3', ['-c', traversalScript]);

    const archiveBytes = fs.readFileSync(archivePath);
    pack.media.sha256 = sha256Hex(archiveBytes);
    writeJson(packPath, pack);

    await expect(
      syncSongMedia({
        rootDir,
        cacheDir,
        mode: 'release',
        repo: 'example/song-spark',
        fetchArchive: async () => archiveBytes,
      }),
    ).rejects.toThrow(/unsafe|traversal/i);

    expect(fs.existsSync(path.join(rootDir, 'public/media/evil'))).toBe(false);
    expect(fs.existsSync(path.join(rootDir, 'public/media', pack.id))).toBe(false);
  });

  it('fails when archive is missing a referenced ttsFile and leaves no partial output', async () => {
    const rootDir = createTempRoot();
    const cacheDir = path.join(rootDir, '.cache/song-media');
    const { packPath, pack } = copyFixtureCatalog(rootDir);

    const requiredFiles = getAllRequiredMediaFiles(pack);
    const missingTts = requiredFiles.find((f) => f.startsWith('tts/'))!;
    const entries: Record<string, Buffer> = {};
    for (const rel of requiredFiles) {
      if (rel === missingTts) continue;
      entries[rel] = Buffer.from(`audio:${rel}`);
    }
    const archiveBytes = createTarGz(entries);
    pack.media.sha256 = sha256Hex(archiveBytes);
    writeJson(packPath, pack);

    await expect(
      syncSongMedia({
        rootDir,
        cacheDir,
        mode: 'release',
        repo: 'example/song-spark',
        fetchArchive: async () => archiveBytes,
      }),
    ).rejects.toThrow(new RegExp(missingTts.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));

    expect(fs.existsSync(path.join(rootDir, 'public/media', pack.id))).toBe(false);
  });

  it('rejects archive containing a symlink entry', async () => {
    const rootDir = createTempRoot();
    const cacheDir = path.join(rootDir, '.cache/song-media');
    const { packPath, pack } = copyFixtureCatalog(rootDir);

    const entries: Record<string, Buffer> = {};
    for (const rel of getAllRequiredMediaFiles(pack)) {
      entries[rel] = Buffer.from(`audio:${rel}`);
    }
    const archiveBytes = createTarGz(entries, (stageDir) => {
      fs.symlinkSync('/etc/passwd', path.join(stageDir, 'leak.m4a'));
    });
    pack.media.sha256 = sha256Hex(archiveBytes);
    writeJson(packPath, pack);

    await expect(
      syncSongMedia({
        rootDir,
        cacheDir,
        mode: 'release',
        repo: 'example/song-spark',
        fetchArchive: async () => archiveBytes,
      }),
    ).rejects.toThrow(/symlink|unsupported/i);

    expect(fs.existsSync(path.join(rootDir, 'public/media', pack.id))).toBe(false);
  });

  it('clears stale tampered cache file and fails if fetched archive is also invalid', async () => {
    const rootDir = createTempRoot();
    const cacheDir = path.join(rootDir, '.cache/song-media');
    const { packPath, pack } = copyFixtureCatalog(rootDir);

    const entries: Record<string, Buffer> = {};
    for (const rel of getAllRequiredMediaFiles(pack)) {
      entries[rel] = Buffer.from(`audio:${rel}`);
    }
    const goodArchive = createTarGz(entries);
    pack.media.sha256 = sha256Hex(goodArchive);
    writeJson(packPath, pack);

    const cachedPath = path.join(cacheDir, pack.media.archiveFile);
    fs.mkdirSync(cacheDir, { recursive: true });
    fs.writeFileSync(cachedPath, Buffer.from('corrupt-cache'));

    await expect(
      syncSongMedia({
        rootDir,
        cacheDir,
        mode: 'release',
        repo: 'example/song-spark',
        fetchArchive: async () => Buffer.from('still-corrupt'),
      }),
    ).rejects.toThrow(/sha-?256/i);

    expect(fs.existsSync(cachedPath)).toBe(false);
  });
});
