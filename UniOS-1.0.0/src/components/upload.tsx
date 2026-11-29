"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function Upload({projectId,paperId}: {projectId:string;paperId?:string}) {
  const router = useRouter();
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  return <details><summary>{paperId ? "上传并关联 PDF" : "上传本地附件"}</summary><form className="flow" onSubmit={async event => {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);setMessage("");
    try {
      const response = await fetch("/api/artifacts/upload",{method:"POST",body:new FormData(form)});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "上传失败");
      form.reset();router.refresh();setMessage(paperId ? "PDF 已关联。" : "附件已归档。");
    } catch(error) {setMessage(error instanceof Error ? error.message : "上传失败");}
    finally {setBusy(false);}
  }}><input type="hidden" name="projectId" value={projectId}/>{paperId && <input type="hidden" name="paperId" value={paperId}/>}<div className="fields"><label className="field">{paperId ? "PDF（最多 20 MB）" : "文件（最多 20 MB）"}<input type="file" name="file" accept={paperId ? ".pdf,application/pdf" : undefined} required/></label><label className="field">标题（可选）<input name="title"/></label><label className="field">说明<input name="summary"/></label></div><div className="inline"><button className="button default" disabled={busy}>{busy ? "上传中…" : paperId ? "上传 PDF" : "上传附件"}</button><span role="status">{message}</span></div></form></details>;
}
