"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function RequestButton({ label, endpoint, data, onResult, disabled }: {
  label: string; endpoint: string; data: Record<string, unknown>; onResult?: (result: Record<string, string>) => void; disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const router = useRouter();
  return <span className="request"><button className="button secondary" type="button" disabled={busy || disabled} onClick={async () => {
    setBusy(true); setMessage(""); setFailed(false);
    try {
      const response = await fetch(endpoint, { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(data) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "请求失败");
      if (onResult) onResult(result);
      else { setMessage(result.message ?? "已完成"); router.refresh(); }
    } catch (error) { setFailed(true); setMessage(error instanceof Error ? error.message : "请求失败"); }
    finally { setBusy(false); }
  }}>{busy ? "处理中…" : label}</button>{message && <small role={failed ? "alert" : "status"}>{message}</small>}</span>;
}
