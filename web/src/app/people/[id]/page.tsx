import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PhotoGrid } from "@/components/PhotoGrid";
import { houseLogo, houseOf, HOUSES } from "@/lib/houses";
import { FaceThumb } from "@/components/FaceThumb";
import { cardsByName, friendsOf, getPerson, listPeople } from "@/lib/people";
import { CoverPicker } from "./CoverPicker";
import { NameForm } from "./NameForm";
import { LuArrowLeft } from "react-icons/lu";

export default async function Person({ params }: PageProps<"/people/[id]">) {
  await connection();
  const id = Number((await params).id);
  const person = Number.isInteger(id) ? await getPerson(id) : null;
  if (!person) notFound();
  const [people, friends] = person.name ? await Promise.all([listPeople(), friendsOf(person.name)]) : [[], []];
  const byName = cardsByName(people);
  const me = byName.get(person.name?.toLowerCase() ?? "")?.person_id ?? person.id; // the id /find knows this name by
  const buddies = friends.flatMap((f) => (byName.has(f.key) ? [{ ...byName.get(f.key)!, together: f.photos }] : []));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <Link href="/people" className="inline-flex items-center gap-1 text-sm text-subtle hover:text-gold"><LuArrowLeft /> สมาชิกค่าย</Link>
      <div className="mt-4 mb-8 flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
        <CoverPicker personId={person.id} cover={person.cover} faces={person.faces} />
        <div className="w-full flex-1">
          <h1 className="flex items-center gap-3 text-3xl">
            {person.name ?? "ยังไม่ใส่ชื่อเล่น"}
            {houseOf(person.name) && (
              <span className="flex items-center gap-1.5 rounded-full border border-gold/50 py-0.5 pr-3 pl-1 font-sans text-sm text-gold">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={houseLogo(houseOf(person.name)!)!} alt="" className="size-7 object-contain" />
                {HOUSES[houseOf(person.name)!]}
              </span>
            )}
          </h1>
          <p className="mt-1 mb-4 text-subtle">{person.photos.length} รูป — กดรูปเพื่อเปิด/ดาวน์โหลดจาก Drive</p>
          <div className="rounded-lg border border-line bg-card p-4 text-left">
            <p className="mb-3 text-sm text-subtle">
              {person.name ? "ชื่อไม่ถูก? แก้ได้เลย" : "รู้จักคนนี้มั้ย? ใส่ชื่อเล่นให้หน่อย"}
            </p>
            <NameForm personId={person.id} />
          </div>
        </div>
      </div>
      {buddies.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-xl">ถ่ายรูปด้วยกันบ่อยสุด</h2>
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:-mx-8 sm:px-8">
            {buddies.map((b) => (
              <Link
                key={b.person_id}
                href={`/find?with=${me},${b.person_id}`}
                className="flex shrink-0 items-center gap-2 rounded-full border border-line bg-card py-1 pr-4 pl-1 transition hover:border-gold/60"
              >
                <FaceThumb face={b} size={40} />
                <span className="leading-tight">
                  <span className="block text-sm">{b.person}</span>
                  <span className="block text-xs text-subtle">{b.together} รูป</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
      <PhotoGrid photos={person.photos} />
    </div>
  );
}
