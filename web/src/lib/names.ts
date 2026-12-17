import "server-only";
import type postgres from "postgres";

export type NameResult = { status: "applied" | "same" | "merged" | "taken" | "pending"; personId: number };

// Cosine similarity between two groups' average faces. Calibrated on the real camp data:
// most pairs of different groups sit at 0–0.3; ≥0.6 is almost always one person split in two.
const SAME_PERSON = 0.6;
const OTHER_PERSON = 0.45;

const clean = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");

/** "วิน" + "hie" → "วิน HIE"; house is optional but helps keep nicknames unique. */
export function composeName(nickname: unknown, house: unknown): string | null {
  const nick = clean(nickname);
  const h = clean(house).toUpperCase();
  if (!nick || nick.length > 30 || h.length > 20) return null;
  return h ? `${nick} ${h}` : nick;
}

/** Moves every face (and name history) of group `from` into `to`, then drops `from`. */
export async function mergeGroups(tx: postgres.TransactionSql, from: number, to: number) {
  await tx`update photo.faces set person_id = ${to} where person_id = ${from}`;
  await tx`update photo.name_claims set person_id = ${to} where person_id = ${from}`;
  await tx`delete from photo.people where id = ${from}`;
}

/**
 * Anyone can (re)name any group. If another group already has that name:
 *   faces look alike   → same person split in two → merge
 *   faces look different → two people, same name → refuse, ask for a different name
 *   unsure              → queue for admin
 */
export async function applyName(tx: postgres.TransactionSql, personId: number, name: string): Promise<NameResult | null> {
  const [person] = await tx<{ name: string | null }[]>`select name from photo.people where id = ${personId} for update`;
  if (!person) return null;
  if (person.name?.toLowerCase() === name.toLowerCase()) return { status: "same", personId };

  const [twin] = await tx<{ id: number; sim: number | null }[]>`
    select o.id,
           1 - ((select avg(embedding) from photo.faces where person_id = ${personId})
                <=> (select avg(embedding) from photo.faces where person_id = o.id)) as sim
    from photo.people o
    where lower(o.name) = lower(${name}) and o.id <> ${personId}
    order by sim desc nulls last
    limit 1`;

  if (twin) {
    const sim = twin.sim ?? 0;
    if (sim >= SAME_PERSON) {
      await mergeGroups(tx, personId, twin.id);
      await tx`insert into photo.name_claims (person_id, name, status) values (${twin.id}, ${name}, 'applied')`;
      return { status: "merged", personId: twin.id };
    }
    if (sim < OTHER_PERSON) return { status: "taken", personId };
    await tx`insert into photo.name_claims (person_id, name) values (${personId}, ${name})`;
    return { status: "pending", personId };
  }

  await tx`update photo.people set name = ${name} where id = ${personId}`;
  await tx`insert into photo.name_claims (person_id, name, status) values (${personId}, ${name}, 'applied')`;
  return { status: "applied", personId };
}
