"use client";
import { useRouter } from "next/navigation";
import { NAME_MSG, NameFields } from "@/components/NameFields";

export function NameForm({ personId }: { personId: number }) {
  const router = useRouter();
  return (
    <NameFields
      send={async (nickname, house) => {
        const res = await fetch("/api/name", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ personId, nickname, house }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return data.error ?? "บันทึกไม่สำเร็จ";
        if (data.status === "merged") router.push(`/people/${data.personId}`);
        else if (data.status === "applied") router.refresh();
        return NAME_MSG[data.status] ?? "บันทึกแล้ว";
      }}
    />
  );
}
