import Link from "next/link";
import { connection } from "next/server";
import { listPeople } from "@/lib/people";
import { Finder } from "./Finder";
import { NameSearch } from "./NameSearch";
import { LuArrowLeft } from "react-icons/lu";

export const metadata = { title: "ค้นหารูป — YWC21 Photos" };

const ids = (v: string | string[] | undefined) =>
  String(v ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0);

export default async function Find({ searchParams }: PageProps<"/find">) {
  await connection();
  const sp = await searchParams;
  const named = (await listPeople()).filter((p) => p.person);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-subtle hover:text-gold"><LuArrowLeft /> หน้าแรก</Link>
      <section className="mt-4 mb-8 text-center">
        <h1 className="text-4xl sm:text-5xl">หารูปตัวเองในค่าย</h1>
        <p className="mt-2 text-xs font-medium tracking-[0.25em] text-gold">FIND YOUR PHOTOS</p>
      </section>

      <div className="mb-8 rounded-lg border border-line bg-card p-4">
        <h2 className="mb-1 text-xl">ค้นหาด้วยชื่อ</h2>
        <p className="mb-3 text-sm text-subtle">เลือกได้หลายคน → เจอรูปที่ทุกคนอยู่ด้วยกัน · กดที่ชื่อเพื่อสลับเป็น “ไม่เอา”</p>
        <NameSearch people={named} initial={{ with: ids(sp.with), without: ids(sp.without) }} />
      </div>

      <div className="mb-4 flex items-center gap-3 text-sm text-subtle">
        <span className="h-px flex-1 bg-line" /> หรือ <span className="h-px flex-1 bg-line" />
      </div>

      <h2 className="mb-1 text-xl">อัปโหลดเซลฟี่</h2>
      <p className="mb-3 text-sm text-subtle">ระบบหาหน้าคุณจากรูปทั้งค่าย — รูปเซลฟี่ประมวลผลในเครื่องคุณ ไม่ถูกส่งขึ้นเซิร์ฟเวอร์</p>
      <Finder />
    </div>
  );
}
