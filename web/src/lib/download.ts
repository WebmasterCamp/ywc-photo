"use client";
import { Zip, ZipPassThrough } from "fflate";
import type { PhotoRow } from "./db";
import { driveOriginal } from "./drive";

const PER_ZIP = 100; // ~600MB of originals per zip keeps browser memory sane
const PARALLEL = 4;

function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

async function original(p: PhotoRow) {
  const res = await fetch(driveOriginal(p.id));
  if (!res.ok) throw new Error(`โหลด ${p.name} ไม่ได้`);
  return new Uint8Array(await res.arrayBuffer());
}

/** One photo → the file itself; several → zip(s) of originals built in the browser. */
export async function downloadPhotos(photos: PhotoRow[], onProgress: (done: number, total: number) => void) {
  if (photos.length === 1) {
    save(new Blob([await original(photos[0])], { type: "image/jpeg" }), photos[0].name);
    onProgress(1, 1);
    return;
  }
  let done = 0;
  const parts = Math.ceil(photos.length / PER_ZIP);
  for (let part = 0; part < parts; part++) {
    const batch = photos.slice(part * PER_ZIP, (part + 1) * PER_ZIP);
    const chunks: Uint8Array[] = [];
    const zip = new Zip();
    const finished = new Promise<void>((resolve, reject) => {
      zip.ondata = (err, data, final) => {
        if (err) return reject(err);
        chunks.push(data);
        if (final) resolve();
      };
    });
    const used = new Set<string>();
    const queue = [...batch];
    await Promise.all(
      Array.from({ length: PARALLEL }, async () => {
        for (let p = queue.shift(); p; p = queue.shift()) {
          const data = await original(p);
          let name = p.name;
          for (let n = 2; used.has(name); n++) name = p.name.replace(/(\.\w+)?$/, `-${n}$1`);
          used.add(name);
          const entry = new ZipPassThrough(name); // JPEGs are already compressed
          zip.add(entry);
          entry.push(data, true);
          onProgress(++done, photos.length);
        }
      }),
    );
    zip.end();
    await finished;
    save(new Blob(chunks as BlobPart[], { type: "application/zip" }), parts > 1 ? `ywc21-photos-${part + 1}.zip` : "ywc21-photos.zip");
  }
}
