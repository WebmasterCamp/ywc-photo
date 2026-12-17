import Link from "next/link";
import { connection } from "next/server";
import { PairQuiz } from "@/components/PairQuiz";
import { listPeople } from "@/lib/people";
import { PeopleGrid } from "./PeopleGrid";
import { LuArrowLeft } from "react-icons/lu";

export const metadata = { title: "สมาชิกค่าย — YWC21 Photos" };

export default async function People() {
  await connection();
  const people = await listPeople();
  const named = people.filter((p) => p.person).length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-subtle hover:text-gold"><LuArrowLeft /> หน้าแรก</Link>
      <h1 className="mt-4 mb-1 text-3xl">สมาชิกค่าย</h1>
      <p className="mb-6 text-subtle">
        {people.length} คน · ใส่ชื่อแล้ว {named} · กดที่หน้าเพื่อนเพื่อดูรูปและใส่ชื่อเล่นให้ — หรือ{" "}
        <Link href="/find" className="text-gold underline">หาตัวเองด้วยเซลฟี่</Link>
      </p>
      <div className="mb-8">
        <PairQuiz />
      </div>
      <PeopleGrid people={people} />
    </div>
  );
}
