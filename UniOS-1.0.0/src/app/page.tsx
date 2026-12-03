import Link from "next/link";
import { CalendarDays, Inbox, Plus } from "lucide-react";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { inboxItems, projects, tasks } from "@/db/schema";
import { dateKey, dateLabel, sortStamp, workspaceTimeZone } from "@/lib/utils";
import { Heading, PanelHeading, TaskRow } from "@/components/workbench";

export default async function Dashboard() {
  const allProjects = db.select().from(projects).all();
  const active = allProjects.filter(project => project.status === "active").sort((a,b) =>
    sortStamp(b.lastActivityAt ?? b.updatedAt) - sortStamp(a.lastActivityAt ?? a.updatedAt));
  const titles = new Map(active.map(project => [project.id,project.title]));
  const items = db.select().from(tasks).all().filter(task => titles.has(task.projectId));
  const priority = {high:0, medium:1, low:2};
  const upcoming = items.filter(task => task.status !== "done").sort((a,b) =>
    (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || priority[a.priority]-priority[b.priority]);
  const inbox = await db.$count(inboxItems,eq(inboxItems.status,"unprocessed"));
  const date = new Date();
  const today = dateKey(date);
  const format = new Intl.DateTimeFormat("zh-CN",{dateStyle:"full",timeZone:workspaceTimeZone});
  return <div className="desk-home">
    <Heading title="我的工作台" eyebrow={<><CalendarDays size={14}/><time dateTime={today}>{format.format(date)}</time></>}
      action={<Link className="button default" href="/projects?new=1"><Plus size={17}/>{allProjects.length ? "新建项目" : "新建第一个项目"}</Link>}/>
    {active.length>0 && <section className="desk-agenda flow">
      <PanelHeading title="近期任务" action={<Link className="text-link" href="/tasks">全部待办</Link>}/>
      <div className="card">{upcoming.slice(0,3).map(task=><TaskRow key={task.id} task={task} today={today} projectTitle={titles.get(task.projectId)}/>)}
        {!upcoming.length && <p className="empty">暂无待办。</p>}
      </div>
    </section>}
    {allProjects.length>0 && <section className="desk-projects flow">
      <PanelHeading title="进行中项目" action={<Link className="text-link" href="/projects">全部项目</Link>}/>
      <div className="card">{active.slice(0,5).map(project=>{
        const projectTasks = items.filter(task=>task.projectId===project.id);
        const progress = projectTasks.length ? projectTasks.filter(task=>task.status==="done").length+"/"+projectTasks.length+" 项任务已完成" : "";
        return <Link key={project.id} className="record-row" href={"/projects/"+project.id}>
          <div><strong>{project.title}</strong>{progress && <small>{progress}</small>}</div>
          {project.deadline && <small><time dateTime={project.deadline}>{dateLabel(project.deadline)} 截止</time></small>}
        </Link>;
      })}{!active.length && <p className="empty">暂无进行中的项目。</p>}</div>
    </section>}
    {inbox>0 && <Link className="inline text-link" href="/inbox"><Inbox size={16}/>{inbox} 条记录待整理</Link>}
  </div>;
}
