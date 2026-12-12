import Link from "next/link";
import Image from "next/image";
import { ExternalLink, FileText, GitCommit, Paperclip } from "lucide-react";
import type { artifacts, githubCommits, projectLogs, tasks } from "@/db/schema";
import { deleteTask, saveArtifactLink, saveLog, saveTask } from "@/actions/mutations";
import { dateLabel, json, logTypes, priorities, sortStamp, taskStatuses, webUrl } from "@/lib/utils";
import { Field, Options, PanelHeading, TaskRow } from "./workbench";
import { Markdown } from "./markdown";
import {EvidenceList} from "./experience-import";
import type {StoredEvent} from "@/lib/experience";
import { Upload } from "./upload";

export function TaskPanel({projectId, items, writing=false}: {projectId:string;items:(typeof tasks.$inferSelect)[];writing?:boolean}) {
  const sections = writing ? [...new Set(items.map(task => task.section || ""))] : [""];
  return <section className="flow"><PanelHeading title={writing ? "论文与汇报写作" : "任务清单"}/><details className="card"><summary>{writing ? "添加写作任务" : "添加任务"}</summary><TaskForm projectId={projectId}/></details>
    {sections.map(section => {
      const group = items.filter(task => !writing || (task.section || "") === section);
      const done = group.filter(task => task.status === "done").length;
      return <div className="card flow" key={section}>
      {writing && <><div className="inline between"><h3>{section || "未分章"}</h3><small className="subtle">已完成 {done}/{group.length}</small></div><div className="progress" role="progressbar" aria-label={(section || "未分章")+"写作进度"} aria-valuemin={0} aria-valuemax={group.length} aria-valuenow={done}><span style={{width:done/group.length*100+"%"}}/></div></>}
      {group.map(task => <article key={task.id}>
      <TaskRow task={task}/>
      {task.reviewWeek && <p><Link className="text-link" href={"/review?week="+task.reviewWeek}>来源周报</Link> · {task.reviewConclusion}{task.reviewResult && " · 结果："+task.reviewResult}</p>}
      {task.description && <p className="subtle whitespace-pre-wrap break-words">{task.description}</p>}
      <details><summary>编辑 · {taskStatuses[task.status]}</summary><TaskForm projectId={projectId} task={task}/><form className="mt-2" action={deleteTask.bind(null,task.id)}><button className="button secondary">删除任务</button></form></details>
    </article>)}{!group.length && <p className="empty">暂无任务。</p>}</div>})}
    {writing && !sections.length && <div className="card empty">添加写作任务时填写章节，即可按章节追踪。</div>}
  </section>;
}
function TaskForm({projectId,task}: {projectId:string;task?:typeof tasks.$inferSelect}) {
  return <form className="flow" action={saveTask.bind(null,projectId,task?.id ?? null)}>
    <div className="fields"><Field label="任务名称" full><input name="title" required defaultValue={task?.title}/></Field>
      <Field label="任务说明" full><textarea name="description" rows={2} defaultValue={task?.description ?? ""}/></Field>
      <Field label="状态"><select name="status" defaultValue={task?.status ?? "todo"}><Options values={taskStatuses}/></select></Field>
      <Field label="优先级"><select name="priority" defaultValue={task?.priority ?? "medium"}><Options values={priorities}/></select></Field>
      <Field label="截止日期"><input type="date" name="dueDate" defaultValue={task?.dueDate ?? ""}/></Field>
      <Field label="章节"><input name="section" placeholder="例如 Results" defaultValue={task?.section ?? ""}/></Field>
    </div><div><button className="button default">保存任务</button></div>
  </form>;
}
export function Timeline({projectId, logs, commits,experiences}: {experiences:StoredEvent[];projectId:string;logs:(typeof projectLogs.$inferSelect)[];commits:(typeof githubCommits.$inferSelect)[]}) {
  const entries = [...logs.map(log => ({date:log.createdAt,log,commit:null,experience:null})),...commits.map(commit => ({date:commit.committedAt,log:null,commit,experience:null})),...experiences.map(experience=>({date:experience.date,log:null,commit:null,experience}))].sort((a,b) => sortStamp(b.date)-sortStamp(a.date));
  return <section className="flow"><PanelHeading title="项目时间线" description="按时间查看项目经历、日志和 GitHub 提交。"/>
    <details className="card"><summary>记录进展、决策或指标</summary><form action={saveLog.bind(null,projectId)} className="flow">
      <div className="fields"><Field label="标题"><input name="title" required/></Field><Field label="类型"><select name="type"><Options values={logTypes}/></select></Field>
      <Field label="正文（Markdown）" full><textarea name="content" required rows={4}/></Field><Field label="指标（JSON，可选）" full><input name="metrics" placeholder={'{"latency_ms": 12.4}'}/></Field></div><div><button className="button default">保存日志</button></div>
    </form></details>
    {entries.map(({date,log,commit,experience}) => {
      if(experience) return <article key={experience.id} id={"experience-"+experience.id} className="card flow">
        <small>{experience.date} · 项目经历{experience.career ? " · 大学生涯" : ""}</small>
        <h3>{experience.title}</h3><p className="whitespace-pre-wrap">{experience.summary}</p>
        {experience.role && <p>我的工作 · {experience.role}</p>}
        <EvidenceList evidence={experience.evidence}/>
        {experience.evidence.flatMap(ref=>{const source=commits.find(c=>ref.path==="Git 提交/"+c.hash);return source ? [<a className="text-link" key={ref.hash+ref.quote} href={webUrl(source.url)} target="_blank" rel="noreferrer">查看提交 {source.hash.slice(0,7)}</a>] : [];})}
      </article>;
      const title = log?.title ?? commit!.message.split("\n")[0];
      const files = commit ? json<string[]>(commit.filesChangedJson,[]) : [];
      const metrics = log ? json<Record<string,string|number>>(log.metricsJson,{}) : {};
      const href = "/knowledge/new?" + new URLSearchParams({project:projectId,...(log ? {log:log.id} : {commit:commit!.sha})});
      return <article className="card flow" key={log?.id ?? commit!.sha}><div className="inline between"><div className="inline"><span className={"tile-icon "+(log ? "blue" : "purple")}>{log ? <FileText size={18}/> : <GitCommit size={18}/>}</span><div><h3>{title}</h3><small className="subtle">{log ? logTypes[log.type] : [commit?.authorName,commit?.hash.slice(0,7)].filter(Boolean).join(" · ")} · {dateLabel(date)}</small></div></div><Link href={href} className="text-link">沉淀到知识库</Link></div>
        {log && <Markdown content={log.contentMd}/>}
        {!!Object.keys(metrics).length && <div className="inline">{Object.entries(metrics).map(([name,value]) => <span className="badge blue" key={name}>{name} {value}</span>)}</div>}
        {!!files.length && <details><summary>{files.length} 个改动文件</summary><ul>{files.map(file => <li key={file}><code>{file}</code></li>)}</ul></details>}
        {commit && <a className="text-link" href={webUrl(commit.url)} target="_blank" rel="noreferrer">查看提交 <ExternalLink size={13}/></a>}
      </article>;
    })}
    {!entries.length && <div className="card empty">暂无活动记录。</div>}
  </section>;
}
export function ArtifactPanel({projectId, items}: {projectId:string;items:(typeof artifacts.$inferSelect)[]}) {
  return <section className="flow"><PanelHeading title="成果归档"/><div className="card flow"><Upload projectId={projectId}/>
    <details><summary>添加成果链接</summary><form className="flow" action={saveArtifactLink.bind(null,projectId)}><div className="fields"><Field label="标题"><input name="title" required/></Field><Field label="链接"><input type="url" name="url" required/></Field><Field label="说明" full><input name="summary"/></Field></div><div><button className="button default">保存链接</button></div></form></details>
  </div><div className="card">{items.map(item => {
    const file = item.filePath ? "/api/artifacts/"+item.filePath.split("/").map(encodeURIComponent).join("/") : null;
    const image = file && item.type === "image";
    return <div className="record-row" id={"artifact-"+item.id} key={item.id}><span className="tile-icon blue"><Paperclip size={17}/></span>
      <div className="flow"><div><strong>{item.title}</strong><small>{item.summary || dateLabel(item.createdAt)}</small></div>
        {image && <a href={file} target="_blank" rel="noreferrer" aria-label={"预览 "+item.title}><Image src={file} alt={item.title} width={260} height={180} unoptimized className="artifact-preview"/></a>}
        <div className="inline">{file && <a className="text-link" href={file+"?download=1"}>下载文件</a>}<a target="_blank" rel="noreferrer" className="text-link" href={file ?? webUrl(item.url)}>{file ? "打开文件" : "打开链接"} <ExternalLink size={14}/></a></div>
      </div>
    </div>;
  })}{!items.length && <p className="empty">暂无成果。</p>}</div></section>;
}
