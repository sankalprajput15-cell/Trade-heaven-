/**
 * Resilient network fetch & sessionStorage Stale-While-Revalidate (SWR) caching helpers.
 * - Wraps GET requests in a 5-second AbortController timeout so slow APIs never stall initial render.
 * - Stores lightweight JSON snapshots in sessionStorage (client-side only) for public categories,
 *   featured products, and active RFQs.
 */

export const DEFAULT_GET_TIMEOUT_MS = 5000;

export const SWR_CACHE_KEYS = {
  PUBLIC_CATEGORIES: 'th_swr_public_categories_v1',
  FEATURED_PRODUCTS: 'th_swr_featured_products_v1',
  ACTIVE_RFQS: 'th_swr_active_rfqs_v1',
  SUPPLIERS_LIST: 'th_swr_public_suppliers_v1'
} as const;

interface SwrEnvelope<T> {
  ts: number;
  data: T;
}

const memorySwrStore = new Map<string, SwrEnvelope<unknown>>();
const inFlightRevalidations = new Map<string, Promise<unknown>>();

export function getNativeFetch(): typeof globalThis.fetch | undefined {
  if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
    return window.fetch.bind(window);
  }
  if (typeof globalThis !== 'undefined' && typeof globalThis.fetch === 'function') {
    return globalThis.fetch.bind(globalThis);
  }
  return undefined;
}

export function isAbortOrTimeoutError(err: unknown): boolean {
  const e = err as { name?: string; message?: string } | null | undefined;
  if (!e) return false;
  return (
    e.name === 'AbortError' ||
    e.name === 'TimeoutError' ||
    /abort|timed?\s*out/i.test(String(e.message || ''))
  );
}

/**
 * Performs a fetch with a strict AbortController timeout (default 5,000ms for GET requests).
 */
export async function fetchWithTimeout(
  resource: RequestInfo | URL,
  options: RequestInit = {},
  timeoutMs: number = DEFAULT_GET_TIMEOUT_MS
): Promise<Response> {
  const nativeFetch = getNativeFetch();
  if (!nativeFetch) {
    throw new Error('Fetch API is not available in the current environment');
  }

  const controller = new AbortController();
  let timedOut = false;
  const effectiveTimeout = Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : DEFAULT_GET_TIMEOUT_MS;

  const timerId = setTimeout(() => {
    timedOut = true;
    try {
      if (typeof DOMException !== 'undefined') {
        controller.abort(new DOMException(`Request timed out after ${effectiveTimeout}ms`, 'TimeoutError'));
      } else {
        controller.abort();
      }
    } catch {
      controller.abort();
    }
  }, effectiveTimeout);

  const externalSignal = options.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timerId);
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  try {
    return await nativeFetch(resource, {
      ...options,
      signal: controller.signal
    });
  } catch (err: any) {
    if (timedOut) {
      const timeoutError = new Error(`Request timed out after ${effectiveTimeout}ms`);
      timeoutError.name = 'TimeoutError';
      throw timeoutError;
    }
    throw err;
  } finally {
    clearTimeout(timerId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export function readSessionSwrCache<T>(key: string, maxAgeMs = 15 * 60 * 1000): { data: T; ts: number; isFresh: boolean } | null {
  const now = Date.now();

  if (typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined') {
    try {
      const raw = window.sessionStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as SwrEnvelope<T>;
        if (parsed && typeof parsed.ts === 'number' && parsed.data !== undefined) {
          const age = now - parsed.ts;
          if (age <= maxAgeMs) {
            return {
              data: parsed.data,
              ts: parsed.ts,
              isFresh: age <= 60 * 1000
            };
          }
        }
      }
    } catch {
      // Ignore storage parsing/access failures (e.g., restricted iframes)
    }
  }

  const mem = memorySwrStore.get(key) as SwrEnvelope<T> | undefined;
  if (mem && now - mem.ts <= maxAgeMs) {
    return {
      data: mem.data,
      ts: mem.ts,
      isFresh: now - mem.ts <= 60 * 1000
    };
  }

  return null;
}

export function writeSessionSwrCache<T>(key: string, data: T): void {
  const envelope: SwrEnvelope<T> = {
    ts: Date.now(),
    data
  };
  memorySwrStore.set(key, envelope);

  if (typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined') {
    try {
      window.sessionStorage.setItem(key, JSON.stringify(envelope));
    } catch {
      // QuotaExceededError or private mode: keep lightweight in-memory SWR entry
      try {
        // Trim payload if array is huge
        if (Array.isArray(data) && data.length > 40) {
          window.sessionStorage.setItem(
            key,
            JSON.stringify({ ts: envelope.ts, data: data.slice(0, 40) })
          );
        }
      } catch {
        // Skip silently
      }
    }
  }
}

export interface SwrFetchOptions<T> {
  cacheKey: string;
  fetcher: () => Promise<T>;
  freshTtlMs?: number;
  staleMaxAgeMs?: number;
  forceFresh?: boolean;
  onBackgroundUpdate?: (freshData: T) => void;
  isValidData?: (data: T) => boolean;
}

/**
 * Stale-While-Revalidate helper backed by sessionStorage + request deduplication.
 * Immediately returns cached public categories / products / RFQs while refreshing asynchronously.
 */
export async function swrGetJson<T>(options: SwrFetchOptions<T>): Promise<T> {
  const {
    cacheKey,
    fetcher,
    freshTtlMs = 45 * 1000,
    staleMaxAgeMs = 20 * 60 * 1000,
    forceFresh = false,
    onBackgroundUpdate,
    isValidData = (d: T) => Boolean(d && (!Array.isArray(d) || d.length > 0))
  } = options;

  const cached = !forceFresh ? readSessionSwrCache<T>(cacheKey, staleMaxAgeMs) : null;
  const ageMs = cached ? Date.now() - cached.ts : Infinity;

  const triggerRevalidate = (): Promise<T> => {
    const existing = inFlightRevalidations.get(cacheKey) as Promise<T> | undefined;
    if (existing) return existing;

    const promise = (async () => {
      try {
        const fresh = await fetcher();
        if (isValidData(fresh)) {
          writeSessionSwrCache(cacheKey, fresh);
          if (onBackgroundUpdate) {
            onBackgroundUpdate(fresh);
          }
        }
        return fresh;
      } finally {
        inFlightRevalidations.delete(cacheKey);
      }
    })();

    inFlightRevalidations.set(cacheKey, promise);
    return promise;
  };

  if (cached && isValidData(cached.data)) {
    if (ageMs > freshTtlMs) {
      // Revalidate asynchronously without blocking caller
      void triggerRevalidate().catch(() => {});
    }
    return cached.data;
  }

  return await triggerRevalidate();
}
