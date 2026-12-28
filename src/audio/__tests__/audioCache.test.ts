import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AUDIO_CACHE_NAME,
  buildAudioCacheKey,
  createBrowserAudioCache,
  isCacheableAudioResponse,
  loadAudioBufferWithCache,
  readResponseWithProgress,
  type AudioFetchProgress,
} from '../audioCache';

function createMemoryCacheStorage() {
  const buckets = new Map<string, Map<string, Response>>();

  const ensureBucket = (name: string) => {
    let map = buckets.get(name);
    if (!map) {
      map = new Map<string, Response>();
      buckets.set(name, map);
    }
    return map;
  };

  const storage: CacheStorage = {
    open: vi.fn(async (name: string) => {
      const map = ensureBucket(name);
      return {
        match: vi.fn(async (req: RequestInfo | URL) => {
          const key = typeof req === 'string' ? req : req instanceof URL ? req.href : req.url;
          const found = map.get(key);
          return found ? found.clone() : undefined;
        }),
        put: vi.fn(async (req: RequestInfo | URL, res: Response) => {
          if (res.status === 206) {
            throw new TypeError('Partial response (status code 206) is unsupported');
          }
          const key = typeof req === 'string' ? req : req instanceof URL ? req.href : req.url;
          map.set(key, res.clone());
        }),
        keys: vi.fn(async () => Array.from(map.keys()).map((k) => new Request(k))),
        delete: vi.fn(async (req: RequestInfo | URL) => {
          const key = typeof req === 'string' ? req : req instanceof URL ? req.href : req.url;
          return map.delete(key);
        }),
      } as unknown as Cache;
    }),
    has: vi.fn(async (name: string) => buckets.has(name)),
    delete: vi.fn(async (name: string) => buckets.delete(name)),
    keys: vi.fn(async () => Array.from(buckets.keys())),
    match: vi.fn(async () => undefined),
  };

  return { storage, buckets };
}

function makeStreamingResponse(
  chunks: Uint8Array[],
  init: { status?: number; headers?: Record<string, string> } = {},
): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(chunk);
      }
      controller.close();
    },
  });
  return new Response(stream, {
    status: init.status ?? 200,
    headers: init.headers,
  });
}

