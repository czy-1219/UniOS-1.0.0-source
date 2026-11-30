import Link from "next/link";
import { ArrowUpRight, CalendarDays, Check, Code2, FlaskConical } from "lucide-react";
import type { projects, tasks } from "@/db/schema";
import { getPulse, pulseLabels } from "@/lib/pulse";
import { dateLabel, projectTypes, statuses } from "@/lib/utils";
import { toggleTask } from "@/actions/mutations";

export function Heading({title, description, action, eyebrow}: {title: string; description?: string; action?: React.ReactNode; eyebrow?: React.ReactNode}) {
  return <div className="hero"><div>{eyebrow && <div className="eyeline">{eyebrow}</div>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>;
}
export function PanelHeading({title, description, action, id}: {title:string; description?:string; action?:React.ReactNode; id?:string}) {
  return <div className="section-head"><div><h2 id={id}>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>;
}
export function Field({label, children, full}: {label:string; children:React.ReactNode; full?:boolean}) {
  return <label className={full ? "field full" : "field"}>{label}{children}</label>;
}
export function Options({values}: {values: Record<string,string>}) {
  return Object.entries(values).map(([value, label]) => <option value={value} key={value}>{label}</option>);
}
export function ProjectCard({project, items, labels=[]}: {project:typeof projects.$inferSelect; items:(typeof tasks.$inferSelect)[]; labels?:string[]}) {
  const pulse = getPulse(project, items);
  const count = items.filter(item => item.status === "done").length;
  const Icon = project.type === "research" ? FlaskConical : Code2;
  return <Link className="card project-card" href={"/projects/"+project.id}>
    <div className="inline between"><span className={"tile-icon "+(project.type === "research" ? "purple" : "blue")}><Icon size={19}/></span><span className={"badge "+({healthy:"green",stalled:"orange",ready_to_archive:"blue",inactive:""}[pulse])}><i className="dot"/>{pulse === "inactive" ? statuses[project.status] : pulseLabels[pulse]}</span></div>
    <div><small className="subtle">{projectTypes[project.type]}</small><h3>{project.title}</h3></div>
    {(project.learningGoal || project.goal) && <p>{project.learningGoal && <strong>学习目标 · </strong>}{project.learningGoal || project.goal}</p>}
    <div className="inline">{labels.map(label => <span className="badge" key={label}>{label}</span>)}</div>
    <div className="flow" style={{gap:6}}><div className="inline between subtle"><small>任务进度</small><small>{count}/{items.length}</small></div><div className={pulse === "stalled" ? "progress stalled" : "progress"}><span style={{width:(items.length ? count/items.length*100 : 0)+"%"}}/></div></div>
    <div className="card-foot inline between"><span className="inline"><CalendarDays size={13}/>{project.deadline ? dateLabel(project.deadline) : "未设截止日期"}</span><ArrowUpRight size={15}/></div>
  </Link>;
}
export function TaskRow({task, projectTitle, today}: {task:typeof tasks.$inferSelect; projectTitle?:string; today?:string}) {
  const due = today && task.dueDate && (task.dueDate < today ? "overdue" : task.dueDate === today ? "due-today" : undefined);
  return <div className="task-row" id={"task-"+task.id}><form action={toggleTask.bind(null, task.id)}><button className={"check "+(task.status === "done" ? "done" : "")} aria-label={task.status === "done" ? "重新打开 "+task.title : "完成 "+task.title}>{task.status === "done" && <Check size={14}/>}</button></form><div><strong>{projectTitle ? <Link href={"/projects/"+task.projectId+"?tab=tasks#task-"+encodeURIComponent(task.id)}>{task.title}</Link> : task.title}</strong>
    {(projectTitle || task.dueDate) && <small>{projectTitle}{projectTitle && task.dueDate && " · "}{task.dueDate && <time className={due || undefined} dateTime={task.dueDate}>{dateLabel(task.dueDate)}{due && (due === "overdue" ? " · 已逾期" : " · 今日到期")}</time>}</small>}</div>{task.priority === "high" && <span className="badge orange">高优先级</span>}</div>;
}
