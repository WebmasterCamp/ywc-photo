"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { FaceThumb } from "@/components/FaceThumb";
import { PhotoGrid } from "@/components/PhotoGrid";
import type { PhotoRow } from "@/lib/db";
import type { PersonCard } from "@/lib/people";
import { LuLoaderCircle, LuMinus, LuPlus, LuSearch, LuUserRound, LuX } from "react-icons/lu";

type Tag = { person: PersonCard; out: boolean };

/**
 * Pick people as tags (tap a tag to flip it to "ไม่เอา"), then search for photos where every
 * included person appears together and no excluded one does. Typing "-name" adds an exclusion.
 */
export function NameSearch({ people, initial }: { people: PersonCard[]; initial: { with: number[]; without: number[] } }) {
  const byId = new Map(people.map((p) => [p.person_id, p]));
  const [tags, setTags] = useState<Tag[]>(() => [
    ...initial.with.flatMap((id) => (byId.has(id) ? [{ person: byId.get(id)!, out: false }] : [])),
    ...initial.without.flatMap((id) => (byId.has(id) ? [{ person: byId.get(id)!, out: true }] : [])),
  ]);
  const [q, setQ] = useState("");
  const [photos, setPhotos] = useState<PhotoRow[] | null>(null);
  const [searched, setSearched] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(tags.some((t) => !t.out));
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const exclude = q.trimStart().startsWith("-");
  const query = q.trim().replace(/^-\s*/, "").toLowerCase();
  const chosen = new Set(tags.map((t) => t.person.person_id));
  const hits = query ? people.filter((p) => !chosen.has(p.person_id) && p.person!.toLowerCase().includes(query)).slice(0, 8) : [];
  const want = tags.filter((t) => !t.out);

  const add = (person: PersonCard, out: boolean) => {
    setTags((t) => [...t, { person, out }]);
    setQ("");
    input.current?.focus();
  };
  const flip = (id: number) => setTags((t) => t.map((x) => (x.person.person_id === id ? { ...x, out: !x.out } : x)));
  const remove = (id: number) => setTags((t) => t.filter((x) => x.person.person_id !== id));

  async function fetchPhotos(list: Tag[]) {
    const ids = (out: boolean) => list.filter((t) => t.out === out).map((t) => t.person.person_id).join(",");
    const params = new URLSearchParams({ with: ids(false), ...(ids(true) && { without: ids(true) }) });
    history.replaceState(null, "", `?${params}`);
    const res = await fetch(`/api/together?${params}`);
    if (!res.ok) throw new Error();
    return (await res.json()).photos as PhotoRow[];
  }

  async function search() {
    if (!want.length) return;
    setLoading(true);
    setError("");
    try {
      setPhotos(await fetchPhotos(tags));
      setSearched(tags);
    } catch {
      setError("ค้นหาไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
    setLoading(false);
  }

  // Shared link (?with=…&without=…) → show its results straight away
  const first = useRef(tags);
  useEffect(() => {
    if (!first.current.some((t) => !t.out)) return;
    fetchPhotos(first.current)
      .then((p) => (setPhotos(p), setSearched(first.current)))
      .catch(() => setError("ค้นหาไม่สำเร็จ ลองใหม่อีกครั้ง"))
      .finally(() => setLoading(false));
  }, []);

  const names = (list: Tag[]) => list.map((t) => t.person.person).join(" + ");
  const inSearch = searched.filter((t) => !t.out);
  const outSearch = searched.filter((t) => t.out);

  return (
    <div>
      <div
        onClick={() => input.current?.focus()}
        className="flex flex-wrap items-center gap-1.5 rounded-md border border-line bg-background p-1.5 focus-within:border-gold"
      >
        <LuSearch className="ml-2 size-4 shrink-0 text-subtle" />
        <AnimatePresence initial={false}>
          {tags.map(({ person: p, out }) => (
            <motion.span
              key={p.person_id}
              layout
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ type: "spring", stiffness: 500, damping: 35 }}
              className={`flex items-center rounded-full border text-sm ${out ? "border-red-300/50 bg-red-400/10 text-red-200" : "border-gold/50 bg-gold/10 text-gold"}`}
            >
              <button
                onClick={(e) => (e.stopPropagation(), flip(p.person_id))}
                title={out ? "กดเพื่อเปลี่ยนเป็น ต้องมีคนนี้" : "กดเพื่อเปลี่ยนเป็น ไม่เอาคนนี้"}
                className="flex items-center gap-1.5 py-0.5 pl-0.5"
              >
                <span className={out ? "opacity-50 grayscale" : ""}><FaceThumb face={p} size={24} /></span>
                {out ? <LuMinus className="size-3.5" /> : <LuPlus className="size-3.5" />}
                <span className={out ? "line-through" : ""}>{p.person}</span>
              </button>
              <button onClick={(e) => (e.stopPropagation(), remove(p.person_id))} aria-label={`เอา ${p.person} ออก`} className="px-2 py-1 opacity-70 hover:opacity-100">
                <LuX className="size-3.5" />
              </button>
            </motion.span>
          ))}
        </AnimatePresence>
        <input
          ref={input}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (hits[0]) add(hits[0], exclude);
              else if (!query) search();
            } else if (e.key === "Backspace" && !q && tags.length) {
              remove(tags[tags.length - 1].person.person_id);
            }
          }}
          placeholder={tags.length ? "เพิ่มอีกคน (-ชื่อ = ไม่เอา)" : "พิมพ์ชื่อเล่น เช่น วิน HIE"}
          className="min-w-40 flex-1 bg-transparent px-2 py-1.5 outline-none"
        />
        <button
          onClick={(e) => (e.stopPropagation(), search())}
          disabled={!want.length || loading}
          className="flex items-center gap-1.5 rounded-md bg-accent px-4 py-1.5 font-medium text-accent-ink transition hover:opacity-90 disabled:opacity-40"
        >
          {loading ? <LuLoaderCircle className="size-4 animate-spin" /> : <LuSearch className="size-4" />}
          ค้นหา
        </button>
      </div>

      {query && (
        <div className="mt-2 space-y-1">
          {hits.map((p) => (
            <div key={p.person_id} className="flex items-center gap-1 rounded-md hover:bg-muted">
              <button onClick={() => add(p, exclude)} className="flex flex-1 items-center gap-3 px-2 py-1.5 text-left">
                <FaceThumb face={p} size={40} />
                <span className="flex-1">{p.person}</span>
                <span className="text-xs text-subtle">{p.photos} รูป</span>
              </button>
              <button
                onClick={() => add(p, !exclude)}
                className="rounded-full border border-line px-2.5 py-1 text-xs text-subtle hover:border-gold hover:text-gold"
              >
                {exclude ? "+ ต้องมี" : "− ไม่เอา"}
              </button>
              <Link href={`/people/${p.person_id}`} aria-label={`หน้าของ ${p.person}`} className="p-2 text-subtle hover:text-gold">
                <LuUserRound className="size-4" />
              </Link>
            </div>
          ))}
          {!hits.length && (
            <p className="px-2 py-1.5 text-sm text-subtle">
              ยังไม่มีใครใส่ชื่อนี้ — ลองอัปเซลฟี่ หรือหาหน้าตัวเองใน <Link href="/people" className="text-gold underline">สมาชิกค่าย</Link>
            </p>
          )}
        </div>
      )}

      {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
      {photos && !error && (
        <div className="mt-5 space-y-3">
          <p className="text-subtle">
            {photos.length ? `เจอ ${photos.length} รูปที่มี ` : "ยังไม่เจอรูปที่มี "}
            <span className="text-gold">{names(inSearch)}</span>
            {inSearch.length > 1 && " อยู่ด้วยกัน"}
            {outSearch.length > 0 && <> โดยไม่มี <span className="text-red-200">{names(outSearch)}</span></>}
          </p>
          <PhotoGrid key={photos.map((p) => p.id).join()} photos={photos} />
        </div>
      )}
    </div>
  );
}
