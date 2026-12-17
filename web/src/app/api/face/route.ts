import sharp from "sharp";
import { cached, guarded } from "@/lib/cache";
import { sql } from "@/lib/db";
import { driveFallback, driveImage } from "@/lib/drive";

// Small square face crop, cached forever by the CDN. The URL carries photo id + box,
// so it's content-addressed and stays correct even after Colab re-exports.
const OUT = 192;

export const GET = guarded(async (req: Request) => {
  const q = new URL(req.url).searchParams;
  const id = q.get("p") ?? "";
  const width = Number(q.get("w"));
  const box = (q.get("b") ?? "").split(",").map(Number);
  if (!/^[\w-]{10,100}$/.test(id) || !Number.isInteger(width) || width < 16 || width > 2048 || box.length !== 4 || !box.every(Number.isFinite)) {
    return new Response("bad request", { status: 400 });
  }
  // Only crop photos that belong to the camp (stops this being an open Drive proxy)
  // (answer remembered in memory: it is the same query on every one of the thousands of crops)
  const known = await cached(`photo:${id}`, 10 * 60_000, async () => (await sql`select 1 from photo.photos where id = ${id}`).length > 0);
  if (!known) return new Response("not found", { status: 404 });

  let res = await fetch(driveImage(id, width));
  if (!res.ok) res = await fetch(driveFallback(id, width));
  if (!res.ok) return new Response("drive error", { status: 502 });
  const buf = Buffer.from(await res.arrayBuffer());
  const meta = await sharp(buf).metadata();
  const W = meta.width ?? width;
  const H = meta.height ?? width;

  const s = W / width; // DB boxes are in the 2048-px frame Colab used
  const [x1, y1, x2, y2] = box.map((v) => v * s);
  const side = Math.max(x2 - x1, y2 - y1) * 1.6;
  const left = Math.max(0, Math.round((x1 + x2 - side) / 2));
  const top = Math.max(0, Math.round((y1 + y2 - side) / 2));
  const size = Math.max(1, Math.min(Math.round(side), W - left, H - top));

  const out = await sharp(buf).extract({ left, top, width: size, height: size }).resize(OUT, OUT).jpeg({ quality: 82 }).toBuffer();
  return new Response(new Uint8Array(out), {
    headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=31536000, s-maxage=31536000, immutable" },
  });
});
