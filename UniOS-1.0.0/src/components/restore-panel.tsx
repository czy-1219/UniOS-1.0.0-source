"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Summary = {projects:number;notes:number;tasks:number;reviews:number;milestones:number;attachments:number;missing:number};

export function RestorePanel({directories,portable}: {directories:string[];portable:boolean}) {
  const [file,setFile] = useState<File>();
  const [summary,setSummary] = useState<Summary>();
  const [directory,setDirectory] = useState("");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const router = useRouter();

  async function run(mode:"preview"|"restore") {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/restore?mode="+mode,{method:"POST",body:file,headers:{"Content-Type":"application/zip"}});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "备份操作失败。");
      setSummary(data.summary);
      if (data.directory) { setDirectory(data.directory); router.refresh(); }
    } catch (error) { setError(error instanceof Error ? error.message : "备份操作失败。"); }
    finally { setBusy(false); }
  }

  return <div className="flow">
    <label className="field">UniOS 备份 ZIP（最多 256 MB）<input type="file" accept=".zip,application/zip" disabled={busy} onChange={event=>{
      setFile(event.currentTarget.files?.[0]);setSummary(undefined);setDirectory("");setError("");
    }}/></label>
    <div className="inline">
      <button className="button secondary" type="button" disabled={!file || busy || !!directory} onClick={()=>run("preview")}>预览备份</button>
      {summary && !directory && <button className="button default" type="button" disabled={busy || summary.missing>0} onClick={()=>run("restore")}>恢复到独立工作区</button>}
    </div>
    {busy && <p role="status">正在处理备份…</p>}
    {error && <p role="alert">{error}</p>}
    {summary && <p role="status">{summary.projects} 个项目 · {summary.notes} 篇笔记 · {summary.tasks} 条任务 · {summary.reviews} 份周报 · {summary.milestones} 个里程碑 · {summary.attachments} 个附件</p>}
    {!!summary?.missing && <p role="alert">备份缺少 {summary.missing} 个附件。请确认原件后重新导出。</p>}
    {directory && <p role="status">已恢复到独立工作区。</p>}
    {[...new Set([...(directory ? [directory] : []),...directories])].map(location=><details key={location} open={location===directory}>
      <summary>打开已恢复的工作区</summary>
      <p className="subtle break-all">{location}</p>
      <p className="subtle">{portable ? "在便携包解压目录另开一个 PowerShell 窗口：" : "在 UniOS 项目目录另开一个终端，选择对应命令："}</p>
      <h3>Windows PowerShell</h3>
      <pre className="card whitespace-pre-wrap break-all">{"$env:UNIOS_STORAGE_DIR = '"+location.replaceAll("'","''")+"'\n"+(portable ? ".\\Start-UniOS.cmd --port 3001" : "npm.cmd run personal -- --port 3001")}</pre>
      {!portable && <><h3>macOS / Linux</h3>
      <pre className="card whitespace-pre-wrap break-all">{"UNIOS_STORAGE_DIR='"+location.replaceAll("'","'\\''")+"' npm run personal -- --port 3001"}</pre></>}
      <a className="text-link" href="http://127.0.0.1:3001" target="_blank" rel="noreferrer">打开 3001 端口的工作台</a>
    </details>)}
  </div>;
}
