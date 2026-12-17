import { getCloudflareContext } from "@opennextjs/cloudflare";
import { sql } from "@/lib/db";
import { driveFallback, driveImage } from "@/lib/drive";

// Small square face crop. The URL carries photo id + box, so it's content-addressed and stays
// correct even after Colab re-exports. Workers responses skip the CDN, so we cache explicitly.
const OUT = 192;

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const id = q.get("p") ?? "";
  const width = Number(q.get("w"));
  const box = (q.get("b") ?? "").split(",").map(Number);
  if (!/^[\w-]{10,100}$/.test(id) || !Number.isInteger(width) || width < 16 || width > 2048 || box.length !== 4 || !box.every(Number.isFinite)) {
    return new Response("bad request", { status: 400 });
  }

  const { env, ctx } = getCloudflareContext();
  const images = env.IMAGES!; // wrangler.jsonc "images" binding
  // caches.default only exists on Workers (not in `next dev`)
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  const key = req.url; // Next's wrapped Request isn't accepted by the Workers cache
  const hit = await cache?.match(key);
  if (hit) return hit;

  // Only crop photos that belong to the camp (stops this being an open Drive proxy)
  const [known] = await sql`select 1 from photo.photos where id = ${id}`;
  if (!known) return new Response("not found", { status: 404 });

  let res = await fetch(driveImage(id, width));
  if (!res.ok) res = await fetch(driveFallback(id, width));
  if (!res.ok) return new Response("drive error", { status: 502 });
  const buf = await res.arrayBuffer();
  const stream = () => new Response(buf).body!;
  const info = await images.info(stream());
  const W = "width" in info ? info.width : width;
  const H = "height" in info ? info.height : width;

  const s = W / width; // DB boxes are in the 2048-px frame Colab used
  const [x1, y1, x2, y2] = box.map((v) => v * s);
  const side = Math.max(x2 - x1, y2 - y1) * 1.6;
  const left = Math.max(0, Math.round((x1 + x2 - side) / 2));
  const top = Math.max(0, Math.round((y1 + y2 - side) / 2));
  const size = Math.max(1, Math.min(Math.round(side), W - left, H - top));

  const out = await images.input(stream())
    .transform({ trim: { left, top, width: size, height: size }, width: OUT, height: OUT, fit: "cover" })
    .output({ format: "image/jpeg", quality: 82 });
  const response = out.response({
    headers: { "cache-control": "public, max-age=31536000, s-maxage=31536000, immutable" },
  });
  if (cache) ctx.waitUntil(cache.put(key, response.clone()));
  return response;
}
