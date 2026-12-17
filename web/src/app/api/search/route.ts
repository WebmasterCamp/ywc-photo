import { guarded } from "@/lib/cache";
import { sql, toVector, type PhotoRow } from "@/lib/db";

// Selfie embedding in → photos containing a matching face out. The selfie itself never reaches the server.
export const POST = guarded(async (req: Request) => {
  const body = await req.json().catch(() => ({}));
  const vec = toVector(body.embedding);
  if (!vec) return Response.json({ error: "bad embedding" }, { status: 400 });
  const threshold = Math.min(0.9, Math.max(0.2, Number(body.threshold) || 0.4));

  const photos = await sql<(PhotoRow & { sim: number })[]>`
    select p.id, p.name, p.folder, p.width, p.height,
           max(1 - (f.embedding <=> ${vec}::extensions.vector)) as sim
    from photo.faces f
    join photo.photos p on p.id = f.photo_id
    where 1 - (f.embedding <=> ${vec}::extensions.vector) >= ${threshold}
    group by p.id
    order by sim desc
    limit 300`;
  return Response.json({ photos });
});