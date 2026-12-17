import "server-only";
import { sql, type FaceBox, type PhotoRow } from "./db";

export type PersonCard = FaceBox & { person_id: number; person: string | null; photos: number };
export type PersonFace = FaceBox & { face_id: number };

/** One card per name (groups sharing a name are merged), plus one per unnamed group. Cover = chosen face, else the clearest. */
export function listPeople() {
  return sql<PersonCard[]>`
    with keyed as (
      select f.photo_id, f.person_id, f.score, f.frontal, f.x1, f.y1, f.x2, f.y2, pe.name,
             f.id = pe.cover_face_id as is_cover,
             coalesce('n:' || lower(pe.name), 'g:' || pe.id) as key
      from photo.faces f join photo.people pe on pe.id = f.person_id
    ),
    counts as (
      select key, max(name) as person, min(person_id) as person_id, count(distinct photo_id)::int as photos
      from keyed group by key
    ),
    covers as (
      select distinct on (key) key, photo_id, x1, y1, x2, y2
      from keyed order by key, is_cover desc, frontal desc, score * (x2 - x1) desc
    )
    select c.person_id, c.person, c.photos, ph.id, ph.name, ph.folder, ph.width, ph.height, v.x1, v.y1, v.x2, v.y2
    from counts c join covers v using (key) join photo.photos ph on ph.id = v.photo_id
    order by c.photos desc, c.person_id`;
}

/** A group plus every other group that shares its name, with its cover and the faces to choose a new cover from. */
export async function getPerson(id: number) {
  const [person] = await sql<{ id: number; name: string | null }[]>`select id, name from photo.people where id = ${id}`;
  if (!person) return null;
  // this group + groups that share its name
  const related = sql`
    select id from photo.people
    where id = ${id} or (${person.name}::text is not null and lower(name) = lower(${person.name}))`;
  const [photos, faces] = await Promise.all([
    sql<PhotoRow[]>`
      select ph.id, ph.name, ph.folder, ph.width, ph.height
      from photo.faces f join photo.photos ph on ph.id = f.photo_id
      where f.person_id in (${related})
      group by ph.id
      order by ph.folder, ph.name`,
    // chosen cover first, then this group's clearest front-facing faces
    sql<PersonFace[]>`
      select f.id as face_id, ph.id, ph.name, ph.folder, ph.width, ph.height, f.x1, f.y1, f.x2, f.y2
      from photo.faces f join photo.photos ph on ph.id = f.photo_id
      where f.person_id in (${related})
      order by f.id in (select cover_face_id from photo.people where id in (${related})) desc,
               f.person_id = ${id} desc, f.frontal desc, f.score * (f.x2 - f.x1) desc
      limit 120`,
  ]);
  return { ...person, photos, cover: faces[0] as PersonFace | undefined, faces };
}

export type Pair = { a: string; b: string; photos: number };

/** Named people (by lowercased name) who appear in the most photos together. */
export function topPairs(limit = 100) {
  return sql<Pair[]>`
    with named as (
      select distinct f.photo_id, lower(pe.name) as key
      from photo.faces f join photo.people pe on pe.id = f.person_id
      where pe.name is not null
    )
    select a.key as a, b.key as b, count(*)::int as photos
    from named a join named b on a.photo_id = b.photo_id and a.key < b.key
    group by 1, 2
    order by photos desc, 1, 2
    limit ${limit}`;
}

/** Who shares the most photos with this name. */
export function friendsOf(name: string, limit = 8) {
  return sql<{ key: string; photos: number }[]>`
    with named as (
      select distinct f.photo_id, lower(pe.name) as key
      from photo.faces f join photo.people pe on pe.id = f.person_id
      where pe.name is not null
    )
    select b.key, count(*)::int as photos
    from named a join named b on a.photo_id = b.photo_id and b.key <> a.key
    where a.key = lower(${name})
    group by 1
    order by photos desc, 1
    limit ${limit}`;
}

/** Look up a listPeople() card by the lowercased name used in topPairs / friendsOf. */
export const cardsByName = (people: PersonCard[]) =>
  new Map(people.filter((p) => p.person).map((p) => [p.person!.toLowerCase(), p]));
