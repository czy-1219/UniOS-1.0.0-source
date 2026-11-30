"use client";
import { useState } from "react";
import {useRouter} from "next/navigation";
import {useDraftForm} from "./draft-form";
import { Markdown } from "./markdown";
export function NoteEditor({initial,draftKey,isNew,action,children}: {initial:string;draftKey:string;isNew:boolean;action:(form:FormData)=>Promise<string>;children:React.ReactNode}) {
  const router = useRouter();
  const {formProps,pending,status,error,content} = useDraftForm(draftKey,action,key=>{
    if (isNew) router.push("/knowledge/"+key);
  });
  const draft = content ?? initial;
  const [mode,setMode] = useState<"write"|"preview">("write");
  return <form className="card flow" {...formProps}>
    {children}
    <div className="inline" aria-label="编辑器视图"><button type="button" className="button secondary" aria-pressed={mode==="write"} onClick={()=>setMode("write")}>编辑 Markdown</button><button type="button" className="button secondary" aria-pressed={mode==="preview"} onClick={()=>setMode("preview")}>预览</button></div>
    <textarea hidden={mode!=="write"} name="content" aria-label="Markdown 正文" rows={14} defaultValue={initial} spellCheck={false}/>
    {mode==="preview" && <div className="card">{draft ? <Markdown content={draft}/> : <p className="subtle">暂无正文。</p>}</div>}
    <div className="inline"><button className="button default" disabled={pending}>{pending ? "保存中…" : "保存笔记"}</button><small className="subtle" role="status">{status}</small></div>
    {error && <p role="alert">{error}</p>}
  </form>;
}
