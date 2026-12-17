"use client";
import Link from "next/link";
import { useState } from "react";
import { FaceThumb } from "@/components/FaceThumb";
import type { PersonCard } from "@/lib/people";
import { LuSearch } from "react-icons/lu";

const UNNAMED = "__unnamed";

/** "วิน HIE" → "HIE". Names are saved as nickname + house, so the house is the last word. */
const houseOf = (name: string | null) => {
  const last = name?.trim().split(" ").at(-1);
  return name?.includes(" ") && last && last === last.toUpperCase() ? last : null;
};

export function PeopleGrid({ people }: { people: PersonCard[] }) {
  const [q, setQ] = useState("");
  const [house, setHouse] = useState<string | null>(null);

  // One filter chip per house people have actually typed in
  const counts = new Map<string, number>();
  for (const p of people) {
    const h = houseOf(p.person);
    if (h) counts.set(h, (counts.get(h) ?? 0) + 1);
  }
  const houses = [...counts].sort((a, b) => a[0].localeCompare(b[0]));
  const unnamed = people.filter((p) => !p.person).length;

  const query = q.trim().toLowerCase();
  const shown = people.filter(
    (p) =>
      (!house || (house === UNNAMED ? !p.person : houseOf(p.person) === house)) &&
      (!query || p.person?.toLowerCase().includes(query)),
  );

  const chip = (value: string | null, label: string, n: number) => (
    <button
      key={value ?? "all"}
      onClick={() => setHouse(value)}
      className={`rounded-full border px-3 py-1 text-sm ${house === value ? "border-gold bg-gold text-accent-ink" : "border-line text-subtle hover:border-gold/60"}`}
    >
      {label} <span className="opacity-70">{n}</span>
    </button>
  );

  return (
    <>
      <div className="relative mb-3 sm:max-w-xs">
        <LuSearch className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
        <input
          value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นชื่อเล่น"
          className="w-full rounded-md border border-line bg-card pr-4 pl-10 py-2 outline-none focus:border-gold"
        />
      </div>
      <div className="mb-6 flex flex-wrap gap-2">
        {chip(null, "ทั้งหมด", people.length)}
        {houses.map(([h, n]) => chip(h, `บ้าน ${h}`, n))}
        {unnamed > 0 && chip(UNNAMED, "ยังไม่มีชื่อ", unnamed)}
      </div>
      <div className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-5 lg:grid-cols-7">
        {shown.map((p) => (
          <Link key={p.person_id} href={`/people/${p.person_id}`} className="flex flex-col items-center gap-1.5 text-center">
            <FaceThumb face={p} size={88} />
            <span className={`line-clamp-1 text-sm ${p.person ? "font-medium" : "text-subtle italic"}`}>
              {p.person ?? "ยังไม่ใส่ชื่อเล่น"}
            </span>
            <span className="text-xs text-subtle">{p.photos} รูป</span>
          </Link>
        ))}
      </div>
      {!shown.length && <p className="py-10 text-center text-subtle">ไม่เจอชื่อนี้</p>}
    </>
  );
}
