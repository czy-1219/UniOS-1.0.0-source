import Link from "next/link";
import { CalendarDays, CircleCheck, Clock3, Plus, TimerReset } from "lucide-react";
import { eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { projects, tasks, inboxItems, skillMilestones, experiments, projectLogs, artifacts, githubCommits } from "@/db/schema";
import { dateKey, dateLabel, shiftDate, sortStamp, workspaceTimeZone } from "@/lib/utils";
import { projectPulse, pulseLabels } from "@/lib/pulse";
import { Heading, PanelHeading, TaskRow } from "@/components/workbench";

function activity(today:string) {
  const monday = shiftDate(today,-((new Date(today).getUTCDay()+6)%7));
  const start = shiftDate(monday,-15*7);
  const days = Array.from({length:112},(_,i)=>shiftDate(start,i));
  const counts = new Map<string,number>();
  let completed = 0;
  // Read timestamps only. Include a one-day margin for workspace time zones.
  for (const [table,column] of [
    [tasks,tasks.completedAt],[skillMilestones,skillMilestones.achievedAt],
    [experiments,experiments.createdAt],[projectLogs,projectLogs.createdAt],
    [artifacts,artifacts.createdAt],[githubCommits,githubCommits.committedAt],
  ] as const) {
    const rows = db.all<{stamp:string}>(sql`select ${column} as stamp from ${table}
      where ${column} >= ${shiftDate(start,-1)} ${table===tasks ? sql`and ${tasks.status}='done'` : sql.empty()}`);
    for (const {stamp} of rows) {
      const time = sortStamp(stamp);
      if (!Number.isFinite(time)) continue;
      const day = dateKey(new Date(time));
      if (day<start || day>today) continue;
      if (table===tasks && day>=monday) completed++;
      counts.set(day,(counts.get(day)??0)+1);
    }
  }
  return {days,counts,completed};
}

export default async function Dashboard() {
  const today = dateKey();
  const {days,counts,completed} = activity(today);
  const all = db.select().from(projects).all();
  const titles = new Map(all.map(p=>[p.id,p.title]));
  const open = db.select().from(tasks).where(ne(tasks.status,"done")).orderBy(
    sql`case when ${tasks.dueDate} = ${today} then 0 when ${tasks.dueDate} is null then 2 else 1 end`,
    tasks.dueDate, sql`case ${tasks.priority} when 'high' then 0 when 'medium' then 1 else 2 end`,tasks.createdAt
  ).all();
  const totals = new Map(db.select({id:tasks.projectId,total:sql<number>`count(*)`,done:sql<number>`sum(${tasks.status}='done')`})
    .from(tasks).groupBy(tasks.projectId).all().map(row=>[row.id,row]));
  const active = all.filter(p=>p.status==="active").map(p=>{
    const {total,done} = totals.get(p.id) ?? {total:0,done:0};
    const pulse = projectPulse(p,total,done);
    return {p,total,done,pulse};
  }).sort((a,b)=>Number(b.pulse==="stalled")-Number(a.pulse==="stalled")
    || (a.p.deadline??"9999").localeCompare(b.p.deadline??"9999")
    || sortStamp(b.p.lastActivityAt??b.p.createdAt)-sortStamp(a.p.lastActivityAt??a.p.createdAt));
  const inbox = await db.$count(inboxItems,eq(inboxItems.status,"unprocessed"));
  const metrics = [
    ["今日到期",open.filter(t=>t.dueDate===today).length,"/tasks?filter=today",CalendarDays],
    ["已经逾期",open.filter(t=>t.dueDate && t.dueDate<today).length,"/tasks?filter=overdue",Clock3],
    ["停滞项目",active.filter(a=>a.pulse==="stalled").length,"/projects?pulse=stalled",TimerReset],
    ["本周完成",completed,"/review",CircleCheck],
  ] as const;
  return <div className="hub">
    <Heading title="我的工作台" eyebrow={<><CalendarDays size={15}/>{new Intl.DateTimeFormat("zh-CN",{dateStyle:"full",timeZone:workspaceTimeZone}).format(new Date())}</>}
      action={<Link className="button default" href="/projects?new=1"><Plus size={17}/>{all.length?"新建项目":"新建第一个项目"}</Link>}/>
    <nav className="metrics" aria-label="工作概览">{metrics.map(([label,value,href,Icon])=>
      <Link className="card" key={href} href={href}><Icon size={20}/><span>{label}</span><strong>{value}</strong></Link>)}</nav>
    <div className="hub-grid">
      <section className="card"><PanelHeading title="近期任务" action={<Link className="text-link" href="/tasks">全部待办 · {open.length}</Link>}/>
        {open.slice(0,5).map(task=><TaskRow key={task.id} task={task} today={today} projectTitle={titles.get(task.projectId)}/>)}
        {!open.length && <p className="empty">{all.length?"没有待办，可以整理本周收获。":"新建项目后，在项目里添加第一项任务。"}</p>}
        {inbox>0 && <Link className="text-link" href="/inbox">整理收件箱 · {inbox} 条</Link>}
      </section>
      <section className="card"><PanelHeading title="项目进度" action={<Link className="text-link" href="/projects">全部项目</Link>}/>
        {active.slice(0,4).map(({p,total,done,pulse})=><Link className="pulse-row" key={p.id} href={"/projects/"+p.id}>
          <div className="inline between"><strong>{p.title}</strong><span className={"badge "+(pulse==="stalled"?"orange":"blue")}>{pulseLabels[pulse]}</span></div>
          <div className={"progress "+pulse}><span style={{width:(total?done/total*100:0)+"%"}}/></div>
          <small>{total?done+" / "+total+" 项任务":"未添加任务"}{p.deadline && " · "+dateLabel(p.deadline)+" 截止"}</small>
        </Link>)}
        {!active.length && <p className="empty">暂无进行中的项目</p>}
      </section>
    </div>
    <section className="card growth">
      <div><PanelHeading title="成长轨迹" description={"近 16 周活跃 "+counts.size+" 天"}/>
        <p className="subtle">统计任务完成、技能达成、日志、实验、成果及代码提交。</p>
        <Link className="text-link" href="/portfolio">查看成果中心 →</Link>
      </div>
      <div><div className="heat">{days.map(day=>{
        const n=counts.get(day)??0;
        const label=day+" · "+n+" 条活动";
        return day>today ? <span key={day}/> : <Link key={day} title={label} aria-label={label} prefetch={false}
          data-level={Math.min(n,4)} href={"/calendar?month="+day.slice(0,7)+"&day="+day}/>;
      })}</div><small className="heat-key">{days[0]} 至 {today}　少 {[0,1,2,3,4].map(i=><i key={i} data-level={i}/>)} 多</small></div>
    </section>
  </div>;
}
