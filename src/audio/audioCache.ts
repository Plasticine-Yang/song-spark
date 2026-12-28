export const AUDIO_CACHE_NAME = 'song-spark-audio-v1';

export interface AudioFetchProgress {
  loadedBytes: number;
  totalBytes: number | null;
}

export interface AudioCachePutOptions {
  version?: string;
  contentType?: string;
}

export interface AudioCacheStore {
  get(url: string, version?: string): Promise<ArrayBuffer | null>;
  put(url: string, buffer: ArrayBuffer, options?: AudioCachePutOptions): Promise<void>;
}

export interface FetchAudioBufferOptions {
  version?: string;
  fetchFn?: typeof fetch;
  cache?: AudioCacheStore;
  signal?: AbortSignal;
  onProgress?: (progress: AudioFetchProgress) => void;
}

export interface FetchAudioBufferResult {
  buffer: ArrayBuffer;
  fromCache: boolean;
}

interface ParsedContentRange {
  start: number;
  end: number;
  total: number;
}

const CONTENT_RANGE_PATTERN = /^bytes\s+(\d+)-(\d+)\/(\d+)$/i;

function parseContentRange(header: string | null): ParsedContentRange | null {
  if (!header) {
    return null;
  }
  const match = header.trim().match(CONTENT_RANGE_PATTERN);
  if (!match) {
    return null;
  }
  const start = Number(match[1]);
  const end = Number(match[2]);
  const total = Number(match[3]);
  if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(total)) {
    return null;
  }
  return { start, end, total };
}

function getBaseHref(): string {
  return typeof window !== 'undefined' && window.location?.href
    ? window.location.href
    : 'https://song-spark.local/';
}

/**
 * Builds a versioned Cache Storage key URL without modifying the network request URL.
 */
export function buildAudioCacheKey(url: string, version?: string): string {
  const parsed = new URL(url, getBaseHref());
  parsed.hash = '';
  const trimmedVersion = version?.trim();
  if (trimmedVersion) {
    parsed.searchParams.set('v', trimmedVersion);
  }
  return parsed.href;
}

/**
 * Returns true only when the response carries the complete audio file, preventing
 * truncated 206 partial chunks from poisoning the cache.
 */
export function isCacheableAudioResponse(response: Response, byteLength: number): boolean {
  if (byteLength <= 0) {
    return false;
  }
  if (response.status === 200) {
    return true;
  }
  if (response.status === 206) {
    const range = parseContentRange(response.headers.get('content-range'));
    return Boolean(range && range.start === 0 && range.total > 0 && byteLength === range.total);
  }
  return false;
}

function createNoopAudioCache(): AudioCacheStore {
  return {
    get: async () => null,
    put: async () => undefined,
  };
}

/**
 * Persistent browser Cache Storage adapter for full audio stems.
 * Degrades cleanly to no-ops when Cache Storage is unavailable or throws quota errors.
 */
export function createBrowserAudioCache(cacheName = AUDIO_CACHE_NAME): AudioCacheStore {
  if (typeof caches === 'undefined' || typeof Response === 'undefined') {
    return createNoopAudioCache();
  }

  return {
    async get(url: string, version?: string): Promise<ArrayBuffer | null> {
      try {
        const cache = await caches.open(cacheName);
        const key = buildAudioCacheKey(url, version);
        const matched = await cache.match(key);
        if (!matched) {
          return null;
        }
        const buffer = await matched.arrayBuffer();
        return buffer.byteLength > 0 ? buffer : null;
      } catch {
        return null;
      }
    },

    async put(url: string, buffer: ArrayBuffer, options?: AudioCachePutOptions): Promise<void> {
      if (buffer.byteLength <= 0) {
        return;
      }
      try {
        const cache = await caches.open(cacheName);
        const key = buildAudioCacheKey(url, options?.version);
        const keyUrl = new URL(key);
        const contentType = options?.contentType?.trim() || 'audio/mp4';

        // Always normalize to 200 (cache.put rejects 206) and clone so decodeAudioData cannot detach it.
        const response = new Response(buffer.slice(0), {
          status: 200,
          headers: {
            'Content-Type': contentType,
            'Content-Length': String(buffer.byteLength),
          },
        });
        await cache.put(key, response);

        const targetPrefix = `${keyUrl.origin}${keyUrl.pathname}`;
        const existingKeys = await cache.keys();
        await Promise.all(
          existingKeys
            .filter((req) => {
              try {
                const reqUrl = new URL(req.url);
                return `${reqUrl.origin}${reqUrl.pathname}` === targetPrefix && reqUrl.href !== keyUrl.href;
              } catch {
                return false;
              }
            })
            .map((req) => cache.delete(req)),
        );
      } catch {
        // Ignore QuotaExceededError, Safari private mode restrictions, etc.
      }
    },
  };
}

