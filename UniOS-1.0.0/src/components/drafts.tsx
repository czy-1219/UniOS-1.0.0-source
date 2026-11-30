"use client";
import {useState} from "react";
import Link from "next/link";
import {convertReviewStep} from "@/actions/mutations";
import {Markdown} from "./markdown";
import {useDraftForm} from "./draft-form";
import {RequestButton} from "./request-button";

type ReviewStep = {id:string;title:string;step:string};

function ReviewStepField({project,week}: {project:ReviewStep;week:string}) {
  const [busy,setBusy] = useState(false);
  const [result,setResult] = useState<Awaited<ReturnType<typeof convertReviewStep>>>();
  return <div className="flow">
    <Link className="text-link" href={"/projects/"+project.id}>{project.title}</Link>
    <label className="field">下一步<input name={"nextStep:"+project.id} maxLength={500} defaultValue={project.step} onChange={()=>setResult(undefined)}/></label>
    <div className="inline">
      <label className="field">任务截止日期（选填）<input type="date" name={"stepDue:"+project.id}/></label>
      <button className="button secondary self-end" type="button" disabled={busy} onClick={async event=>{
        const form = event.currentTarget.form;
        if (!form) return;
        setBusy(true);
        setResult(undefined);
        try {
          const task = await convertReviewStep(week,project.id,new FormData(form));
          setResult(task);
        } catch {
          setResult({error:"创建任务失败，请重试。"});
        } finally { setBusy(false); }
      }}>{busy ? "创建中…" : "转成任务"}</button>
    </div>
    {result?.error && <p role="alert">{result.error}</p>}
    {result?.href && <div className="inline"><span className="subtle" role="status">{result.created ? "已创建任务" : "这条下一步已有任务"}</span><Link className="text-link" href={result.href}>查看任务</Link></div>}
  </div>;
}

export function ReviewDraft({initial,draftKey,action,enabled,week,projects,notes}: {initial:string;draftKey:string;action:(form:FormData)=>Promise<void>;enabled:boolean;week:string;projects:ReviewStep[];notes:{title:string;href:string;project:string}[]}) {
  const {formProps,pending,status,error,content,replaceContent} = useDraftForm(draftKey,action);
  const [noteHref,setNoteHref] = useState("");
  const [conclusion,setConclusion] = useState("");
  const note = notes.find(item=>item.href===noteHref);
  return <form className="flow" {...formProps}>
    {!!notes.length && <fieldset className="flow"><legend>本周学习记录</legend>
      <label className="field">选择笔记或文献<select value={noteHref} onChange={event=>setNoteHref(event.target.value)}>
        <option value="">选择一条记录</option>{notes.map(item=><option key={item.href} value={item.href}>{[item.project,item.title].filter(Boolean).join(" · ")}</option>)}
      </select></label>
      {note && <><Link href={note.href} className="text-link" target="_blank">查看原文</Link>
        <label className="field">我从中得出了什么结论？<input value={conclusion} onChange={event=>setConclusion(event.target.value)}/></label>
        <button className="button secondary" type="button" disabled={!conclusion.trim()} onClick={()=>{
          replaceContent((content ?? initial).trimEnd()+"\n\n"+conclusion.trim()+"（[学习记录]("+note.href+")）");
          setConclusion("");
        }}>写入周报</button></>}
    </fieldset>}
    <label className="field">复盘草稿（Markdown）<textarea rows={14} name="content" defaultValue={initial} required/></label>
    <fieldset className="flow"><legend>停滞项目的下一步</legend>
      {projects.map(project=><ReviewStepField key={project.id} project={project} week={week}/>)}
      {!projects.length && <p className="subtle">暂无停滞项目记录。</p>}
    </fieldset>
    <div className="inline"><button className="button default" disabled={pending}>{pending ? "保存中…" : "保存并归档"}</button><RequestButton label="AI 生成周报" endpoint="/api/ai/review" data={{week}} disabled={!enabled || pending} onResult={result=>replaceContent(result.markdown)}/><small className="subtle" role="status">{status}</small></div>
    {error && <p role="alert">{error}</p>}
    {enabled && <p className="subtle">生成时，所选周的记录会发送到已配置的模型服务，返回结果会填入草稿。</p>}
    <details><summary>预览草稿</summary><Markdown content={content ?? initial}/></details>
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
