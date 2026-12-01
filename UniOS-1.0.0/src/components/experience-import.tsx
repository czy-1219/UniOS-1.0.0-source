"use client";
import Link from "next/link";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {eligibleFile,fileHash,textBudget,type Evidence,type Material,type StoredEvent,type Confirmed} from "@/lib/experience";

type Draft=Confirmed & {picked:boolean;sourceEvidence:Evidence[]};
type Source=Material & {picked:boolean;omitted:number[]};
type Commit={hash:string;message:string;date:string;url:string};
type Props={projectId:string;existing:StoredEvent[];commits:Commit[];provider:string;enabled:boolean};
function combineEvidence(a:Evidence[],b:Evidence[]) {
  return [...new Map([...a,...b].map(ref=>[JSON.stringify(ref),ref])).values()];
}
const commitPath=(hash:string)=>"Git 提交/"+hash;

export function EvidenceList({evidence}:{evidence:Evidence[]}) {
  const [message,setMessage]=useState("");
  return <details><summary>查看来源（{evidence.length}）</summary>{evidence.map((ref,i)=><div className="card flow" key={i}>
    <strong className="break-all">{ref.path} · {ref.location}</strong><blockquote className="whitespace-pre-wrap">{ref.quote}</blockquote>
    {ref.path.startsWith("Git 提交/") ? null : <label className="field">核对原文件<input type="file" onChange={async e=>{
      const file=e.target.files?.[0]; if(!file)return;
      try{const bytes=await file.arrayBuffer(); if(await fileHash(bytes)!==ref.hash){setMessage("该文件与生成时的版本不同。");return;}
        const mime=/\.pdf$/i.test(ref.path) ? "application/pdf" : /\.(txt|md|csv|log|tsv|markdown)$/i.test(ref.path) ? "text/plain;charset=utf-8" : "application/octet-stream";
        const url=URL.createObjectURL(new Blob([bytes],{type:mime}));
        const a=document.createElement("a");a.href=url+(/\.pdf$/i.test(file.name) ? "#page="+(ref.location.match(/\d+/)?.[0] ?? 1) : "");
        a.target="_blank";a.rel="noopener noreferrer";if(!/\.(txt|md|csv|pdf)$/i.test(file.name))a.download=file.name;
        a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);setMessage("原文件校验通过。");
      }catch{setMessage("无法读取原文件。");}
    }}/></label>}
  </div>)}{message && <p role="status">{message}</p>}</details>;
}

