"use client";
import { useRef, useState } from "react";
import { NAME_MSG, NameFields } from "@/components/NameFields";
import { PhotoGrid } from "@/components/PhotoGrid";
import type { PhotoRow } from "@/lib/db";
import { embedSelfie, loadModels, type Selfie } from "@/lib/faceClient";
import { LuCamera, LuLoaderCircle, LuScanFace } from "react-icons/lu";

type Phase = "idle" | "loading" | "working" | "done" | "error";

export function Finder() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [selfie, setSelfie] = useState<Selfie | null>(null);
  const [photos, setPhotos] = useState<PhotoRow[]>([]);
  const [threshold, setThreshold] = useState(0.4);
  const input = useRef<HTMLInputElement>(null);

  async function search(s: Selfie, t: number) {
    const res = await fetch("/api/search", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ embedding: s.embedding, threshold: t }),
    });
    if (!res.ok) throw new Error("ค้นหาไม่สำเร็จ ลองใหม่อีกครั้ง");
    setPhotos((await res.json()).photos);
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError("");
    setPhotos([]);
    try {
      setPhase("loading");
      await loadModels();
      setPhase("working");
      const s = await embedSelfie(file);
      if (!s) {
        setSelfie(null);
        throw new Error("ไม่เจอหน้าในรูป — ลองรูปหน้าตรง แสงพอ ไม่ใส่แมสก์");
      }
      setSelfie(s);
      await search(s, threshold);
      setPhase("done");
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "เปิดรูปไม่ได้ — ลองไฟล์ JPG หรือ PNG");
      setPhase("error");
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  async function onThreshold(t: number) {
    setThreshold(t);
    if (selfie) await search(selfie, t).catch((e) => setError(e.message));
  }

  const busy = phase === "loading" || phase === "working";
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-lg border border-line bg-card p-4 sm:flex-row sm:items-center">
        {selfie ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={selfie.preview} alt="หน้าที่ใช้ค้น" className="size-20 rounded-full object-cover" />
        ) : (
          <div className="grid size-20 shrink-0 place-items-center rounded-full bg-muted text-gold"><LuScanFace className="size-9" /></div>
        )}
        <div className="flex-1">
          <button
            onClick={() => input.current?.click()}
            disabled={busy}
            className="flex items-center gap-2 rounded-md bg-accent px-5 py-2.5 font-medium text-accent-ink transition hover:opacity-90 disabled:opacity-50"
          >
            {busy ? <LuLoaderCircle className="size-5 animate-spin" /> : <LuCamera className="size-5" />}
            {phase === "loading" ? "กำลังโหลดโมเดล (~16MB)…" : phase === "working" ? "กำลังหาหน้า…" : selfie ? "ลองรูปอื่น" : "อัปโหลดเซลฟี่"}
          </button>
          <input ref={input} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
          {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
        </div>
        {selfie && (
          <label className="text-sm text-subtle sm:w-56">
            ความเข้มงวด {threshold.toFixed(2)}
            <input
              type="range" min={0.25} max={0.7} step={0.01} value={threshold}
              onChange={(e) => onThreshold(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
            <span className="flex justify-between text-xs"><span>เจอเยอะ</span><span>แม่นกว่า</span></span>
          </label>
        )}
      </div>

      {phase === "done" && (
        <>
          <p className="text-subtle">
            {photos.length ? `เจอ ${photos.length} รูป — กดรูปเพื่อเปิด/ดาวน์โหลดจาก Drive` : "ยังไม่เจอรูป ลองเลื่อนความเข้มงวดลง หรือใช้เซลฟี่หน้าตรงกว่านี้"}
          </p>
          <PhotoGrid photos={photos} />
          {selfie && photos.length > 0 && <ClaimName embedding={selfie.embedding} />}
        </>
      )}
    </div>
  );
}

function ClaimName({ embedding }: { embedding: number[] }) {
  const [consent, setConsent] = useState(false);
  return (
    <div className="space-y-3 rounded-lg border border-line bg-card p-4">
      <h2 className="text-xl">ใช่คุณใช่มั้ย? บอกชื่อให้ระบบจำ</h2>
      <p className="text-sm text-subtle">เพื่อน ๆ จะหารูปคุณจากหน้า “สมาชิกค่าย” ได้</p>
      <NameFields
        canSubmit={consent}
        send={async (nickname, house) => {
          const res = await fetch("/api/claim", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ embedding, nickname, house, consent }),
          });
          const data = await res.json().catch(() => ({}));
          return res.ok ? NAME_MSG[data.status] ?? "บันทึกแล้ว" : data.error ?? "บันทึกไม่สำเร็จ";
        }}
        extra={
          <label className="flex items-start gap-2 text-sm text-subtle">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
            ยินยอมให้ผูกชื่อนี้กับกลุ่มใบหน้าของฉันในรูปค่าย YWC21 (ไม่เก็บรูปเซลฟี่) — ขอลบได้ทางทีมงานค่าย
          </label>
        }
      />
    </div>
  );
}
