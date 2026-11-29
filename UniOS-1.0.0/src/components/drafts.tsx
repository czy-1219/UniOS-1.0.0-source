"use client";
import {useState} from "react";
import {Markdown} from "./markdown";
import {RequestButton} from "./request-button";

export function ReviewDraft({initial,action,enabled,week,children}: {initial:string;action:(form:FormData)=>Promise<void>;enabled:boolean;week:string;children?:React.ReactNode}) {
  const [draft,setDraft] = useState(initial);
  return <form className="flow" action={action}>
    <label className="field">复盘草稿（Markdown）<textarea rows={14} name="content" value={draft} onChange={event=>setDraft(event.target.value)} required/></label>
    {children}
    <div className="inline"><button className="button default">保存并归档</button><RequestButton label="AI 生成周报" endpoint="/api/ai/review" data={{week}} disabled={!enabled} onResult={result=>setDraft(result.markdown)}/></div>
    {enabled && <p className="subtle">生成时，所选周的记录会发送到已配置的模型服务，返回结果会填入草稿。</p>}
    <details><summary>预览草稿</summary><Markdown content={draft}/></details>
  </form>;
}
export function ResumeDraft({projectId,enabled}: {projectId:string;enabled:boolean}) {
  const [result,setResult] = useState("");
  return <div className="flow">
    <p className="subtle">{enabled ? "生成时，项目记录和指标会发送到已配置的模型服务。" : "在设置中配置 LLM 后即可生成。"}</p>
    <RequestButton label="生成 STAR 要点" endpoint="/api/ai/resume" data={{projectId}} disabled={!enabled} onResult={data=>setResult(data.markdown)}/>
    {result && <Markdown content={result}/>}
  </div>;
}
