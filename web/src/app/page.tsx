import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { DriveImg } from "@/components/DriveImg";
import { MemberDock } from "@/components/MemberDock";
import { PairCard } from "@/components/PairCard";
import { PairQuiz } from "@/components/PairQuiz";
import { sql, type PhotoRow } from "@/lib/db";
import { cardsByName, listPeople, topPairs } from "@/lib/people";
import { LuChevronRight, LuImages, LuScanFace, LuUsers } from "react-icons/lu";

export default async function Home() {
  await connection();
  const [[hero], [stats], people, pairs] = await Promise.all([
    sql<PhotoRow[]>`select id, name, folder, width, height from photo.photos where width > height order by random() limit 1`,
    sql<{ photos: number; people: number }[]>`
      select (select count(*) from photo.photos)::int as photos,
             (select count(distinct lower(name)) from photo.people where name is not null)::int as people`,
    listPeople(),
    topPairs(20),
  ]);
  const byName = cardsByName(people);
  const duos = pairs.filter((p) => byName.has(p.a) && byName.has(p.b)).slice(0, 10);

  return (
    <>
      {/* Hero */}
      <section className="relative isolate flex min-h-[68vh] items-end overflow-hidden">
        {hero && (
          <DriveImg id={hero.id} width={2048} loading="eager" className="absolute inset-0 -z-10 h-full w-full object-cover" />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/60 to-background/10" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-background/90 via-background/30 to-transparent" />
        <div className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-8">
          <Image src="/logo-compass.webp" alt="Young Webmaster Camp 21" width={488} height={319} priority className="h-24 w-auto sm:h-32" />
          <h1 className="mt-3 max-w-2xl text-4xl leading-tight sm:text-6xl">บันทึกการเดินทาง<br />YWC21</h1>
          <p className="mt-1 text-sm text-subtle">
            {stats.photos.toLocaleString()} รูป{stats.people ? ` · ${stats.people} คนที่ลงทะเบียนแล้ว` : ""}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/find" className="flex items-center gap-2 rounded-md bg-accent px-6 py-3 font-medium text-accent-ink transition hover:opacity-90">
              <LuScanFace className="size-5" />
              ค้นหารูป
            </Link>
            <Link href="/people" className="flex items-center gap-2 rounded-md border border-gold/60 px-6 py-3 font-medium text-gold transition hover:bg-gold/10">
              <LuUsers className="size-5" />
              สมาชิกค่าย
            </Link>
            <Link href="/photos" className="flex items-center gap-2 rounded-md border border-gold/60 px-6 py-3 font-medium text-gold transition hover:bg-gold/10">
              <LuImages className="size-5" />
              รูปทั้งหมด
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-8">
        {people.length > 0 && (
          <Row title="สมาชิกค่าย" href="/people">
            <MemberDock people={people.slice(0, 30)} />
          </Row>
        )}

        {duos.length > 0 && (
          <Row title="คู่ซี้ประจำค่าย" href="/duo">
            {duos.map((d, i) => (
              <div key={d.a + d.b} className="w-72 shrink-0 snap-start">
                <PairCard a={byName.get(d.a)!} b={byName.get(d.b)!} photos={d.photos} rank={i + 1} />
              </div>
            ))}
          </Row>
        )}

        <PairQuiz />

        {!stats.photos && (
          <p className="py-16 text-center text-subtle">รูปค่ายกำลังจะมา — ทีมงานกำลังอัปโหลดอยู่ 📸</p>
        )}
      </div>
    </>
  );
}

function Row({ title, href, children }: { title: string; href: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-baseline gap-3">
        <h2 className="text-xl sm:text-2xl">{title}</h2>
        <Link href={href} className="ml-auto flex shrink-0 items-center gap-0.5 text-sm text-subtle hover:text-gold">
          ดูทั้งหมด <LuChevronRight />
        </Link>
      </div>
      <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 py-2 sm:-mx-8 sm:px-8">{children}</div>
    </section>
  );
}
