import "server-only";

// Per-instance (Worker isolate / Node process) memory cache for read-only DB results.
// It shares one in-flight query between concurrent requests and serves the last good value
// when the database hiccups, so a burst of visitors does not become a burst of queries.
// Mutating routes call invalidate(); other instances catch up when their TTL runs out.

type Entry = { at: number; value?: unknown; pending?: Promise<unknown> };
const globalForCache = globalThis as unknown as { __ywcCache?: Map<string, Entry> };
const store = (globalForCache.__ywcCache ??= new Map<string, Entry>());
const MAX_ENTRIES = 500;

export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit?.pending) return hit.pending as Promise<T>;
  if (hit && "value" in hit && Date.now() - hit.at < ttlMs) return hit.value as T;

  const pending = load().then(
    (value) => {
      store.set(key, { at: Date.now(), value });
      return value;
    },
    (err) => {
      // serve the stale value rather than fail, if we have one
      if (hit && "value" in hit) {
        store.set(key, { at: hit.at, value: hit.value });
        return hit.value as T;
      }
      store.delete(key);
      throw err;
    },
  );
  if (store.size >= MAX_ENTRIES) store.delete(store.keys().next().value as string);
  store.set(key, { at: hit?.at ?? 0, value: hit?.value, pending });
  return pending;
}

/** Drop cached reads, all of them or those whose key starts with `prefix`. */
export function invalidate(prefix = "") {
  for (const k of [...store.keys()]) if (k.startsWith(prefix)) store.delete(k);
}

/** Reject if the database does not answer in time, so the request ends instead of hanging. */
export function withTimeout<T>(p: Promise<T>, ms = 8000): Promise<T> {
  let t: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, rej) => {
    t = setTimeout(() => rej(new Error("db timeout")), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(t)) as Promise<T>;
}

/** Wrap a route handler: any DB/connection error becomes a 503 JSON answer instead of an unhandled rejection. */
export function guarded<A extends unknown[]>(handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await withTimeout(handler(...args), 15000);
    } catch (err) {
      console.error("route error:", err instanceof Error ? err.message : err);
      return Response.json({ error: "temporarily unavailable" }, { status: 503, headers: { "cache-control": "no-store", "retry-after": "2" } });
    }
  };
}
