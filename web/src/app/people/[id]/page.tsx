import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { FaceThumb } from "@/components/FaceThumb";
import { PhotoGrid } from "@/components/PhotoGrid";
import { getPerson } from "@/lib/people";
import { NameForm } from "./NameForm";
import { LuArrowLeft } from "react-icons/lu";

export default async function Person({ params }: PageProps<"/people/[id]">) {
  await connection();
  const id = Number((await params).id);
  const person = Number.isInteger(id) ? await getPerson(id) : null;
  if (!person) notFound();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <Link href="/people" className="inline-flex items-center gap-1 text-sm text-subtle hover:text-gold"><LuArrowLeft /> สมาชิกค่าย</Link>
      <div className="mt-4 mb-8 flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
        {person.cover && <FaceThumb face={person.cover} size={128} />}
        <div className="w-full flex-1">
          <h1 className="text-3xl">{person.name ?? "ยังไม่ใส่ชื่อเล่น"}</h1>
          <p className="mt-1 mb-4 text-subtle">{person.photos.length} รูป — กดรูปเพื่อเปิด/ดาวน์โหลดจาก Drive</p>
          <div className="rounded-lg border border-line bg-card p-4 text-left">
            <p className="mb-3 text-sm text-subtle">
              {person.name ? "ชื่อไม่ถูก? แก้ได้เลย" : "รู้จักคนนี้มั้ย? ใส่ชื่อเล่นให้หน่อย"}
            </p>
            <NameForm personId={person.id} />
          </div>
        </div>
      </div>
      <PhotoGrid photos={person.photos} />
    </div>
  );
}
