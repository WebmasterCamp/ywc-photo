import "server-only";
import postgres from "postgres";

// Supabase transaction pooler (port 6543) → prepared statements must be off.
// Dashboard strings may carry Prisma's ?pgbouncer=true, which postgres.js would send to the server.
const url = (process.env.DATABASE_URL ?? "").replace(/[?&]pgbouncer=true/, "");
const globalForDb = globalThis as unknown as { sql?: postgres.Sql };
export const sql = globalForDb.sql ?? postgres(url, {
      prepare: false,
      max: 3,
      connect_timeout: 8, // seconds: fail fast instead of hanging a request
      idle_timeout: 20, // drop sockets before the pooler / Hyperdrive kills them silently
      max_lifetime: 60 * 5,
    });
if (process.env.NODE_ENV !== "production") globalForDb.sql = sql;

/** Validates a 512-d embedding from the client and formats it as a pgvector literal. */
export function toVector(v: unknown): string | null {
  if (!Array.isArray(v) || v.length !== 512) return null;
  if (!v.every((x) => typeof x === "number" && Number.isFinite(x) && Math.abs(x) <= 1)) return null;
  return `[${v.join(",")}]`;
}

export type PhotoRow = { id: string; name: string; folder: string; width: number; height: number };
export type FaceBox = PhotoRow & { x1: number; y1: number; x2: number; y2: number };
