"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FaceBox } from "@/lib/db";
import { FaceThumb } from "./FaceThumb";
import { LuCheck, LuSkipForward, LuX } from "react-icons/lu";

type Side = FaceBox & { person_id: number; person: string | null; photos: number };

function voterId() {
  try {
    let id = localStorage.getItem("ywc_voter");
    if (!id) localStorage.setItem("ywc_voter", (id = crypto.randomUUID()));
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

/** "Same person?" card, Google Photos style. Hides itself when there's nothing left to ask. */
export function PairQuiz() {
  const voter = useRef("");
  const [pair, setPair] = useState<Side[] | null>(null);
  const [busy, setBusy] = useState(false);

  const next = useCallback(async (v: string) => {
    const res = await fetch(`/api/pair?voter=${v}`, { cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    setPair(data.pair?.length === 2 ? data.pair : null);
  }, []);

  useEffect(() => {
    voter.current = voterId();
    next(voter.current);
  }, [next]);

  async function vote(same: boolean | null) {
    if (!pair) return;
    setBusy(true);
    if (same !== null) {
      await fetch("/api/pair", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ a: pair[0].person_id, b: pair[1].person_id, same, voter: voter.current }),
      });
    }
    await next(voter.current);
    setBusy(false);
  }

  if (!pair) return null;
  return (
    <section className="rounded-lg border border-gold/40 bg-card p-5 text-center">
      <h2 className="text-xl">คนเดียวกันหรือไม่?</h2>
      <div className="my-5 flex items-start justify-center gap-6 sm:gap-12">
        {pair.map((p) => (
          <Link key={p.person_id} href={`/people/${p.person_id}`} target="_blank" className="flex w-32 flex-col items-center gap-2">
            <FaceThumb face={p} size={120} />
            <span className={`line-clamp-1 text-sm ${p.person ? "" : "text-subtle italic"}`}>{p.person ?? "ยังไม่มีชื่อ"}</span>
            <span className="text-xs text-subtle">{p.photos} รูป</span>
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button disabled={busy} onClick={() => vote(true)} className="flex items-center gap-1.5 rounded-md bg-accent px-5 py-2 font-medium text-accent-ink disabled:opacity-50"><LuCheck /> ใช่ คนเดียวกัน</button>
        <button disabled={busy} onClick={() => vote(false)} className="flex items-center gap-1.5 rounded-md border border-gold/60 px-5 py-2 font-medium text-gold disabled:opacity-50"><LuX /> ไม่ใช่</button>
        <button disabled={busy} onClick={() => vote(null)} className="flex items-center gap-1.5 rounded-md px-4 py-2 text-subtle disabled:opacity-50"><LuSkipForward /> ข้าม</button>
      </div>
    </section>
  );
}
