"use client";
import { useCallback, useState } from "react";
import type { PhotoRow } from "@/lib/db";
import { downloadPhotos } from "@/lib/download";
import { DriveImg } from "./DriveImg";
import { Lightbox } from "./Lightbox";
import { LuCheck, LuCheckCheck, LuDownload, LuLoaderCircle, LuX } from "react-icons/lu";

/** Photo grid with Google Photos–style selection (tick → select mode → download zip) and a lightbox. */
export function PhotoGrid({ photos }: { photos: PhotoRow[] }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<number | null>(null);
  const [entryId, setEntryId] = useState("");
  const [progress, setProgress] = useState<string | null>(null);
  const selecting = selected.size > 0;

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  const close = useCallback(() => setOpen(null), []);

  async function download() {
    const chosen = photos.filter((p) => selected.has(p.id));
    setProgress(`0/${chosen.length}`);
    try {
      await downloadPhotos(chosen, (d, t) => setProgress(`${d}/${t}`));
      setSelected(new Set());
    } catch {
      alert("ดาวน์โหลดไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
    setProgress(null);
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {photos.map((p, i) => {
          const on = selected.has(p.id);
          return (
            <div key={p.id} className={`relative ${on ? "bg-gold/25" : "bg-muted"}`} style={{ aspectRatio: `${p.width} / ${p.height}` }}>
              <button
                onClick={() => {
                  if (selecting) return toggle(p.id);
                  setEntryId(p.id);
                  setOpen(i);
                }}
                className={`block h-full w-full transition-[padding] duration-150 ${on ? "p-3" : ""}`}
                aria-label={p.name}
              >
                {/* The lightbox grows out of / shrinks back into this element */}
                <div data-photo-tile={p.id} className="h-full w-full">
                  <DriveImg id={p.id} width={600} className="h-full w-full object-cover" />
                </div>
              </button>
              <button
                onClick={() => toggle(p.id)}
                aria-label={on ? "เลิกเลือก" : "เลือก"}
                className={`absolute top-2 left-2 grid size-6 place-items-center rounded-full border-2 text-xs font-bold ${
                  on ? "border-gold bg-gold text-accent-ink" : "border-white/80 bg-black/25 text-transparent"
                }`}
              >
                <LuCheck className="size-3.5" strokeWidth={3} />
              </button>
            </div>
          );
        })}
      </div>

      {selecting && (
        <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-card px-4 py-2.5 shadow-2xl shadow-black/50">
            <button onClick={() => setSelected(new Set())} className="text-subtle hover:text-foreground" aria-label="ยกเลิก"><LuX className="size-5" /></button>
            <span className="mr-2 font-medium">เลือก {selected.size} รูป</span>
            {selected.size < photos.length && (
              <button onClick={() => setSelected(new Set(photos.map((p) => p.id)))} className="flex items-center gap-1.5 rounded-md border border-line px-3 py-1 text-sm text-subtle">
                <LuCheckCheck />
                เลือกทั้งหมด
              </button>
            )}
            <button disabled={!!progress} onClick={download} className="flex items-center gap-1.5 rounded-md bg-accent px-4 py-1.5 text-sm font-medium text-accent-ink disabled:opacity-60">
              {progress ? <LuLoaderCircle className="animate-spin" /> : <LuDownload />}
              {progress ? `กำลังโหลด ${progress}` : "ดาวน์โหลด"}
            </button>
          </div>
        </div>
      )}

      {open !== null && <Lightbox photos={photos} index={open} entryId={entryId} onIndex={setOpen} onClose={close} />}
    </>
  );
}
