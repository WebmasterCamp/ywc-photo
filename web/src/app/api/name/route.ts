import { invalidate } from "@/lib/cache";
import { sql } from "@/lib/db";
import { applyName, composeName } from "@/lib/names";

// Name a face group from its page ("ยังไม่ใส่ชื่อเล่น" → "วิน HIE").
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const personId = Number(body.personId);
  const name = composeName(body.nickname, body.house);
  if (!Number.isInteger(personId) || !name) return Response.json({ error: "ใส่ชื่อเล่นก่อน" }, { status: 400 });

  const result = await sql.begin((tx) => applyName(tx, personId, name));
  invalidate();
  if (!result) return Response.json({ error: "ไม่พบคนนี้" }, { status: 404 });
  return Response.json({ ...result, name });
}
