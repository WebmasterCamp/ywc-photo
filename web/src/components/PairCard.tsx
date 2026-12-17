import Link from "next/link";
import type { PersonCard } from "@/lib/people";
import { FaceThumb } from "./FaceThumb";

/** Two overlapping faces + names → opens /find with both picked. */
export function PairCard({ a, b, photos, rank }: { a: PersonCard; b: PersonCard; photos: number; rank?: number }) {
  return (
    <Link
      href={`/find?with=${a.person_id},${b.person_id}`}
      className="group flex items-center gap-3 rounded-lg border border-line bg-card p-3 transition hover:border-gold/60"
    >
      {rank !== undefined && (
        <span className={`w-7 shrink-0 text-center font-serif text-lg ${rank <= 3 ? "text-gold" : "text-subtle"}`}>{rank}</span>
      )}
      <span className="flex shrink-0">
        <FaceThumb face={a} size={52} />
        <span className="-ml-3 transition-[margin] group-hover:-ml-1">
          <FaceThumb face={b} size={52} />
        </span>
      </span>
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block truncate">{a.person}</span>
        <span className="block truncate">{b.person}</span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block font-serif text-xl text-gold">{photos}</span>
        <span className="block text-xs text-subtle">รูป</span>
      </span>
    </Link>
  );
}
