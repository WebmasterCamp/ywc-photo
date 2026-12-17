import type { FaceBox } from "@/lib/db";

export const faceUrl = (f: FaceBox) =>
  `/api/face?p=${f.id}&w=${f.width}&b=${[f.x1, f.y1, f.x2, f.y2].map((v) => Math.round(v)).join(",")}`;

/** Round face crop, served small + CDN-cached by /api/face. */
export function FaceThumb({ face, size = 72 }: { face: FaceBox; size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={faceUrl(face)}
      alt=""
      loading="lazy"
      width={size}
      height={size}
      className="shrink-0 rounded-full bg-muted ring-2 ring-gold/70"
      style={{ width: size, height: size }}
    />
  );
}
