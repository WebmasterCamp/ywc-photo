"use client";
import { useState } from "react";
import { PairCard } from "@/components/PairCard";
import type { Pair, PersonCard } from "@/lib/people";

type Row = { a: PersonCard; b: PersonCard; photos: number };

/** Staff are named "พี่<nickname>" (campers get "<nickname> <HOUSE>"). */
const isStaff = (p: PersonCard) => !!p.person?.startsWith("พี่");
const FILTERS = {
  all: { label: "ทั้งหมด", keep: () => true },
  campers: { label: "น้องค่าย", keep: (r: Row) => !isStaff(r.a) && !isStaff(r.b) },
  staff: { label: "พี่ Staff", keep: (r: Row) => isStaff(r.a) && isStaff(r.b) },
  mixed: { label: "พี่กับน้อง", keep: (r: Row) => isStaff(r.a) !== isStaff(r.b) },
} satisfies Record<string, { label: string; keep: (r: Row) => boolean }>;

export function DuoList({ people, pairs }: { people: PersonCard[]; pairs: Pair[] }) {
  const byName = new Map(people.map((p) => [p.person!.toLowerCase(), p]));
  const rows = pairs.flatMap(({ a, b, photos }) =>
    byName.has(a) && byName.has(b) ? [{ a: byName.get(a)!, b: byName.get(b)!, photos }] : [],
  );
  const [filter, setFilter] = useState<keyof typeof FILTERS>("all");
  const shown = rows.filter(FILTERS[filter].keep).slice(0, 50);

  return (
    <>
      <div className="mb-6 flex flex-wrap gap-2">
        {(Object.keys(FILTERS) as (keyof typeof FILTERS)[]).map((k) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={`rounded-full border px-3 py-1 text-sm ${filter === k ? "border-gold bg-gold text-accent-ink" : "border-line text-subtle hover:border-gold/60"}`}
          >
            {FILTERS[k].label}
          </button>
        ))}
      </div>
      {shown.length ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {shown.map((r, i) => (
            <PairCard key={`${r.a.person_id}-${r.b.person_id}`} {...r} rank={i + 1} />
          ))}
        </div>
      ) : (
        <p className="py-10 text-center text-subtle">ยังไม่มีคู่ในหมวดนี้</p>
      )}
    </>
  );
}