async function request(payload:unknown){
  const res=await fetch("/api/experience",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
  const data=await res.json();if(!res.ok)throw Error(data.error || "请求失败。");return data;
}

export function ExperienceImport({projectId,existing,commits,provider,enabled}:Props){
  const router=useRouter();
  const [files,setFiles]=useState<File[]>([]);
  const [sources,setSources]=useState<Source[]>([]);
  const [drafts,setDrafts]=useState<Draft[]>([]);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("");
  const [errors,setErrors]=useState<string[]>([]);
  const [chosen,setChosen]=useState<string[]>([]);
  const selected=sources.filter(s=>s.picked).map(s=>({...s,blocks:s.blocks.filter((_,i)=>!s.omitted.includes(i))})).filter(s=>s.blocks.length);
  const total=selected.reduce((sum,s)=>sum+s.blocks.reduce((n,b)=>n+b.text.length,0),0);
  function edit(index:number,values:Partial<Draft>){setDrafts(prev=>prev.map((d,i)=>i===index ? {...d,...values}:d));}
  async function run(fn:()=>Promise<void>){setBusy(true);setStatus("");try{await fn();}catch(e){setStatus(e instanceof Error?e.message:"操作失败。");}finally{setBusy(false);}}
  function known(source:Material){return existing.some(row=>row.evidence.some(ref=>ref.path===source.path && ref.hash===source.hash));}
  function addSource(source:Material){setSources(prev=>[...prev.filter(s=>s.path!==source.path),{...source,picked:!known(source),omitted:[]}]);}
  return <details className="card"><summary>从材料生成项目经历</summary><fieldset disabled={busy} className="flow">
    <label className="field">选择本机材料文件夹<input type="file" multiple {...{webkitdirectory:""}} onChange={e=>{
      setFiles(Array.from(e.target.files ?? []).filter(f=>eligibleFile(f.webkitRelativePath)));setSources([]);setChosen([]);setDrafts([]);setErrors([]);setStatus("已列出支持的文件。");
    }}/></label>
    <small>支持 PDF、Word (.docx)、PowerPoint (.pptx)、Markdown、文本及常见源码。先勾选文件，再在本机提取正文。</small>
    {files.map(file=><label key={file.webkitRelativePath} className="break-all"><input type="checkbox" checked={chosen.includes(file.webkitRelativePath)} onChange={e=>{
      const path=file.webkitRelativePath;
      setChosen(e.target.checked ? [...chosen,path] : chosen.filter(p=>p!==path));
      setSources([]);setDrafts([]);
    }}/> {file.webkitRelativePath}</label>)}
    {!!files.length && <button className="button secondary" type="button" disabled={!chosen.length || chosen.length>40} onClick={()=>run(async()=>{
      const {extractMaterial}=await import("@/lib/read-material");const failed:string[]=[];
      setSources([]);setDrafts([]);
      for(const file of files.filter(f=>chosen.includes(f.webkitRelativePath))){
        try{addSource(await extractMaterial(file));}catch(e){failed.push(file.name+" · "+(e instanceof Error?e.message:"读取失败"));}
      }
      setErrors(failed);setStatus("请核对并勾选将发送的正文。");
    })}>预览所选文件（最多 40 份）</button>}
    {!!commits.length && <details><summary>添加已同步的 Git 提交</summary>{commits.map(commit=><button className="button secondary" type="button" key={commit.hash} onClick={()=>run(async()=>{
      const text=[commit.date,commit.hash,commit.message,commit.url].join("\n");
      addSource({path:commitPath(commit.hash),hash:await fileHash(new TextEncoder().encode(text).buffer),blocks:[{location:"提交记录",text}]});setDrafts([]);
    })}>{commit.hash.slice(0,7)} · {commit.message.split("\n")[0]}</button>)}</details>}
    {errors.map(e=><p key={e} role="alert">{e}</p>)}
    {sources.map((s,i)=><div className="flow" key={s.path}><label><input type="checkbox" checked={s.picked} onChange={e=>{setSources(sources.map((v,j)=>j===i?{...v,picked:e.target.checked}:v));setDrafts([]);}}/> {s.path} {known(s) && "（已引用此版本）"}</label>
      <details><summary>预览发送内容</summary>{s.blocks.map((b,j)=><div key={j}><label><input type="checkbox" checked={!s.omitted.includes(j)} onChange={e=>{setSources(sources.map((v,k)=>k===i?{...v,omitted:e.target.checked?v.omitted.filter(n=>n!==j):[...v.omitted,j]}:v));setDrafts([]);}}/> {b.location}</label><pre className="whitespace-pre-wrap break-words">{b.text}</pre></div>)}</details></div>)}
    {enabled ? <small>接收方为 {provider}。仅发送上方勾选材料的相对路径、位置和正文。已选 {total} / {textBudget} 字符。</small> : <Link className="text-link" href="/settings">配置模型 API 后即可生成</Link>}
    <button type="button" className="button default" disabled={!enabled || !selected.length || selected.length>40 || total>textBudget} onClick={()=>run(async()=>{
      const data=await request({mode:"analyze",projectId,materials:selected.map(({path,blocks,hash})=>({path,blocks,hash}))});
      setDrafts(data.events.map((d:Pick<Draft,"date"|"title"|"summary"|"evidence">)=>{
        const matches=existing.filter(old=>old.title===d.title && old.evidence.some(a=>d.evidence.some(b=>a.path===b.path)));
        const target=matches.length===1 ? matches[0] : undefined;
        return {...d,id:target?.id ?? crypto.randomUUID(),previous:target?.previous,role:target?.role ?? "",career:target?.career ?? false,
          sourceEvidence:d.evidence,evidence:combineEvidence(target?.evidence ?? [],d.evidence),picked:!target};
      }));
      setStatus(data.events.length ? "草稿已生成。核对日期、经历和引文后保存。" : "材料中没有可核实的项目节点。");
    })}>发送所选材料并生成</button>
    {!!existing.length && <details><summary>修订已确认的经历</summary>{existing.map(row=><button type="button" className="button secondary" key={row.id} disabled={drafts.some(d=>d.id===row.id)} onClick={()=>setDrafts([...drafts,{...row,picked:true,sourceEvidence:row.evidence}])}>{row.date} · {row.title}</button>)}</details>}
    {drafts.map((d,i)=><section className="card flow" key={i}><label><input type="checkbox" checked={d.picked} onChange={e=>edit(i,{picked:e.target.checked})}/> 保存此节点</label>
      {!!existing.length && <label className="field">保存位置<select value={d.previous?d.id:""} onChange={e=>{
        const old=existing.find(x=>x.id===e.target.value);
        edit(i,old?{id:old.id,previous:old.previous,role:old.role,career:old.career,evidence:combineEvidence(old.evidence,d.sourceEvidence)}:{id:crypto.randomUUID(),previous:undefined,evidence:d.sourceEvidence});
      }}><option value="">新建节点</option>{existing.map(x=><option key={x.id} value={x.id}>修订 · {x.date} · {x.title}</option>)}</select></label>}
      {d.previous && <details><summary>对照已保存正文</summary>{existing.find(x=>x.id===d.id)?.summary}</details>}
      <label className="field">发生日期<input type="date" value={d.date} onChange={e=>edit(i,{date:e.target.value})}/></label>
      <label className="field">标题<input value={d.title} onChange={e=>edit(i,{title:e.target.value})}/></label>
      <label className="field">经历与迭代<textarea rows={4} value={d.summary} onChange={e=>edit(i,{summary:e.target.value})}/></label>
      <label className="field">我负责的工作<input value={d.role} onChange={e=>edit(i,{role:e.target.value})}/></label>
      <EvidenceList evidence={d.evidence}/>
      <label><input type="checkbox" checked={d.career} onChange={e=>edit(i,{career:e.target.checked})}/> 加入大学生涯日历</label>
      {i>0 && <button type="button" className="button secondary" onClick={()=>{
        const prev=drafts[i-1];setDrafts([...drafts.slice(0,i-1),{...prev,role:[prev.role,d.role].filter(Boolean).join("\n"),career:prev.career || d.career,sourceEvidence:[...prev.sourceEvidence,...d.sourceEvidence],summary:prev.summary+"\n"+d.summary,evidence:combineEvidence(prev.evidence,d.evidence)},...drafts.slice(i+1)]);
      }}>合并到上一条</button>}
    </section>)}
    {!!drafts.length && <button className="button default" type="button" disabled={!drafts.some(d=>d.picked) || drafts.some(d=>d.picked && (!d.date || !d.title.trim() || !d.summary.trim()))} onClick={()=>run(async()=>{
      const result=await request({mode:"save",projectId,entries:drafts.filter(d=>d.picked)});
      setDrafts([]);setSources([]);setChosen([]);setStatus("已保存 "+result.saved+" 个节点。");router.refresh();
    })}>确认保存到时间线</button>}
  </fieldset>{(busy || status) && <p role="status">{busy?"处理中…":status}</p>}</details>;
}
