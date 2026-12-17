import Link from "next/link";
import { connection } from "next/server";
import { PhotoGrid } from "@/components/PhotoGrid";
import { sql, type PhotoRow } from "@/lib/db";
import { LuArrowLeft } from "react-icons/lu";

export const metadata = { title: "รูปทั้งหมด — YWC21 Photos" };

export default async function Photos() {
  await connection();
  const photos = await sql<PhotoRow[]>`select id, name, folder, width, height from photo.photos order by folder, name`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-subtle hover:text-gold"><LuArrowLeft /> หน้าแรก</Link>
      <h1 className="mt-4 mb-1 text-3xl">รูปทั้งหมด</h1>
      <p className="mb-6 text-subtle">{photos.length.toLocaleString()} รูป — กดรูปเพื่อเปิด/ดาวน์โหลดจาก Drive</p>
      <PhotoGrid photos={photos} />
    </div>
  );
}
