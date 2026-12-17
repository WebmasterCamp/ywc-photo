"use client";
import { useState } from "react";
import { LuCheck, LuLoaderCircle } from "react-icons/lu";

export const NAME_MSG: Record<string, string> = {
  applied: "บันทึกชื่อแล้ว ขอบคุณ! 🎉",
  same: "ระบบรู้จักชื่อนี้อยู่แล้ว 👍",
  merged: "ชื่อนี้มีอยู่แล้วและหน้าเหมือนกัน — รวมเป็นคนเดียวกันให้แล้ว 🎉",
  taken: "ชื่อนี้มีคนอื่นใช้แล้ว (หน้าไม่เหมือนกัน) — เติมให้ต่าง เช่น วินเล็ก HIE",
  pending: "ชื่อนี้มีอยู่แล้ว แต่ระบบไม่แน่ใจว่าเป็นคนเดียวกัน — ส่งให้แอดมินตรวจแล้ว",
  no_match: "หาหน้าคุณในรูปค่ายไม่เจอ เลยยังบันทึกชื่อไม่ได้",
};

/** Nickname + optional house ("วิน" + "HIE") form. `send` posts it and returns a message to show. */
export function NameFields({
  send,
  extra,
  canSubmit = true,
}: {
  send: (nickname: string, house: string) => Promise<string>;
  extra?: React.ReactNode;
  canSubmit?: boolean;
}) {
  const [nickname, setNickname] = useState("");
  const [house, setHouse] = useState("");
  const [msg, setMsg] = useState("");
  const [sending, setSending] = useState(false);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setSending(true);
        setMsg(await send(nickname, house).catch(() => "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง"));
        setSending(false);
      }}
      className="space-y-3"
    >
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={30} required
          placeholder="ชื่อเล่น เช่น วิน"
          className="min-w-0 flex-1 rounded-md border border-line bg-background px-4 py-2 outline-none focus:border-gold"
        />
        <input
          value={house} onChange={(e) => setHouse(e.target.value.toUpperCase())} maxLength={20}
          placeholder="ชื่อบ้าน (ถ้ามี)"
          className="min-w-0 rounded-md border border-line bg-background px-4 py-2 uppercase outline-none focus:border-gold sm:w-40"
        />
        <button
          disabled={sending || !canSubmit || !nickname.trim()}
          className="flex items-center justify-center gap-1.5 rounded-md bg-accent px-5 py-2 font-medium text-accent-ink disabled:opacity-40"
        >
          {sending ? <LuLoaderCircle className="animate-spin" /> : <LuCheck />}
          {sending ? "กำลังบันทึก…" : "บันทึกชื่อ"}
        </button>
      </div>
      {nickname.trim() && house.trim() && (
        <p className="text-sm text-subtle">จะแสดงเป็น <b className="text-gold">{nickname.trim()} {house.trim()}</b></p>
      )}
      {extra}
      {msg && <p className="text-sm font-medium text-gold">{msg}</p>}
    </form>
  );
}
