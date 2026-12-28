import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const MIME_TYPES: Record<string, string> = {
  '.json': 'application/json; charset=utf-8',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

function createContentSongsMiddleware(contentRoot: string) {
  const prefix = '/content/songs/';
  return (
    req: { url?: string },
    res: { statusCode: number; setHeader: (k: string, v: string) => void; end: (data?: Buffer | string) => void },
    next: () => void,
  ) => {
    const rawUrl = (req.url ?? '').split('?')[0];
    if (!rawUrl.startsWith(prefix)) {
      next();
      return;
    }

    let decodedRel: string;
    try {
      decodedRel = decodeURIComponent(rawUrl.slice(prefix.length));
    } catch {
      res.statusCode = 400;
      res.end('Bad Request');
      return;
    }

    const resolved = path.resolve(contentRoot, decodedRel);
    if (resolved !== contentRoot && !resolved.startsWith(contentRoot + path.sep)) {
      res.statusCode = 403;
      res.end('Forbidden');
      return;
    }

    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
      res.statusCode = 404;
      res.end('Not Found');
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    res.setHeader('Content-Type', MIME_TYPES[ext] ?? 'application/octet-stream');
    fs.createReadStream(resolved).pipe(res as unknown as NodeJS.WritableStream);
  };
}

function contentSongsPlugin(): Plugin {
  const contentRoot = path.resolve(__dirname, 'content/songs');
  const stretchSource = path.resolve(
    __dirname,
    'node_modules/signalsmith-stretch/SignalsmithStretch.mjs',
  );
  let outDir = path.resolve(__dirname, 'dist');
  let isBuild = false;

  const serveStretchWorklet = (
    req: { url?: string },
    res: { statusCode: number; setHeader: (k: string, v: string) => void; end: (data?: Buffer | string) => void },
    next: () => void,
  ) => {
    const rawUrl = (req.url ?? '').split('?')[0];
    if (rawUrl !== '/vendor/SignalsmithStretch.mjs') {
      next();
      return;
    }
    if (!fs.existsSync(stretchSource)) {
      res.statusCode = 404;
      res.end('Not Found');
      return;
    }
    res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
    fs.createReadStream(stretchSource).pipe(res as unknown as NodeJS.WritableStream);
  };

  return {
    name: 'song-spark-content-songs',
    configResolved(config) {
      isBuild = config.command === 'build';
      outDir = path.resolve(config.root, config.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use(serveStretchWorklet);
      server.middlewares.use(createContentSongsMiddleware(contentRoot));
    },
    configurePreviewServer(server) {
      server.middlewares.use(serveStretchWorklet);
      server.middlewares.use(createContentSongsMiddleware(contentRoot));
    },
    closeBundle() {
      if (!isBuild) {
        return;
      }
      if (fs.existsSync(contentRoot)) {
        const target = path.resolve(outDir, 'content/songs');
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.cpSync(contentRoot, target, { recursive: true });
      }
      if (fs.existsSync(stretchSource)) {
        const stretchTarget = path.resolve(outDir, 'vendor/SignalsmithStretch.mjs');
        fs.mkdirSync(path.dirname(stretchTarget), { recursive: true });
        fs.copyFileSync(stretchSource, stretchTarget);
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), contentSongsPlugin()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
