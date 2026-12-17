"use client";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LuCamera, LuCheck, LuLoaderCircle, LuX } from "react-icons/lu";
import { faceUrl } from "@/components/FaceThumb";
import type { PersonFace } from "@/lib/people";

const BATCH = 5;

/**
 * Profile picture with a "change" overlay; opens a grid of this person's faces to pick from.
 * Faces load 5 at a time (each crop is cut from a Drive photo on first view) so none sit blank.
 */
export function CoverPicker({
  personId,
  cover,
  faces,
}: {
  personId: number;
  cover?: PersonFace;
  faces: PersonFace[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState<number | null>(null);
  const settledIds = useRef(new Set<number>());
  const [settled, setSettled] = useState(0);
  // next batch starts once every face of the current batch has loaded (or failed)
  const shown = Math.min(faces.length, Math.floor(settled / BATCH) * BATCH + BATCH);
  const onSettled = (id: number) => {
    if (settledIds.current.has(id)) return;
    settledIds.current.add(id);
    setSettled(settledIds.current.size);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function pick(faceId: number) {
    setSaving(faceId);
    const res = await fetch("/api/cover", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ personId, faceId }),
    }).catch(() => null);
    setSaving(null);
    if (res?.ok) {
      setOpen(false);
      router.refresh();
    } else alert("เปลี่ยนรูปไม่สำเร็จ");
  }

  return (
    <>
      <button
        onClick={() => {
          settledIds.current.clear();
          setSettled(0);
          setOpen(true);
        }}
        className="group relative size-32 shrink-0 rounded-full"
        aria-label="เปลี่ยนรูปโปรไฟล์"
      >
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={faceUrl(cover)}
            alt=""
            className="size-32 rounded-full bg-muted ring-2 ring-gold/70"
          />
        )}
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-full bg-black/55 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100">
          <LuCamera className="size-6" />
          เปลี่ยนรูป
        </span>
        <span className="absolute right-1 bottom-1 grid size-8 place-items-center rounded-full bg-gold text-accent-ink shadow-lg sm:hidden">
          <LuCamera />
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.target === e.currentTarget && setOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ type: "spring", stiffness: 380, damping: 32 }}
              className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-lg border border-line bg-background"
            >
              <div className="flex items-center gap-3 border-b border-line px-5 py-3">
                <h2 className="flex-1 text-xl">เลือกรูปโปรไฟล์</h2>
                <button
                  onClick={() => setOpen(false)}
                  className="text-subtle hover:text-foreground"
                  aria-label="ปิด"
                >
                  <LuX className="size-5" />
                </button>
              </div>
              {/* Scroll box separate from the grid: a squeezed grid would collapse its rows into each other */}
              <div className="min-h-0 flex-1 overflow-y-auto p-5">
                <div className="grid grid-cols-4 gap-3 sm:grid-cols-6">
                  {faces.slice(0, shown).map((f) => {
                    const current = f.face_id === cover?.face_id;
                    return (
                      <button
                        key={f.face_id}
                        disabled={saving !== null}
                        onClick={() => pick(f.face_id)}
                        className={`relative block aspect-square w-full overflow-hidden rounded-full ring-2 transition ${current ? "ring-gold" : "ring-transparent hover:ring-gold/60"}`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={faceUrl(f)}
                          alt=""
                          onLoad={(e) => {
                            e.currentTarget.style.opacity = "1";
                            onSettled(f.face_id);
                          }}
                          onError={() => onSettled(f.face_id)}
                          style={{ opacity: 0 }}
                          className="block h-full w-full bg-muted object-cover transition-opacity duration-300"
                        />
                        {(current || saving === f.face_id) && (
                          <span className="absolute inset-0 grid place-items-center bg-black/45 text-gold">
                            {saving === f.face_id ? (
                              <LuLoaderCircle className="size-6 animate-spin" />
                            ) : (
                              <LuCheck className="size-6" />
                            )}
                          </span>
                        )}
                      </button>
                    );
                  })}
                  {shown < faces.length && (
                    <div className="grid aspect-square w-full place-items-center text-subtle">
                      <LuLoaderCircle className="size-6 animate-spin" />
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
