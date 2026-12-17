import Link from "next/link";
import { connection } from "next/server";
import { listPeople, topPairs } from "@/lib/people";
import { DuoList } from "./DuoList";
import { LuArrowLeft } from "react-icons/lu";

export const metadata = { title: "คู่ซี้ประจำค่าย — YWC21 Photos" };

export default async function Duo() {
  await connection();
  const [people, pairs] = await Promise.all([listPeople(), topPairs(1000)]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-8">
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-subtle hover:text-gold"><LuArrowLeft /> หน้าแรก</Link>
      <h1 className="mt-4 mb-1 text-3xl">คู่ซี้ประจำค่าย</h1>
      <p className="mb-6 text-subtle">ใครอยู่ในรูปเดียวกันบ่อยที่สุด · นับเฉพาะคนที่ใส่ชื่อแล้ว · กดเพื่อดูรูปคู่นั้น</p>
      <DuoList people={people.filter((p) => p.person)} pairs={pairs} />
    </div>
  );
}
