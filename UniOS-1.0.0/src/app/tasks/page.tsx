import Link from "next/link";
import { asc,eq,ne } from "drizzle-orm";
import { db } from "@/db";
import { projects,tasks } from "@/db/schema";
import { Heading,TaskRow } from "@/components/workbench";
import { dateKey,statuses } from "@/lib/utils";

const filters = [
  {value:"",label:"全部",empty:"暂无未完成任务。"},
  {value:"today",label:"今天",empty:"今天没有到期的未完成任务。"},
  {value:"overdue",label:"逾期",empty:"暂无逾期任务。"},
  {value:"undated",label:"无日期",empty:"暂无未设日期的任务。"},
] as const;

export default async function TasksPage({searchParams}: {searchParams:Promise<{filter?:string}>}) {
  const {filter} = await searchParams;
  const selected = filters.find(item=>item.value===filter) ?? filters[0];
  const today = dateKey();
  const open = db.select({task:tasks,project:projects.title,projectStatus:projects.status})
    .from(tasks).innerJoin(projects,eq(tasks.projectId,projects.id)).where(ne(tasks.status,"done"))
    .orderBy(asc(tasks.dueDate),asc(tasks.createdAt)).all();
  const dated = open.filter(({task})=>task.dueDate);
  const undated = open.filter(({task})=>!task.dueDate);
  const groups = {
    "": [...dated,...undated],
    today: dated.filter(({task})=>task.dueDate===today),
    overdue: dated.filter(({task})=>task.dueDate && task.dueDate<today),
    undated,
  };
  const visible = groups[selected.value];
  return <>
    <Heading title="待办" description="查看所有项目的未完成任务。"/>
    <nav className="tabs" aria-label="待办筛选">
      {filters.map(item=><Link key={item.value} href={item.value ? "/tasks?filter="+item.value : "/tasks"} aria-current={selected.value===item.value ? "page" : undefined}>
        {item.label} <span className="tabular-nums">{groups[item.value].length}</span>
      </Link>)}
    </nav>
    <section className="card" aria-label="待办列表">
      {visible.map(({task,project,projectStatus})=><TaskRow key={task.id} task={task} today={today} projectTitle={projectStatus==="active" ? project : project+"（"+statuses[projectStatus]+"）"}/>)}
      {!visible.length && <p className="empty">{selected.empty}</p>}
    </section>
  </>;
}
