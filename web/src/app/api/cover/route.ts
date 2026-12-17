import { invalidate } from "@/lib/cache";
import { sql } from "@/lib/db";

// Pick a person's profile picture: any face of that group (or of a group sharing its name).
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const personId = Number(body.personId);
  const faceId = Number(body.faceId);
  if (!Number.isInteger(personId) || !Number.isInteger(faceId)) return Response.json({ error: "bad request" }, { status: 400 });

  const ok = await sql.begin(async (tx) => {
    const [face] = await tx<{ owner: number; name: string | null }[]>`
      select f.person_id as owner, pe.name
      from photo.faces f join photo.people pe on pe.id = f.person_id
      where f.id = ${faceId}
        and (f.person_id = ${personId}
             or lower(pe.name) = (select lower(name) from photo.people where id = ${personId}))`;
    if (!face) return false;
    // one cover per name: set it on the group owning the face, clear it on its same-name siblings
    await tx`
      update photo.people set cover_face_id = case when id = ${face.owner} then ${faceId}::bigint end
      where id = ${face.owner} or (${face.name}::text is not null and lower(name) = lower(${face.name}))`;
    return true;
  });
  invalidate();
  if (!ok) return Response.json({ error: "รูปนี้ไม่ใช่ของคนนี้" }, { status: 400 });
  return Response.json({ ok: true });
}