function getExpectedTotalBytes(response: Response): number | null {
  if (response.status === 206) {
    const range = parseContentRange(response.headers.get('content-range'));
    if (range && range.total > 0) {
      return range.total;
    }
  }
  const lengthHeader = response.headers.get('content-length');
  if (lengthHeader) {
    const parsed = Number.parseInt(lengthHeader, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }
  return null;
}

function createAbortError(): Error {
  if (typeof DOMException !== 'undefined') {
    return new DOMException('The operation was aborted.', 'AbortError');
  }
  const err = new Error('The operation was aborted.');
  err.name = 'AbortError';
  return err;
}

function concatChunks(chunks: Uint8Array[], totalLength: number): ArrayBuffer {
  const merged = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged.buffer;
}

export async function readResponseWithProgress(
  response: Response,
  onProgress?: (progress: AudioFetchProgress) => void,
  signal?: AbortSignal,
): Promise<ArrayBuffer> {
  const totalBytes = getExpectedTotalBytes(response);
  const reader = response.body && typeof response.body.getReader === 'function'
    ? response.body.getReader()
    : null;

  if (!reader) {
    const buffer = await response.arrayBuffer();
    if (signal?.aborted) {
      throw createAbortError();
    }
    onProgress?.({
      loadedBytes: buffer.byteLength,
      totalBytes: totalBytes ?? (buffer.byteLength > 0 ? buffer.byteLength : null),
    });
    return buffer;
  }

  const chunks: Uint8Array[] = [];
  let loadedBytes = 0;

  try {
    while (true) {
      if (signal?.aborted) {
        await reader.cancel().catch(() => undefined);
        throw createAbortError();
      }
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (value && value.byteLength > 0) {
        chunks.push(value);
        loadedBytes += value.byteLength;
        onProgress?.({ loadedBytes, totalBytes });
      }
    }
  } catch (err) {
    if (signal?.aborted) {
      await reader.cancel().catch(() => undefined);
    }
    throw err;
  }

  if (signal?.aborted) {
    throw createAbortError();
  }

  const finalTotal = totalBytes ?? (loadedBytes > 0 ? loadedBytes : null);
  onProgress?.({ loadedBytes, totalBytes: finalTotal });
  return concatChunks(chunks, loadedBytes);
}

export class AudioHttpError extends Error {
  readonly status: number;

  constructor(status: number, url: string) {
    super(`HTTP ${status} while fetching ${url}`);
    this.name = 'AudioHttpError';
    this.status = status;
  }
}

export async function loadAudioBufferWithCache(
  url: string,
  options: FetchAudioBufferOptions = {},
): Promise<FetchAudioBufferResult> {
  const { version, signal, onProgress } = options;
  const cache = options.cache ?? createBrowserAudioCache();
  const fetchImpl = options.fetchFn ?? fetch;

  const cached = await cache.get(url, version);
  if (signal?.aborted) {
    throw createAbortError();
  }
  if (cached && cached.byteLength > 0) {
    onProgress?.({ loadedBytes: cached.byteLength, totalBytes: cached.byteLength });
    return { buffer: cached, fromCache: true };
  }

  const response = await fetchImpl(url, { signal });
  if (!response.ok) {
    throw new AudioHttpError(response.status, url);
  }

  const buffer = await readResponseWithProgress(response, onProgress, signal);

  if (!signal?.aborted && isCacheableAudioResponse(response, buffer.byteLength)) {
    try {
      await cache.put(url, buffer, {
        version,
        contentType: response.headers.get('content-type') ?? 'audio/mp4',
      });
    } catch {
      // Cache persistence failure must not fail playback.
    }
  }

  return { buffer, fromCache: false };
}
