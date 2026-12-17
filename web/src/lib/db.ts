import "server-only";
import postgres from "postgres";
import { getCloudflareContext } from "@opennextjs/cloudflare";

// Workers can't reuse a socket across requests ("Cannot perform I/O on behalf of a different
// request"), so every request gets its own client, keyed by its Cloudflare context object.
// In production HYPERDRIVE pools connections near Supabase; in `next dev` its connection string
// comes from CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE (see .env.example).
const clients = new WeakMap<object, postgres.Sql>();

function client(): postgres.Sql {
  const cf = getCloudflareContext();
  let sql = clients.get(cf.ctx);
  if (!sql) {
    // Dashboard strings may carry Prisma's ?pgbouncer=true, which postgres.js would send to the server.
    const url = cf.env.HYPERDRIVE.connectionString.replace(/[?&]pgbouncer=true/, "");
    // prepare: false keeps the Supabase transaction pooler (port 6543) usable in local dev.
    sql = postgres(url, { prepare: false, max: 3 });
    clients.set(cf.ctx, sql);
  }
  return sql;
}

/** Request-scoped postgres.js client: use exactly like `postgres()` (tagged template, .begin, …). */
export const sql = new Proxy((() => {}) as unknown as postgres.Sql, {
  apply: (_target, _this, args) => Reflect.apply(client() as unknown as (...a: unknown[]) => unknown, undefined, args),
  get: (_target, prop) => {
    const c = client();
    const value = Reflect.get(c, prop);
    return typeof value === "function" ? value.bind(c) : value;
  },
});

/** Validates a 512-d embedding from the client and formats it as a pgvector literal. */
export function toVector(v: unknown): string | null {
  if (!Array.isArray(v) || v.length !== 512) return null;
  if (!v.every((x) => typeof x === "number" && Number.isFinite(x) && Math.abs(x) <= 1)) return null;
  return `[${v.join(",")}]`;
}

export type PhotoRow = { id: string; name: string; folder: string; width: number; height: number };
export type FaceBox = PhotoRow & { x1: number; y1: number; x2: number; y2: number };
