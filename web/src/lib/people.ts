import "server-only";
import { sql, type FaceBox, type PhotoRow } from "./db";

export type PersonCard = FaceBox & { person_id: number; person: string | null; photos: number };

/** One card per name (groups sharing a name are merged), plus one per unnamed group, clearest face as cover. */
export function listPeople() {
  return sql<PersonCard[]>`
    with keyed as (
      select f.photo_id, f.person_id, f.score, f.frontal, f.x1, f.y1, f.x2, f.y2, pe.name,
             coalesce('n:' || lower(pe.name), 'g:' || pe.id) as key
      from photo.faces f join photo.people pe on pe.id = f.person_id
    ),
    counts as (
      select key, max(name) as person, min(person_id) as person_id, count(distinct photo_id)::int as photos
      from keyed group by key
    ),
    covers as (
      select distinct on (key) key, photo_id, x1, y1, x2, y2
      from keyed order by key, frontal desc, score * (x2 - x1) desc
    )
    select c.person_id, c.person, c.photos, ph.id, ph.name, ph.folder, ph.width, ph.height, v.x1, v.y1, v.x2, v.y2
    from counts c join covers v using (key) join photo.photos ph on ph.id = v.photo_id
    order by c.photos desc, c.person_id`;
}

/** A group plus every other group that shares its name. */
export async function getPerson(id: number) {
  const [person] = await sql<{ id: number; name: string | null }[]>`select id, name from photo.people where id = ${id}`;
  if (!person) return null;
  const [photos, [cover]] = await Promise.all([
    sql<PhotoRow[]>`
      select ph.id, ph.name, ph.folder, ph.width, ph.height
      from photo.people pe
      join photo.faces f on f.person_id = pe.id
      join photo.photos ph on ph.id = f.photo_id
      where pe.id = ${id} or (${person.name}::text is not null and lower(pe.name) = lower(${person.name}))
      group by ph.id
      order by ph.folder, ph.name`,
    sql<FaceBox[]>`
      select ph.id, ph.name, ph.folder, ph.width, ph.height, f.x1, f.y1, f.x2, f.y2
      from photo.faces f join photo.photos ph on ph.id = f.photo_id
      where f.person_id = ${id}
      order by f.frontal desc, f.score * (f.x2 - f.x1) desc limit 1`,
  ]);
  return { ...person, photos, cover };
}
