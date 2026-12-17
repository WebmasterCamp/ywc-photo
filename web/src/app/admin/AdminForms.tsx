"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LuCheck, LuX } from "react-icons/lu";

function useAdmin() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function call(body: object) {
    setBusy(true);
    const res = await fetch("/api/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    setBusy(false);
    if (res.ok) router.refresh();
    return res.ok;
  }
  return { busy, call };
}

export function ClaimActions({ id }: { id: number }) {
  const { busy, call } = useAdmin();
  return (
    <div className="flex gap-2 text-sm">
      <button disabled={busy} onClick={() => call({ action: "approve", id })} className="flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-accent-ink disabled:opacity-50"><LuCheck /> อนุมัติ</button>
      <button disabled={busy} onClick={() => call({ action: "reject", id })} className="flex items-center gap-1 rounded-full border border-line px-3 py-1 disabled:opacity-50"><LuX /> ปฏิเสธ</button>
    </div>
  );
}

export function RenameForm({ id, name }: { id: number; name: string }) {
  const { busy, call } = useAdmin();
  const [value, setValue] = useState(name);
  const [saved, setSaved] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setSaved(await call({ action: "rename", id, name: value }));
      }}
      className="flex gap-2"
    >
      <input
        value={value} maxLength={60} placeholder="ยังไม่มีชื่อ"
        onChange={(e) => { setValue(e.target.value); setSaved(false); }}
        className="min-w-0 flex-1 rounded-full border border-line bg-background px-3 py-1 text-sm outline-none focus:border-accent"
      />
      <button disabled={busy || value === name} className="rounded-full bg-foreground px-3 py-1 text-sm text-background disabled:opacity-30">
        {saved ? "✓" : "บันทึก"}
      </button>
    </form>
  );
}
