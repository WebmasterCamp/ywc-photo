"use client";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { LuChevronLeft, LuChevronRight, LuDownload, LuExternalLink, LuLoaderCircle, LuUsers, LuX } from "react-icons/lu";
import type { PhotoRow } from "@/lib/db";
import { downloadPhotos } from "@/lib/download";
import { driveImage, driveView } from "@/lib/drive";
import { DriveImg } from "./DriveImg";
import { FaceThumb } from "./FaceThumb";

type Face = { person_id: number | null; person: string | null; x1: number; y1: number; x2: number; y2: number };

const PANEL_W = 288;
const spring = { type: "spring", stiffness: 320, damping: 34 } as const;
/** Grid tiles carry data-photo-tile={id} so the viewer can grow out of / shrink back into them. */
const tileOf = (id: string) => document.querySelector<HTMLElement>(`[data-photo-tile="${id}"]`);
/** Transform that makes an element laid out at `to` look like it sits at `from` (FLIP). */
const flip = (from: DOMRect, to: DOMRect) => ({
  x: from.left + from.width / 2 - (to.left + to.width / 2),
  y: from.top + from.height / 2 - (to.top + to.height / 2),
  scale: from.width / to.width,
});

/**
 * Full-screen photo viewer: the photo grows out of its grid tile and shrinks back into the
 * tile of whatever photo is showing on close; click the dark area to close (like Facebook).
 */
