"use client";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { LuCheck, LuSkipForward, LuX } from "react-icons/lu";
import type { FaceBox } from "@/lib/db";
import { faceUrl } from "./FaceThumb";

type Side = FaceBox & { person_id: number; person: string | null; photos: number };

const FACE = 120;

function voterId() {
  try {
    let id = localStorage.getItem("ywc_voter");
    if (!id) localStorage.setItem("ywc_voter", (id = crypto.randomUUID()));
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

/**
 * "Same person?" card, Google Photos style. Reserves its space with a skeleton while loading so the
 * page doesn't jump, crossfades between pairs, and collapses smoothly when there's nothing left to ask.
 */
export function PairQuiz() {
  const voter = useRef("");
  const [pair, setPair] = useState<Side[] | null | undefined>(undefined); // undefined = loading
  const [busy, setBusy] = useState(false);

  const next = useCallback(async (v: string) => {
    const res = await fetch(`/api/pair?voter=${v}`, { cache: "no-store" }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setPair(data?.pair?.length === 2 ? data.pair : null);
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
      }).catch(() => {});
    }
    await next(voter.current);
    setBusy(false);
  }

  return (
    <AnimatePresence initial={false}>
      {pair !== null && (
        <motion.section
          key="quiz"
          exit={{ height: 0, opacity: 0, marginTop: 0, marginBottom: 0 }}
          transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
          className="overflow-hidden rounded-lg border border-gold/40 bg-card"
        >
          <div className="p-5 text-center">
            <h2 className="text-xl">คนเดียวกันหรือไม่?</h2>
            <div className="relative my-5 flex items-start justify-center gap-6 sm:gap-12" style={{ minHeight: FACE + 52 }}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={pair ? `${pair[0].person_id}-${pair[1].person_id}` : "skeleton"}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="flex items-start justify-center gap-6 sm:gap-12"
                >
                  {pair
                    ? pair.map((p) => (
                        <Link key={p.person_id} href={`/people/${p.person_id}`} target="_blank" className="flex w-32 flex-col items-center gap-2">
                          <FadeFace src={faceUrl(p)} />
                          <span className={`line-clamp-1 text-sm ${p.person ? "" : "text-subtle italic"}`}>{p.person ?? "ยังไม่มีชื่อ"}</span>
                          <span className="text-xs text-subtle">{p.photos} รูป</span>
                        </Link>
                      ))
                    : [0, 1].map((i) => (
                        <div key={i} className="flex w-32 flex-col items-center gap-2">
                          <div className="animate-pulse rounded-full bg-muted ring-2 ring-gold/30" style={{ width: FACE, height: FACE }} />
                          <div className="mt-1 h-3.5 w-20 animate-pulse rounded bg-muted" />
                          <div className="h-3 w-10 animate-pulse rounded bg-muted" />
                        </div>
                      ))}
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <button disabled={busy || !pair} onClick={() => vote(true)} className="flex items-center gap-1.5 rounded-md bg-accent px-5 py-2 font-medium text-accent-ink transition-opacity disabled:opacity-50"><LuCheck /> ใช่ คนเดียวกัน</button>
              <button disabled={busy || !pair} onClick={() => vote(false)} className="flex items-center gap-1.5 rounded-md border border-gold/60 px-5 py-2 font-medium text-gold transition-opacity disabled:opacity-50"><LuX /> ไม่ใช่</button>
              <button disabled={busy || !pair} onClick={() => vote(null)} className="flex items-center gap-1.5 rounded-md px-4 py-2 text-subtle transition-opacity disabled:opacity-50"><LuSkipForward /> ข้าม</button>
            </div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}

/** Face crop that fades in once the image has actually loaded (no pop-in). */
function FadeFace({ src }: { src: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="relative rounded-full bg-muted ring-2 ring-gold/70" style={{ width: FACE, height: FACE }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        onLoad={() => setLoaded(true)}
        className={`absolute inset-0 h-full w-full rounded-full transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
      />
    </div>
  );
}
