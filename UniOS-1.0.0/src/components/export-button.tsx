"use client";

import { Download } from "lucide-react";
import { useState } from "react";

export function ExportButton() {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");

  async function download() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/export");
      if (!response.ok) {
        const body = await response.json().catch(()=>null);
        throw new Error(body?.error ?? "导出失败，请重试。");
      }
      const href = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = href;
      link.download = response.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "unios.zip";
      link.click();
      setTimeout(()=>URL.revokeObjectURL(href),30000);
    } catch (error) {
      setError(error instanceof Error ? error.message : "导出失败，请重试。");
    } finally {
      setBusy(false);
    }
  }

  return <div className="flow">
    <div><button type="button" className="button default" disabled={busy} onClick={download}><Download size={15}/>{busy ? "正在检查并打包…" : "导出 ZIP"}</button></div>
    {error && <p role="alert">{error}</p>}
  </div>;
}
