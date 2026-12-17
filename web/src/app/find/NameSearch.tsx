"use client";
import Link from "next/link";
import { useState } from "react";
import { FaceThumb } from "@/components/FaceThumb";
import type { PersonCard } from "@/lib/people";
import { LuSearch } from "react-icons/lu";

/** Type your nickname → jump to your page. Only named people are searchable. */
export function NameSearch({ people }: { people: PersonCard[] }) {
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const hits = query ? people.filter((p) => p.person!.toLowerCase().includes(query)).slice(0, 8) : [];

  return (
    <div>
      <div className="relative">
        <LuSearch className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
        <input
          value={q} onChange={(e) => setQ(e.target.value)} placeholder="พิมพ์ชื่อเล่น เช่น วิน HIE"
          className="w-full rounded-md border border-line bg-background pr-4 pl-10 py-2.5 outline-none focus:border-gold"
        />
      </div>
      {query && (
        <div className="mt-2 space-y-1">
          {hits.map((p) => (
            <Link key={p.person_id} href={`/people/${p.person_id}`} className="flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-muted">
              <FaceThumb face={p} size={40} />
              <span className="flex-1">{p.person}</span>
              <span className="text-xs text-subtle">{p.photos} รูป</span>
            </Link>
          ))}
          {!hits.length && (
            <p className="px-2 py-1.5 text-sm text-subtle">
              ยังไม่มีใครใส่ชื่อนี้ — ลองอัปเซลฟี่ หรือหาหน้าตัวเองใน <Link href="/people" className="text-gold underline">สมาชิกค่าย</Link>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
