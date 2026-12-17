import { invalidate } from "@/lib/cache";
import { sql } from "@/lib/db";
import { mergeGroups } from "@/lib/names";

// Protected by basic auth in src/proxy.ts
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const id = Number(body.id);
  if (!Number.isInteger(id)) return Response.json({ error: "bad id" }, { status: 400 });

  switch (body.action) {
    case "approve":
      await sql.begin(async (tx) => {
        const [c] = await tx<{ person_id: number; name: string }[]>`
          update photo.name_claims set status = 'approved' where id = ${id} and status = 'pending'
          returning person_id, name`;
        if (!c) return;
        // Approving an "unsure duplicate" = same person → merge into the group that already has the name
        const [twin] = await tx<{ id: number }[]>`
          select id from photo.people where lower(name) = lower(${c.name}) and id <> ${c.person_id} limit 1`;
        if (twin) await mergeGroups(tx, c.person_id, twin.id);
        else await tx`update photo.people set name = ${c.name} where id = ${c.person_id}`;
      });
      break;
    case "reject":
      await sql`update photo.name_claims set status = 'rejected' where id = ${id} and status = 'pending'`;
      break;
    case "rename": {
      const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
      if (name.length > 60) return Response.json({ error: "ชื่อยาวเกิน" }, { status: 400 });
      await sql`update photo.people set name = ${name || null} where id = ${id}`;
      break;
    }
    default:
      return Response.json({ error: "bad action" }, { status: 400 });
  }
  invalidate();
  return Response.json({ ok: true });
}
