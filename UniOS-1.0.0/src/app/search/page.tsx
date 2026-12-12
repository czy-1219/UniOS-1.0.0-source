import Link from "next/link";
import { sql, or, type SQLWrapper } from "drizzle-orm";
import { db } from "@/db";
import { projects as p, tasks as t, knowledgeNotes as n, experiments as e, experiences as x, artifacts as a, skillMilestones as m } from "@/db/schema";
import { Heading } from "@/components/workbench";
import { projectHref, milestoneHref } from "@/lib/project-views";

function search(query:string) {
  const matches=(...columns:SQLWrapper[])=>or(...columns.map(c=>sql`instr(lower(${c}),lower(${query}))>0`));
  const names = new Map(db.select({id:p.id,title:p.title}).from(p).all().map(r=>[r.id,r.title]));
  const entry=(kind:string,title:string,href:string,id?:string|null)=>({kind,title,href,project:id?names.get(id):""});
  return [
    ...db.select({id:p.id,title:p.title}).from(p).where(matches(p.title,p.goal,p.learningGoal,p.role)).all()
      .map(r=>entry("项目",r.title,projectHref(r.id))),
    ...db.select({id:t.id,title:t.title,pid:t.projectId}).from(t).where(matches(t.title,t.description)).all()
      .map(r=>entry("任务",r.title,projectHref(r.pid,"tasks")+"#task-"+encodeURIComponent(r.id),r.pid)),
    ...db.select({id:n.id,title:n.title,pid:n.projectId,type:n.type}).from(n).where(matches(n.title,n.contentMd)).all()
      .map(r=>entry(r.type==="paper"?"文献":"笔记",r.title,"/knowledge/"+encodeURIComponent(r.id),r.pid)),
    ...db.select({id:e.id,title:e.name,pid:e.projectId}).from(e).where(matches(e.name,e.hypothesis,e.conclusion)).all()
      .map(r=>entry("实验",r.title,projectHref(r.pid,"experiments")+"#experiment-"+encodeURIComponent(r.id),r.pid)),
    ...db.select({id:x.id,title:x.title,pid:x.projectId}).from(x).where(matches(x.title,x.summary,x.role)).all()
      .map(r=>entry("经历",r.title,projectHref(r.pid,"timeline")+"#experience-"+encodeURIComponent(r.id),r.pid)),
    ...db.select({id:a.id,title:a.title,pid:a.projectId}).from(a).where(matches(a.title,a.summary)).all()
      .map(r=>entry("成果",r.title,projectHref(r.pid,"artifacts")+"#artifact-"+encodeURIComponent(r.id),r.pid)),
    ...db.select({id:m.id,title:m.title,pid:m.projectId}).from(m).where(matches(m.title,m.criteria)).all()
      .map(r=>entry("里程碑",r.title,milestoneHref(r.pid,r.id),r.pid)),
  ];
}

export default async function SearchPage({searchParams}:{searchParams:Promise<{q?:string}>}) {
  const {q}=await searchParams;
  const query=typeof q==="string"?q.trim().slice(0,200):"";
  const results=query?search(query):[];
  return <>
    <Heading title="全局搜索" description="查找项目、任务、笔记、文献、实验、经历、成果和技能里程碑。"/>
    <form key={query} className="card" style={{display:"flex",gap:10}} action="/search">
      <input type="search" name="q" aria-label="关键词" placeholder="输入标题或内容关键词" defaultValue={query} maxLength={200} autoFocus/>
      <button className="button default" style={{flexShrink:0}}>搜索</button>
    </form>
    {query && <section className="card">
      <h2>{results.length ? "找到 "+results.length+" 条记录":"没有匹配的记录"}</h2>
      {results.map(r=><Link key={r.href} className="record-row" href={r.href}>
        <span className="badge blue">{r.kind}</span><div><strong>{r.title}</strong><small>{r.project}</small></div>
      </Link>)}
    </section>}
  </>;
}
