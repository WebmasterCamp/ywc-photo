"use client";
import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from "motion/react";
import Link from "next/link";
import { useRef } from "react";
import type { PersonCard } from "@/lib/people";
import { faceUrl } from "./FaceThumb";

const BASE = 88; // px
const GROW = 1.35; // hovered face = 1.35×, neighbours ease back down
const REACH = 200; // px from the cursor that still magnifies

/** Members row with macOS Dock magnification, spring-smoothed with motion values. */
export function MemberDock({ people }: { people: PersonCard[] }) {
  const mouseX = useMotionValue(Infinity);
  return (
    <div className="flex items-end gap-3 pt-8" onMouseMove={(e) => mouseX.set(e.clientX)} onMouseLeave={() => mouseX.set(Infinity)}>
      {people.map((p) => (
        <DockItem key={p.person_id} person={p} mouseX={mouseX} />
      ))}
    </div>
  );
}

function DockItem({ person, mouseX }: { person: PersonCard; mouseX: MotionValue<number> }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const distance = useTransform(mouseX, (x) => {
    const r = ref.current?.getBoundingClientRect();
    return r ? x - (r.left + r.width / 2) : Infinity;
  });
  const target = useTransform(distance, [-REACH, 0, REACH], [BASE, BASE * GROW, BASE]);
  const width = useSpring(target, { mass: 0.1, stiffness: 170, damping: 14 });

  return (
    <motion.div style={{ width }} className="shrink-0">
      <Link ref={ref} href={`/people/${person.person_id}`} className="flex flex-col items-center gap-2 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={faceUrl(person)} alt="" loading="lazy" className="aspect-square w-full rounded-full bg-muted ring-2 ring-gold/70" />
        <span className={`line-clamp-1 w-24 text-sm ${person.person ? "" : "text-subtle italic"}`}>{person.person ?? "ยังไม่ใส่ชื่อ"}</span>
      </Link>
    </motion.div>
  );
}
