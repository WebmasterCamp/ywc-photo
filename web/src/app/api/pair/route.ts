import { guarded, invalidate } from "@/lib/cache";
import { sql, type FaceBox } from "@/lib/db";
import { mergeGroups } from "@/lib/names";

// Google Photos–style "Same person?" prompts. Only pairs the model can't decide on its own are asked.
const LO = 0.45; // below: clearly different people
const HI = 0.8; //  above: practically certain, but still let people confirm
const VOTES_NEEDED = 2;

type Side = FaceBox & { person_id: number; person: string | null; photos: number };

const validVoter = (v: unknown): v is string => typeof v === "string" && /^[\w-]{8,64}$/.test(v);

// Comparing every group with every other is ~46k pairs (~1s of DB time). Cache the candidate list per
// server instance for a minute; the per-visitor "already voted" filter stays live.
const CACHE_MS = 60_000;
let candidates: { at: number; pairs: [number, number][] } | null = null;

async function candidatePairs() {
  if (candidates && Date.now() - candidates.at < CACHE_MS) return candidates.pairs;
  const rows = await sql<{ a: number; b: number }[]>`
    with c as (
      select person_id as id, avg(embedding) as e from photo.faces where person_id is not null and frontal group by 1
    ), p as (
      select a.id as a, b.id as b, 1 - (a.e <=> b.e) as sim from c a join c b on a.id < b.id
    )
    select a, b from p
    where sim between ${LO} and ${HI}
      and not exists (select 1 from photo.pair_decisions d where d.a = p.a and d.b = p.b)`;
  candidates = { at: Date.now(), pairs: rows.map((r) => [r.a, r.b]) };
  return candidates.pairs;
}

export const GET = guarded(async (req: Request) => {
  const voter = new URL(req.url).searchParams.get("voter");
  if (!validVoter(voter)) return Response.json({ error: "bad voter" }, { status: 400 });

  const voted = new Set(
    (await sql<{ a: number; b: number }[]>`select a, b from photo.pair_votes where voter = ${voter}`).map((r) => `${r.a}-${r.b}`),
  );
  // Two tries: a cached pair may point at a group merged since → refresh the cache and pick again
  let sides: Side[] = [];
  for (let attempt = 0; attempt < 2 && sides.length !== 2; attempt++) {
    if (attempt) candidates = null;
    const open = (await candidatePairs()).filter(([a, b]) => !voted.has(`${a}-${b}`));
    const picked = open[Math.floor(Math.random() * open.length)];
    if (!picked) break;
    sides = await sql<Side[]>`
      select distinct on (pe.id) pe.id as person_id, pe.name as person,
             ph.id, ph.name, ph.folder, ph.width, ph.height, f.x1, f.y1, f.x2, f.y2,
             (select count(distinct photo_id) from photo.faces where person_id = pe.id)::int as photos
      from photo.people pe
      join photo.faces f on f.person_id = pe.id
      join photo.photos ph on ph.id = f.photo_id
      where pe.id in (${picked[0]}, ${picked[1]})
      order by pe.id, f.id = pe.cover_face_id desc, f.frontal desc, f.score * (f.x2 - f.x1) desc`;
  }
  if (sides.length !== 2) return Response.json({ pair: null }, { headers: { "cache-control": "no-store" } });
  return Response.json({ pair: sides }, { headers: { "cache-control": "no-store" } });
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const [a, b] = [Number(body.a), Number(body.b)].sort((x, y) => x - y);
  if (!Number.isInteger(a) || !Number.isInteger(b) || a === b || typeof body.same !== "boolean" || !validVoter(body.voter)) {
    return Response.json({ error: "bad request" }, { status: 400 });
  }

  const result = await sql.begin(async (tx) => {
    const groups = await tx<{ id: number; name: string | null; faces: number }[]>`
      select pe.id, pe.name, (select count(*) from photo.faces where person_id = pe.id)::int as faces
      from photo.people pe where pe.id in (${a}, ${b}) for update`;
    if (groups.length !== 2) return "gone" as const; // one side was merged meanwhile

    await tx`
      insert into photo.pair_votes (a, b, voter, same) values (${a}, ${b}, ${body.voter}, ${body.same})
      on conflict (a, b, voter) do update set same = excluded.same, created_at = now()`;
    const [t] = await tx<{ yes: number; no: number }[]>`
      select count(*) filter (where same)::int as yes, count(*) filter (where not same)::int as no
      from photo.pair_votes where a = ${a} and b = ${b}`;

    if (t.yes >= VOTES_NEEDED && t.yes >= t.no * 2) {
      // Merge the smaller group into the bigger one, keeping whichever name exists
      const [to, from] = groups.sort((x, y) => y.faces - x.faces);
      if (!to.name && from.name) await tx`update photo.people set name = ${from.name} where id = ${to.id}`;
      await mergeGroups(tx, from.id, to.id);
      candidates = null; // group ids changed
      return "merged" as const;
    }
    if (t.no >= VOTES_NEEDED && t.no >= t.yes * 2) {
      await tx`insert into photo.pair_decisions (a, b) values (${a}, ${b}) on conflict do nothing`;
      candidates = null;
      return "different" as const;
    }
    return "recorded" as const;
  });
  if (result === "merged") invalidate();
  return Response.json({ result });
}
