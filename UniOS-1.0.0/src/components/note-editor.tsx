"use client";
import { useState } from "react";
import { Markdown } from "./markdown";
export function NoteEditor({initial}: {initial:string}) {
  const [draft,setDraft] = useState(initial);
  const [mode,setMode] = useState<"write"|"preview">("write");
  return <div className="flow">
    <div className="inline" aria-label="编辑器视图"><button type="button" className="button secondary" aria-pressed={mode==="write"} onClick={()=>setMode("write")}>编辑 Markdown</button><button type="button" className="button secondary" aria-pressed={mode==="preview"} onClick={()=>setMode("preview")}>预览</button></div>
    <textarea hidden={mode!=="write"} name="content" aria-label="Markdown 正文" rows={14} value={draft} onChange={event=>setDraft(event.target.value)} spellCheck={false}/>
    {mode==="preview" && <div className="card">{draft ? <Markdown content={draft}/> : <p className="subtle">暂无正文。</p>}</div>}
  </div>;
}
