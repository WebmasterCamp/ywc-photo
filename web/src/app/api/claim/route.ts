import { invalidate } from "@/lib/cache";
import { sql, toVector } from "@/lib/db";
import { applyName, composeName } from "@/lib/names";

// "This is me" from a selfie. Only the name ↔ face-group link is stored; never the selfie or its embedding.
const CLAIM_SIM = 0.45; // stricter than search: a wrong claim renames someone else

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const vec = toVector(body.embedding);
  const name = composeName(body.nickname, body.house);
  if (!vec || !name) return Response.json({ error: "ใส่ชื่อเล่นก่อน" }, { status: 400 });
  if (body.consent !== true) return Response.json({ error: "ต้องกดยินยอมก่อน" }, { status: 400 });

  const result = await sql.begin(async (tx) => {
    const matches = await tx<{ id: number; person_id: number | null; sim: number }[]>`
      select id, person_id, 1 - (embedding <=> ${vec}::extensions.vector) as sim
      from photo.faces
      order by embedding <=> ${vec}::extensions.vector
      limit 30`;
    const hits = matches.filter((m) => m.sim >= CLAIM_SIM);
    if (!hits.length) return { status: "no_match" as const };

    // Weighted vote: which known group do the closest faces belong to?
    const votes = new Map<number, number>();
    for (const h of hits) if (h.person_id) votes.set(h.person_id, (votes.get(h.person_id) ?? 0) + h.sim);
    const personId = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (personId) return applyName(tx, personId, name);

    // Faces were never grouped (seen in too few photos) → start a new group from them
    const [p] = await tx<{ id: number }[]>`insert into photo.people (name) values (${name}) returning id`;
    const ids = hits.filter((h) => !h.person_id).map((h) => h.id);
    await tx`update photo.faces set person_id = ${p.id} where id = any(${ids}::bigint[])`;
    await tx`insert into photo.name_claims (person_id, name, status) values (${p.id}, ${name}, 'applied')`;
    return { status: "applied" as const, personId: p.id };
  });

  invalidate();
  return Response.json(result);
}
