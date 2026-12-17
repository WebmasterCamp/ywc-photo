import { sql, type PhotoRow } from "@/lib/db";

const ids = (s: string | null) =>
  [...new Set((s ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 10);

// ?with=1,2&without=3 → photos where everyone in `with` appears and nobody in `without` does.
// Each id stands for its whole name (every group sharing that name), same as the person page.
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const want = ids(q.get("with"));
  const skip = ids(q.get("without")).filter((n) => !want.includes(n));
  if (!want.length) return Response.json({ error: "pick someone" }, { status: 400 });

  const all = `{${[...want, ...skip].join(",")}}`;
  const photos = await sql<PhotoRow[]>`
    with groups as (
      select r.id as req, pe.id as pid
      from unnest(${all}::int[]) r(id)
      join photo.people p0 on p0.id = r.id
      join photo.people pe on pe.id = p0.id or (p0.name is not null and lower(pe.name) = lower(p0.name))
    ),
    hits as (
      select f.photo_id
      from photo.faces f join groups g on g.pid = f.person_id
      where g.req = any(${`{${want.join(",")}}`}::int[])
      group by f.photo_id
      having count(distinct g.req) = ${want.length}
    )
    select ph.id, ph.name, ph.folder, ph.width, ph.height
    from hits join photo.photos ph on ph.id = hits.photo_id
    where not exists (
      select 1 from photo.faces f join groups g on g.pid = f.person_id
      where f.photo_id = ph.id and g.req = any(${`{${skip.join(",")}}`}::int[])
    )
    order by ph.folder, ph.name`;
  return Response.json({ photos });
}
