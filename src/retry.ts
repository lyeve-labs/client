/**
 * Automatic retry with exponential backoff and jitter.
 *
 * Wraps fetch to retry on transient errors (429, 5xx, network failures).
 * Uses "full jitter" backoff: `random(0, min(cap, base * 2^attempt))`, and
 * waits at least as long as a 429 or 503 asks in its Retry-After header.
 *
 * A 429 is retried for every method, because the server refused it before
 * doing any work. After a 5xx or a network failure a POST or PATCH may still
 * have reached the server, so it is retried only when it carries an
 * Idempotency-Key header, which lets the server answer a repeat without
 * performing it twice. Every other method is retried as before.
 *
 * Usage:
 *   const fetchWithRetry = createRetryFetch(fetch, {
 *     maxRetries: 3,
 *     baseDelay: 1000,
 *     maxDelay: 30000,
 *     retryOn: [429, 500, 502, 503, 504],
 *     onRetry: (attempt, err, delay) => console.warn(`Retry ${attempt} in ${delay}ms`),
 *   });
 *   const res = await fetchWithRetry(url, init);
 */

export interface RetryConfig {
  /** Maximum number of retry attempts (default: 3). */
  maxRetries?: number;
  /** Base delay in ms before first retry (default: 1000). */
  baseDelay?: number;
  /**
   * Maximum delay in ms between retries (default: 30000). A Retry-After
   * longer than this, or one that would carry the request past the client's
   * 15 s default timeout, is not waited out: the response is returned as is.
   */
  maxDelay?: number;
  /** HTTP status codes that trigger a retry (default: [429, 500, 502, 503, 504]). */
  retryOn?: number[];
  /** If true, retry on network/abort errors as well (default: true). */
  retryOnNetworkError?: boolean;
  /** Called before each retry with (attempt, error, delayMs). */
  onRetry?: (attempt: number, error: unknown, delayMs: number) => void;
}

const DEFAULT_RETRY_ON = [429, 500, 502, 503, 504];

function jitter(cap: number): number {
  return Math.floor(Math.random() * cap);
}

function backoff(attempt: number, base: number, max: number): number {
  return jitter(Math.min(max, base * Math.pow(2, attempt)));
}

/** The client's default request timeout, which a Retry-After wait must not outlast. */
const DEFAULT_DEADLINE_MS = 15_000;

/**
 * Whether resending the request after it may have reached the server could
 * perform a write twice: a POST or PATCH with no Idempotency-Key.
 */
function mayRepeatWrite(input: RequestInfo | URL, init?: RequestInit): boolean {
  const request = input instanceof Request ? input : undefined;
  const method = (init?.method ?? request?.method ?? "GET").toUpperCase();
  if (method !== "POST" && method !== "PATCH") return false;
  return !new Headers(init?.headers ?? request?.headers).has("Idempotency-Key");
}

/**
 * The wait in ms a 429 or 503 asks for in Retry-After, given in seconds or
 * as an HTTP date, or undefined when it asks for none.
 */
function retryAfterMs(res: Response): number | undefined {
  if (res.status !== 429 && res.status !== 503) return undefined;
  const value = res.headers.get("Retry-After")?.trim();
  if (!value) return undefined;
  if (/^\d+$/.test(value)) return Number(value) * 1000;
  const at = Date.parse(value);
  return Number.isNaN(at) ? undefined : Math.max(0, at - Date.now());
}

/** Sleep for `ms` milliseconds, respecting an AbortSignal. */
async function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new DOMException("Aborted", "AbortError"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Create a fetch wrapper that automatically retries on transient failures.
 *
 * Retry logic:
 * 1. If the response status is in `retryOn`, read+discard the body, then retry.
 * 2. If the request threw a network/abort error and `retryOnNetworkError` is true,
 *    retry.
 * 3. Exponential backoff with full jitter, and never shorter than a 429 or
 *    503 asks in Retry-After.
 * 4. Respects AbortSignal : aborts cancel the current attempt and skip remaining
 *    retries, so no retry starts past the caller's deadline.
 * 5. A Retry-After longer than `maxDelay`, or past the 15 s default timeout,
 *    returns the response instead of waiting.
 * 6. A POST or PATCH without an Idempotency-Key is retried only on a 429.
 */
export function createRetryFetch(
  fetchImpl: typeof globalThis.fetch,
  config?: RetryConfig,
): typeof globalThis.fetch {
  const maxRetries = config?.maxRetries ?? 3;
  const baseDelay = config?.baseDelay ?? 1000;
  const maxDelay = config?.maxDelay ?? 30000;
  const retryOn = config?.retryOn ?? DEFAULT_RETRY_ON;
  const retryOnNetworkError = config?.retryOnNetworkError ?? true;

  return async (input: RequestInfo | URL, init?: RequestInit) => {
    let lastError: unknown;
    const signal = init?.signal;
    const unsafe = mayRepeatWrite(input, init);
    const started = Date.now();

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      let wait: number | undefined;
      try {
        let resolvedInit = init;
        if (attempt > 0 && init?.body) {
          resolvedInit = { ...init, body: await cloneBody(init.body) };
        }

        const res = await fetchImpl(input, resolvedInit);

        if (!retryOn.includes(res.status) || attempt === maxRetries) {
          return res;
        }
        if (unsafe && res.status !== 429) return res;
        wait = retryAfterMs(res);
        if (
          wait !== undefined &&
          (wait > maxDelay ||
            Date.now() - started + wait >= DEFAULT_DEADLINE_MS)
        )
          return res;

        // Drain the body so the connection can be reused
        await drainBody(res);
        lastError = new Error(`HTTP ${res.status}`);
      } catch (err) {
        if (signal?.aborted) throw err;

        if (unsafe || !retryOnNetworkError || attempt === maxRetries) throw err;
        lastError = err;
      }

      const delay = Math.max(backoff(attempt, baseDelay, maxDelay), wait ?? 0);
      config?.onRetry?.(attempt + 1, lastError, delay);
      await sleep(delay, signal ?? undefined);
    }

    throw lastError;
  };
}

async function cloneBody(body: BodyInit | null): Promise<BodyInit | null> {
  if (body === null || body === undefined) return null;
  if (typeof body === "string") return body;
  if (body instanceof URLSearchParams) return new URLSearchParams(body);
  if (body instanceof FormData) return body;
  if (body instanceof Blob) return body;
  if (body instanceof ArrayBuffer) return body.slice(0);
  if (body instanceof ReadableStream) {
    throw new Error(
      "Cannot retry a request with a ReadableStream body. Use string or JSON.",
    );
  }
  if (ArrayBuffer.isView(body)) {
    return new Uint8Array(
      body.buffer,
      body.byteOffset,
      body.byteLength,
    ).slice();
  }
  return body;
}

async function drainBody(res: Response): Promise<void> {
  try {
    await res.body?.cancel();
  } catch {
    // Best effort
  }
}
