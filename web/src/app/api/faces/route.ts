import { sql } from "@/lib/db";

// Every face in this photo with its box (2048-px frame, same as photo.width/height); person_id null = not identified.
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("photo") ?? "";
  if (!/^[\w-]{10,100}$/.test(id)) return Response.json({ error: "bad id" }, { status: 400 });
  const faces = await sql<{ person_id: number | null; person: string | null; x1: number; y1: number; x2: number; y2: number }[]>`
    select f.person_id, pe.name as person, f.x1, f.y1, f.x2, f.y2
    from photo.faces f left join photo.people pe on pe.id = f.person_id
    where f.photo_id = ${id}
    order by f.x1`;
  return Response.json({ faces }, { headers: { "cache-control": "no-store" } });
}
