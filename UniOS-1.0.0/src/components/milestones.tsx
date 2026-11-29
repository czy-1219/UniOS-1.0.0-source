import Link from "next/link";
import { deleteMilestone,saveMilestone } from "@/actions/mutations";
import type { githubCommits,knowledgeNotes,skillMilestones,skills,tasks } from "@/db/schema";
import { projectHref } from "@/lib/project-views";
import { dateLabel,milestoneStatuses,webUrl } from "@/lib/utils";
import { Field,Options,PanelHeading } from "./workbench";

type Milestone = typeof skillMilestones.$inferSelect;
type EvidenceOption = {id:string;title:string};
type Choices = {skills:EvidenceOption[];tasks:EvidenceOption[];notes:EvidenceOption[];commits:EvidenceOption[]};
type MilestonePanelProps = {
  projectId:string;
  items:Milestone[];
  skills:Pick<typeof skills.$inferSelect,"id"|"name">[];
  tasks:Pick<typeof tasks.$inferSelect,"id"|"title">[];
  notes:Pick<typeof knowledgeNotes.$inferSelect,"id"|"title"|"projectId">[];
  commits:Pick<typeof githubCommits.$inferSelect,"sha"|"hash"|"message"|"url">[];
};

function EvidenceField({label,name,items,selected}: {label:string;name:string;items:EvidenceOption[];selected?:string|null}) {
  return <Field label={label}><select name={name} defaultValue={selected ?? ""}>
    <option value="">无</option>
    {items.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}
  </select></Field>;
}

function MilestoneForm({projectId,choices,item}: {projectId:string;choices:Choices;item?:Milestone}) {
  return <form className="flow" action={saveMilestone.bind(null,projectId,item?.id ?? null)}>
    <div className="fields">
      <Field label="里程碑名称" full><input name="title" required maxLength={160} defaultValue={item?.title} placeholder="例如：能独立定位 FPGA 时序问题"/></Field>
      <Field label="达成标准" full><textarea name="criteria" rows={3} maxLength={1200} defaultValue={item?.criteria ?? ""} placeholder="写下能证明自己掌握这项能力的结果"/></Field>
      <EvidenceField label="关联技能" name="skill" items={choices.skills} selected={item?.skillId}/>
      <Field label="当前阶段"><select name="status" defaultValue={item?.status ?? "planned"}><Options values={milestoneStatuses}/></select></Field>
      <EvidenceField label="证据任务" name="task" items={choices.tasks} selected={item?.taskId}/>
      <EvidenceField label="证据笔记" name="note" items={choices.notes} selected={item?.noteId}/>
      <EvidenceField label="证据提交" name="commit" items={choices.commits} selected={item?.commitSha}/>
    </div>
    <div><button className="button default">{item ? "保存里程碑" : "创建里程碑"}</button></div>
  </form>;
}

export function MilestonePanel({projectId,items,skills,tasks,notes,commits}: MilestonePanelProps) {
  const achieved = items.filter(item=>item.status==="achieved").length;
  const choices:Choices = {
    skills:skills.map(skill=>({id:skill.id,title:skill.name})),
    tasks,
    notes:notes.map(note=>({id:note.id,title:note.title+(note.projectId===projectId ? "（本项目）" : "")})),
    commits:commits.map(commit=>({id:commit.sha,title:commit.hash.slice(0,7)+" · "+commit.message.split("\n")[0]})),
  };
  return <section className="flow">
    <PanelHeading title="技能里程碑" description="为想练会的能力设定达成标准，再用任务、笔记或代码提交记录证据。" action={<span className="badge blue">已达成 {achieved}/{items.length}</span>}/>
    <details className="card"><summary>添加里程碑</summary><MilestoneForm projectId={projectId} choices={choices}/></details>
    {items.map(item=>{
      const skill = skills.find(entry=>entry.id===item.skillId);
      const task = tasks.find(entry=>entry.id===item.taskId);
      const note = notes.find(entry=>entry.id===item.noteId);
      const commit = commits.find(entry=>entry.sha===item.commitSha);
      return <article id={"milestone-"+item.id} className="card flow milestone-entry" key={item.id}>
        <div className="inline between"><h3>{item.title}</h3><span className={"badge "+(item.status==="achieved" ? "green" : item.status==="practicing" ? "blue" : "")}>{milestoneStatuses[item.status]}</span></div>
        {(skill || item.achievedAt) && <div className="inline">{skill && <Link href={"/skills?"+new URLSearchParams({skill:skill.id})} className="text-link">{skill.name}</Link>}{item.achievedAt && <time className="subtle" dateTime={item.achievedAt}>达成于 {dateLabel(item.achievedAt)}</time>}</div>}
        {item.criteria && <p className="subtle whitespace-pre-wrap break-words">{item.criteria}</p>}
        {(task || note || commit) && <div className="inline" aria-label="里程碑证据">
          {task && <Link className="button secondary evidence-link" href={projectHref(projectId,"tasks")+"#task-"+encodeURIComponent(task.id)}>任务 · {task.title}</Link>}
          {note && <Link className="button secondary evidence-link" href={"/knowledge/"+encodeURIComponent(note.id)}>笔记 · {note.title}</Link>}
          {commit && <a className="button secondary evidence-link" target="_blank" rel="noreferrer" href={webUrl(commit.url)}>提交 · {commit.hash.slice(0,7)}</a>}
        </div>}
        <details><summary>编辑里程碑</summary><MilestoneForm key={item.updatedAt} projectId={projectId} item={item} choices={choices}/></details>
        <details><summary>删除里程碑</summary><form action={deleteMilestone.bind(null,projectId,item.id)}><button className="button secondary">确认删除</button></form></details>
      </article>;
    })}
    {!items.length && <p className="card empty">还没有里程碑。可以先写下这个项目里你最想练会的一项能力。</p>}
  </section>;
}