export function Lightbox({
  photos,
  index,
  entryId,
  onIndex,
  onClose,
}: {
  photos: PhotoRow[];
  index: number;
  /** Photo the viewer was opened on (it grows out of that tile). */
  entryId: string;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const photo = photos[index];
  const [faces, setFaces] = useState<{ id: string; list: Face[] } | null>(null);
  const [panel, setPanel] = useState(true);
  const [hover, setHover] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [scope, animate] = useAnimate();
  const frames = useRef(new Map<string, HTMLElement>());
  const closing = useRef(false);

  // Open: start exactly over the tile, spring out to full size (set before paint → no flash)
  useLayoutEffect(() => {
    const el = frames.current.get(entryId);
    const tile = tileOf(entryId);
    if (!el || !tile) return;
    const v = flip(tile.getBoundingClientRect(), el.getBoundingClientRect());
    el.style.transform = `translateX(${v.x}px) translateY(${v.y}px) scale(${v.scale})`;
    animate(el, { x: [v.x, 0], y: [v.y, 0], scale: [v.scale, 1] }, spring);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Close: shrink into the current photo's tile (scrolled into view first), fade the chrome
  const close = useCallback(async () => {
    if (closing.current) return;
    closing.current = true;
    const el = frames.current.get(photo.id);
    const tile = tileOf(photo.id);
    tile?.scrollIntoView({ block: "nearest" });
    animate("[data-fade]", { opacity: 0 }, { duration: 0.22 });
    if (el && tile) {
      const v = flip(tile.getBoundingClientRect(), el.getBoundingClientRect());
      await animate(el, { x: v.x, y: v.y, scale: v.scale }, { type: "spring", stiffness: 420, damping: 40 });
    } else if (el) {
      await animate(el, { opacity: 0, scale: 0.92 }, { duration: 0.2 });
    }
    onClose();
  }, [animate, photo.id, onClose]);

  useEffect(() => {
    let live = true;
    fetch(`/api/faces?photo=${photo.id}`)
      .then((r) => r.json())
      .then((d) => live && setFaces({ id: photo.id, list: d.faces ?? [] }))
      .catch(() => live && setFaces({ id: photo.id, list: [] }));
    return () => {
      live = false;
    };
  }, [photo.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight" && index < photos.length - 1) onIndex(index + 1);
      if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [index, photos.length, onIndex, close]);

  const list = faces?.id === photo.id ? faces.list : [];
  const known = list.filter((f) => f.person_id !== null); // faces that belong to a group
  const strangers = list.length - known.length;
  const loaded = faces?.id === photo.id;

  const downloadBtn = (cls: string) => (
    <button
      disabled={saving}
      onClick={async () => {
        setSaving(true);
        await downloadPhotos([photo], () => {}).catch(() => alert("ดาวน์โหลดไม่สำเร็จ"));
        setSaving(false);
      }}
      className={`flex items-center justify-center gap-2 rounded-md border border-gold/60 py-2 text-gold disabled:opacity-50 ${cls}`}
    >
      {saving ? <LuLoaderCircle className="animate-spin" /> : <LuDownload />}
      {saving ? "กำลังโหลด…" : "ดาวน์โหลด"}
    </button>
  );
  const driveBtn = (cls: string) => (
    <a href={driveView(photo.id)} target="_blank" rel="noreferrer" className={`flex items-center justify-center gap-2 rounded-md border border-line py-2 text-subtle ${cls}`}>
      <LuExternalLink />
      เปิดใน Drive
    </a>
  );
  const whoSwitch = (
    <button role="switch" aria-checked={panel} onClick={() => setPanel((v) => !v)} className="flex w-full items-center gap-2 text-left">
      <LuUsers className="text-gold" />
      <span className="flex-1">ใครบ้าง{known.length ? ` (${known.length})` : ""}</span>
      <span className={`flex h-6 w-11 shrink-0 items-center rounded-full px-0.5 transition-colors ${panel ? "justify-end bg-gold" : "justify-start bg-line"}`}>
        <motion.span layout transition={spring} className="size-5 rounded-full bg-white shadow" />
      </span>
    </button>
  );
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;

  return (
    <div ref={scope} className="fixed inset-0 z-50 flex flex-col text-foreground">
      <motion.div
        data-fade
        className="absolute inset-0 -z-10 bg-black/95"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
      />

      <motion.div
        data-fade
        onClick={(e) => e.target === e.currentTarget && close()}
        className="flex items-center gap-3 px-4 py-3 text-sm"
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.2, delay: 0.05 }}
      >
        <button onClick={close} className="text-subtle hover:text-foreground" aria-label="ปิด">
          <LuX className="size-6" />
        </button>
        <span className="text-subtle">{index + 1} / {photos.length}</span>
        <div className="ml-auto flex items-center gap-2 md:hidden">
          {downloadBtn("px-3")}
          <div className="w-32">{whoSwitch}</div>
        </div>
      </motion.div>

      <div className="flex min-h-0 flex-1">
        {/* Dark area around the photo: click to close */}
        <div onClick={(e) => e.target === e.currentTarget && close()} className="relative flex min-w-0 flex-1 cursor-zoom-out items-center justify-center px-12 pb-6">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={photo.id}
              ref={(el) => {
                if (el) frames.current.set(photo.id, el);
                else frames.current.delete(photo.id);
              }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="relative cursor-default"
              // Fit the photo's aspect ratio inside the stage (the image itself may be smaller than the screen)
              style={{ aspectRatio: `${photo.width} / ${photo.height}`, width: `min(100%, calc((100vh - 6rem) * ${photo.width / photo.height}))` }}
            >
              {/* Grid-size copy is already cached → shows instantly while the 2048px one loads on top */}
              <DriveImg id={photo.id} width={600} loading="eager" className="absolute inset-0 h-full w-full object-contain" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={driveImage(photo.id, 2048)} referrerPolicy="no-referrer" alt="" className="absolute inset-0 h-full w-full object-contain" />

              <AnimatePresence>
                {panel &&
                  list.map((f, i) => (
                    <motion.div
                      key={`${photo.id}-${i}`}
                      initial={{ opacity: 0, scale: 1.15 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.25, delay: 0.25 + i * 0.03 }}
                      className="absolute"
                      style={{ left: pct(f.x1, photo.width), top: pct(f.y1, photo.height), width: pct(f.x2 - f.x1, photo.width), height: pct(f.y2 - f.y1, photo.height) }}
                    >
                      {f.person_id === null ? (
                        // detected but not identified yet
                        <div className="h-full w-full rounded-md border-2 border-dashed border-white/35" />
                      ) : (
                        <Link
                          href={`/people/${f.person_id}`}
                          onMouseEnter={() => setHover(f.person_id)}
                          onMouseLeave={() => setHover(null)}
                          className={`block h-full w-full rounded-md border-2 transition-colors ${hover === f.person_id ? "border-accent" : "border-gold/80"}`}
                        >
                          <span className="absolute top-full left-1/2 mt-1 -translate-x-1/2 rounded bg-black/70 px-1.5 py-0.5 text-xs whitespace-nowrap text-gold">
                            {f.person ?? "?"}
                          </span>
                        </Link>
                      )}
                    </motion.div>
                  ))}
              </AnimatePresence>
            </motion.div>
          </AnimatePresence>

          {index > 0 && (
            <button onClick={() => onIndex(index - 1)} className="absolute top-1/2 left-2 -translate-y-1/2 text-subtle hover:text-foreground" aria-label="ก่อนหน้า">
              <LuChevronLeft className="size-9" />
            </button>
          )}
          {index < photos.length - 1 && (
            <button onClick={() => onIndex(index + 1)} className="absolute top-1/2 right-2 -translate-y-1/2 text-subtle hover:text-foreground" aria-label="ถัดไป">
              <LuChevronRight className="size-9" />
            </button>
          )}
        </div>

        <motion.aside
          data-fade
          initial={{ x: PANEL_W, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: PANEL_W, opacity: 0 }}
          transition={{ ...spring, opacity: { duration: 0.2 } }}
          className="hidden shrink-0 flex-col gap-4 overflow-y-auto border-l border-line bg-background p-4 md:flex"
          style={{ width: PANEL_W }}
        >
          <div className="space-y-2">
            {downloadBtn("w-full")}
            {driveBtn("w-full")}
          </div>
          <hr className="border-line" />
          {whoSwitch}
          <AnimatePresence initial={false}>
            {panel && (
              <motion.div
                key="who"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="-mt-1 overflow-hidden"
              >
                {!known.length && <p className="px-2 text-sm text-subtle">{loaded ? "ยังไม่รู้ว่าใครอยู่ในรูปนี้" : "กำลังโหลด…"}</p>}
                <div className="space-y-1">
                  {known.map((f, i) => (
                    <motion.div
                      key={`${photo.id}-${i}`}
                      initial={{ opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.25, delay: 0.1 + i * 0.04 }}
                    >
                      <Link
                        href={`/people/${f.person_id}`}
                        onMouseEnter={() => setHover(f.person_id)}
                        onMouseLeave={() => setHover(null)}
                        className={`flex items-center gap-3 rounded-md px-2 py-1.5 ${hover === f.person_id ? "bg-muted" : ""}`}
                      >
                        <FaceThumb face={{ ...photo, ...f }} size={44} />
                        <span className={f.person ? "" : "text-subtle italic"}>{f.person ?? "ยังไม่ใส่ชื่อ"}</span>
                      </Link>
                    </motion.div>
                  ))}
                </div>
                {strangers > 0 && (
                  <p className="mt-2 flex items-center gap-2 px-2 text-sm text-subtle">
                    <span className="inline-block size-4 rounded border-2 border-dashed border-white/35" />
                    อีก {strangers} คนที่ระบบยังไม่รู้จัก
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
          <p className="mt-auto truncate text-xs text-subtle">{photo.folder.split("/").at(-1)} · {photo.name}</p>
        </motion.aside>
      </div>
    </div>
  );
}
