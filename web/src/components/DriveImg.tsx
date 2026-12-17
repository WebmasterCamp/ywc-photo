"use client";
import { driveFallback, driveImage } from "@/lib/drive";

/** <img> from Drive with a fallback endpoint (lh3 occasionally rate-limits). */
export function DriveImg({ id, width, ...rest }: { id: string; width: number } & React.ImgHTMLAttributes<HTMLImageElement>) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={driveImage(id, width)}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={(e) => {
        const fb = driveFallback(id, width);
        if (e.currentTarget.src !== fb) e.currentTarget.src = fb;
      }}
      alt=""
      {...rest}
    />
  );
}
