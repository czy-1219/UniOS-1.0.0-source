"use client";
import Link from "next/link";
import { useState } from "react";
import { Download } from "lucide-react";

type Row = {key:string;projectId:string;project:string;title:string;kind:string;date:string;detail:string;href:string};

export default function Portfolio({rows}:{rows:Row[]}) {
  const [query,setQuery]=useState("");
  const [project,setProject]=useState("");
  const [kind,setKind]=useState("");
  const [selected,setSelected]=useState<string[]>([]);
  const options = new Map(rows.map(r=>[r.projectId,r.project]));
  const visible = rows.filter(r=>(!project || project===r.projectId) && (!kind || kind===r.kind)
    && [r.project,r.title,r.detail,r.date].some(s=>s.toLowerCase().includes(query.trim().toLowerCase())));
  const chosen = rows.filter(r=>selected.includes(r.key));
  function download() {
    const content = chosen.map(r=>["## "+r.title,r.date+" · "+r.project+" · "+r.kind,r.detail].join("\n\n")).join("\n\n");
    const link = document.createElement("a");
    link.href=URL.createObjectURL(new Blob(["# 成果集\n\n",content],{type:"text/markdown;charset=utf-8"}));
    link.download="UniOS-成果集.md";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  if (!rows.length) return <section className="card flow"><h2>还没有成果</h2>
    <p>在项目中归档作品、达成技能里程碑或保存项目经历后，记录会出现在这里。</p>
    <Link className="text-link" href="/projects">打开项目 →</Link></section>;
  return <>
    <section className="card flow">
      <div className="portfolio-filters">
        <input type="search" aria-label="搜索成果" placeholder="搜索标题、贡献或日期" value={query} onChange={e=>setQuery(e.target.value)}/>
        <select aria-label="项目" value={project} onChange={e=>setProject(e.target.value)}><option value="">全部项目</option>
          {[...options].map(([id,name])=><option value={id} key={id}>{name}</option>)}</select>
        <select aria-label="成果类型" value={kind} onChange={e=>setKind(e.target.value)}><option value="">全部类型</option>
          {[...new Set(rows.map(r=>r.kind))].map(k=><option key={k}>{k}</option>)}</select>
      </div>
      <div className="inline between">
        <div className="inline"><button className="text-link" onClick={()=>setSelected([...new Set([...selected,...visible.map(r=>r.key)])])}>全选当前 {visible.length} 项</button>
          <button className="text-link" onClick={()=>setSelected([])}>清空选择</button></div>
        <button className="button default" disabled={!chosen.length} onClick={download}><Download size={16}/>导出 Markdown · {chosen.length}</button>
      </div>
      {chosen.some(c=>!visible.includes(c)) && <p className="subtle">导出包含其他筛选条件下已选的成果。</p>}
    </section>
    <div className="portfolio-list">{visible.map(r=><article className="card flow" key={r.key}>
      <div className="inline between"><span className="badge blue">{r.kind}</span><small>{r.date}</small></div>
      <label className="inline"><input type="checkbox" checked={selected.includes(r.key)}
        onChange={e=>setSelected(e.target.checked?[...selected,r.key]:selected.filter(k=>k!==r.key))}/><strong>{r.title}</strong></label>
      {r.detail && <p className="subtle whitespace-pre-wrap">{r.detail}</p>}
      <Link className="text-link" href={r.href}>{r.project} · 查看来源 →</Link>
    </article>)}</div>
    {!visible.length && <p className="empty">没有符合条件的成果。</p>}
  </>;
}
