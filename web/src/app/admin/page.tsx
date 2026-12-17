import { connection } from "next/server";
import { FaceThumb } from "@/components/FaceThumb";
import { sql, type FaceBox } from "@/lib/db";
import { ClaimActions, RenameForm } from "./AdminForms";

export const metadata = { title: "Admin — YWC21 Photos" };

type Person = FaceBox & { person_id: number; person: string | null; photos: number };
type Claim = FaceBox & { claim_id: number; claimed: string; current: string | null; created_at: Date };

export default async function Admin() {
  await connection();
  const [claims, people] = await Promise.all([
    sql<Claim[]>`
      select distinct on (c.id)
             c.id as claim_id, c.name as claimed, pe.name as current, c.created_at,
             ph.id, ph.name, ph.folder, ph.width, ph.height, f.x1, f.y1, f.x2, f.y2
      from photo.name_claims c
      join photo.people pe on pe.id = c.person_id
      join photo.faces f on f.person_id = pe.id
      join photo.photos ph on ph.id = f.photo_id
      where c.status = 'pending'
      order by c.id, f.frontal desc, f.score desc`,
    sql<Person[]>`
      select * from (
        select distinct on (pe.id)
               pe.id as person_id, pe.name as person,
               ph.id, ph.name, ph.folder, ph.width, ph.height, f.x1, f.y1, f.x2, f.y2, c.photos
        from photo.people pe
        join photo.faces f on f.person_id = pe.id
        join photo.photos ph on ph.id = f.photo_id
        join (
          select person_id, count(distinct photo_id)::int as photos
          from photo.faces where person_id is not null group by 1
        ) c on c.person_id = pe.id
        order by pe.id, f.frontal desc, f.score desc
      ) t order by photos desc`,
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-8">
      <section>
        <h1 className="mb-1 text-2xl font-bold">ชื่อรอตรวจ ({claims.length})</h1>
        <p className="mb-4 text-sm text-subtle">ชื่อซ้ำกับกลุ่มอื่นแต่ระบบไม่แน่ใจว่าคนเดียวกัน — อนุมัติ = คนเดียวกัน (รวมกลุ่ม) · ปฏิเสธ = คนละคน</p>
        <div className="space-y-2">
          {claims.map((c) => (
            <div key={c.claim_id} className="flex items-center gap-3 rounded-xl border border-line bg-card p-3">
              <FaceThumb face={c} size={56} />
              <div className="flex-1 text-sm">
                <span className="text-subtle line-through">{c.current}</span> → <b>{c.claimed}</b>
                <div className="text-xs text-subtle">{c.created_at.toLocaleString("th-TH")}</div>
              </div>
              <ClaimActions id={c.claim_id} />
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-1 text-2xl font-bold">ทุกกลุ่มหน้า ({people.length})</h2>
        <p className="mb-4 text-sm text-subtle">ตั้ง/แก้ชื่อได้เลย — คนเดียวกันแยก 2 กลุ่ม ใส่ชื่อเดียวกัน หน้า “สมาชิกค่าย” จะรวมให้ · เว้นว่าง = ลบชื่อ</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {people.map((p) => (
            <div key={p.person_id} className="flex items-center gap-3 rounded-xl border border-line bg-card p-3">
              <FaceThumb face={p} size={56} />
              <div className="flex-1">
                <div className="mb-1 text-xs text-subtle">#{p.person_id} · {p.photos} รูป</div>
                <RenameForm id={p.person_id} name={p.person ?? ""} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
