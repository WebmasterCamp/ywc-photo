import { cached, guarded } from "@/lib/cache";
import { sql } from "@/lib/db";

// Who is in this photo: grouped faces with their boxes (2048-px frame, same as photo.width/height).
export const GET = guarded(async (req: Request) => {
  const id = new URL(req.url).searchParams.get("photo") ?? "";
  if (!/^[\w-]{10,100}$/.test(id)) return Response.json({ error: "bad id" }, { status: 400 });
  const faces = await cached(`faces:${id}`, 60_000, () => sql<{ person_id: number; person: string | null; x1: number; y1: number; x2: number; y2: number }[]>`
    select f.person_id, pe.name as person, f.x1, f.y1, f.x2, f.y2
    from photo.faces f join photo.people pe on pe.id = f.person_id
    where f.photo_id = ${id}
    order by f.x1`);
  return Response.json({ faces }, { headers: { "cache-control": "public, max-age=60, s-maxage=60, stale-while-revalidate=300" } });
});