describe('audioCache', () => {
  const originalCaches = (globalThis as { caches?: CacheStorage }).caches;

  afterEach(() => {
    if (originalCaches === undefined) {
      delete (globalThis as { caches?: CacheStorage }).caches;
    } else {
      Object.defineProperty(globalThis, 'caches', {
        value: originalCaches,
        configurable: true,
        writable: true,
      });
    }
  });

  it('builds a versioned cache key without keeping hashes', () => {
    const key = buildAudioCacheKey('./media/song/vocal.m4a#section', 'abc123');
    const url = new URL(key);
    expect(url.searchParams.get('v')).toBe('abc123');
    expect(url.hash).toBe('');
    expect(url.pathname.endsWith('/media/song/vocal.m4a')).toBe(true);
  });

  it('validates cacheability for 200 vs full 206 vs partial 206 responses', () => {
    const okRes = new Response(new Uint8Array([1, 2, 3]), { status: 200 });
    expect(isCacheableAudioResponse(okRes, 3)).toBe(true);
    expect(isCacheableAudioResponse(okRes, 0)).toBe(false);

    const fullPartialRes = new Response(new Uint8Array([1, 2, 3, 4]), {
      status: 206,
      headers: { 'Content-Range': 'bytes 0-3/4' },
    });
    expect(isCacheableAudioResponse(fullPartialRes, 4)).toBe(true);

    const truncatedPartialRes = new Response(new Uint8Array([1, 2]), {
      status: 206,
      headers: { 'Content-Range': 'bytes 0-1/4' },
    });
    expect(isCacheableAudioResponse(truncatedPartialRes, 2)).toBe(false);

    const offsetPartialRes = new Response(new Uint8Array([3, 4]), {
      status: 206,
      headers: { 'Content-Range': 'bytes 2-3/4' },
    });
    expect(isCacheableAudioResponse(offsetPartialRes, 2)).toBe(false);
  });

  it('caches normalized 200 responses, hits cache without refetch, and avoids caching truncated 206', async () => {
    const { storage, buckets } = createMemoryCacheStorage();
    Object.defineProperty(globalThis, 'caches', { value: storage, configurable: true, writable: true });

    const cache = createBrowserAudioCache();
    const fetchFn = vi.fn(async () =>
      new Response(new Uint8Array([10, 20, 30, 40]), {
        status: 206,
        headers: {
          'Content-Type': 'audio/mp4',
          'Content-Range': 'bytes 0-3/4',
        },
      }),
    ) as unknown as typeof fetch;

    const first = await loadAudioBufferWithCache('./media/recipe/vocal.m4a', {
      version: 'sha-v1',
      fetchFn,
      cache,
    });
    expect(first.fromCache).toBe(false);
    expect(new Uint8Array(first.buffer)).toEqual(new Uint8Array([10, 20, 30, 40]));
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(buckets.get(AUDIO_CACHE_NAME)?.size).toBe(1);

    const stored = Array.from(buckets.get(AUDIO_CACHE_NAME)!.values())[0];
    expect(stored.status).toBe(200);

    // Second request hits cache with zero network calls
    const second = await loadAudioBufferWithCache('./media/recipe/vocal.m4a', {
      version: 'sha-v1',
      fetchFn,
      cache,
    });
    expect(second.fromCache).toBe(true);
    expect(new Uint8Array(second.buffer)).toEqual(new Uint8Array([10, 20, 30, 40]));
    expect(fetchFn).toHaveBeenCalledTimes(1);

    // Truncated 206 response must NOT be persisted
    const partialFetch = vi.fn(async () =>
      new Response(new Uint8Array([1, 2]), {
        status: 206,
        headers: { 'Content-Range': 'bytes 0-1/10' },
      }),
    ) as unknown as typeof fetch;
    const partialRes = await loadAudioBufferWithCache('./media/recipe/partial.m4a', {
      version: 'sha-p1',
      fetchFn: partialFetch,
      cache,
    });
    expect(partialRes.fromCache).toBe(false);
    expect(buckets.get(AUDIO_CACHE_NAME)?.size).toBe(1);
  });

  it('evicts stale version keys for the same pathname when version changes', async () => {
    const { storage, buckets } = createMemoryCacheStorage();
    Object.defineProperty(globalThis, 'caches', { value: storage, configurable: true, writable: true });

    const cache = createBrowserAudioCache();
    let payload = new Uint8Array([1, 2, 3]);
    const fetchFn = vi.fn(async () => new Response(payload, { status: 200 })) as unknown as typeof fetch;

    await loadAudioBufferWithCache('./media/recipe/inst.m4a', { version: 'v1', fetchFn, cache });
    expect(buckets.get(AUDIO_CACHE_NAME)?.size).toBe(1);

    payload = new Uint8Array([7, 8, 9, 10]);
    const updated = await loadAudioBufferWithCache('./media/recipe/inst.m4a', {
      version: 'v2',
      fetchFn,
      cache,
    });
    expect(updated.fromCache).toBe(false);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(new Uint8Array(updated.buffer)).toEqual(new Uint8Array([7, 8, 9, 10]));

    const keys = Array.from(buckets.get(AUDIO_CACHE_NAME)!.keys());
    expect(keys).toHaveLength(1);
    expect(keys[0]).toContain('v=v2');
  });

  it('streams response body chunks and emits accurate byte progress', async () => {
    const progressEvents: AudioFetchProgress[] = [];
    const res = makeStreamingResponse([new Uint8Array([1, 2, 3]), new Uint8Array([4, 5])], {
      status: 200,
      headers: { 'Content-Length': '5' },
    });

    const buf = await readResponseWithProgress(res, (p) => progressEvents.push(p));
    expect(new Uint8Array(buf)).toEqual(new Uint8Array([1, 2, 3, 4, 5]));
    expect(progressEvents[0]).toEqual({ loadedBytes: 3, totalBytes: 5 });
    expect(progressEvents.at(-1)).toEqual({ loadedBytes: 5, totalBytes: 5 });
  });

  it('degrades gracefully when Cache Storage is unavailable or throws quota errors', async () => {
    delete (globalThis as { caches?: CacheStorage }).caches;
    const noCache = createBrowserAudioCache();
    expect(await noCache.get('./a.m4a', 'v1')).toBeNull();
    await expect(noCache.put('./a.m4a', new Uint8Array([1]).buffer, { version: 'v1' })).resolves.toBeUndefined();

    const failingCache: CacheStorage = {
      open: vi.fn(async () => ({
        match: vi.fn(async () => undefined),
        put: vi.fn(async () => {
          throw new Error('QuotaExceededError');
        }),
        keys: vi.fn(async () => []),
        delete: vi.fn(async () => false),
      })) as unknown as CacheStorage['open'],
      has: vi.fn(async () => false),
      delete: vi.fn(async () => false),
      keys: vi.fn(async () => []),
      match: vi.fn(async () => undefined),
    };
    Object.defineProperty(globalThis, 'caches', {
      value: failingCache,
      configurable: true,
      writable: true,
    });

    const fetchFn = vi.fn(async () => new Response(new Uint8Array([9, 9]), { status: 200 })) as unknown as typeof fetch;
    const result = await loadAudioBufferWithCache('./media/recipe/vocal.m4a', {
      version: 'v1',
      fetchFn,
      cache: createBrowserAudioCache(),
    });
    expect(result.fromCache).toBe(false);
    expect(new Uint8Array(result.buffer)).toEqual(new Uint8Array([9, 9]));
  });
});
