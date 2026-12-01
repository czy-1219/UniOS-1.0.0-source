import Link from "next/link";
import {eq} from "drizzle-orm";
import {defaultPlan,validPlan} from "@/lib/study-calendar";
import {StudyOverview} from "@/components/study-overview";
import { db } from "@/db";
import { artifacts, experiments, githubCommits, projectLogs, projects, tasks, skillMilestones, experiences, studyPlans } from "@/db/schema";
import { dateKey, shiftDate, sortStamp, validDate } from "@/lib/utils";
import { Heading,PanelHeading } from "@/components/workbench";

const tones = { "项目截止":"purple","任务到期":"blue","项目日志":"green","实验记录":"green","成果归档":"green","代码提交":"green","完成任务":"blue","技能达成":"purple","项目经历":"purple" };
type CalendarEvent = {day:string;title:string;projectId:string;kind:keyof typeof tones;tab:string};
const weekdayLabels = ["周一","周二","周三","周四","周五","周六","周日"];
function monthLabel(day:string) {
  const [year,month] = day.split("-");
  return Number(year)+"年"+Number(month)+"月";
}
function activityDate(value:string) {
  const stamp = sortStamp(value);
  return Number.isFinite(stamp) ? dateKey(new Date(stamp)) : "";
}

export default async function Calendar({searchParams}:{searchParams:Promise<{month?:string;day?:string;view?:string}>}) {
  const query = await searchParams;
  const today = dateKey();
  const view = query.view==="career" || query.view==="year" || query.view==="term" ? query.view : "month";
  const saved=db.select().from(studyPlans).where(eq(studyPlans.id,1)).get();
  const plan=saved && validPlan(saved.start,saved.years) ? saved : defaultPlan(today);
  const requestedMonth = typeof query.month === "string" ? query.month+"-01" : null;
  const first = validDate(requestedMonth) && requestedMonth >= "1901-01-01" && requestedMonth <= "9998-12-01" ? requestedMonth : today.slice(0,7)+"-01";
  const month = first.slice(0,7);
  const previous = shiftDate(first,-1).slice(0,7);
  const following = shiftDate(first,32).slice(0,7);
  const selected = validDate(query.day) && query.day.startsWith(month+"-") ? query.day : today.startsWith(month+"-") ? today : first;
  const offset = (new Date(first).getUTCDay()+6)%7;
  const firstCell = shiftDate(first,-offset);
  const dayCount = Number(shiftDate(following+"-01",-1).slice(-2));
  const days = Array.from({length:Math.ceil((dayCount+offset)/7)*7},(_,i)=>shiftDate(firstCell,i));
  const allProjects = db.select().from(projects).all();
  const titles = new Map(allProjects.map(project=>[project.id,project.title]));
  const events:CalendarEvent[] = [];
  for (const project of allProjects) if (project.deadline && project.status!=="archived") events.push({day:project.deadline,title:project.title,projectId:project.id,kind:"项目截止",tab:"timeline"});
  for (const task of db.select().from(tasks).all()) {
    if (task.status==="done" && task.completedAt) events.push({day:activityDate(task.completedAt),title:task.title,projectId:task.projectId,kind:"完成任务",tab:"tasks"});
    else if (task.status!=="done" && task.dueDate) events.push({day:task.dueDate,title:task.title,projectId:task.projectId,kind:"任务到期",tab:"tasks"});
  }
  for (const item of db.select().from(skillMilestones).all()) if (item.achievedAt) events.push({day:activityDate(item.achievedAt),title:item.title,projectId:item.projectId,kind:"技能达成",tab:"milestones"});
  for (const log of db.select().from(projectLogs).all()) events.push({day:activityDate(log.createdAt),title:log.title,projectId:log.projectId,kind:"项目日志",tab:"timeline"});
  for (const item of db.select().from(experiments).all()) events.push({day:activityDate(item.createdAt),title:item.name,projectId:item.projectId,kind:"实验记录",tab:"experiments"});
  for (const item of db.select().from(artifacts).all()) events.push({day:activityDate(item.createdAt),title:item.title,projectId:item.projectId,kind:"成果归档",tab:"artifacts"});
  for (const item of db.select().from(githubCommits).all()) events.push({day:activityDate(item.committedAt),title:item.message.split("\n")[0],projectId:item.projectId,kind:"代码提交",tab:"timeline"});
  for(const item of db.select({id:experiences.id,projectId:experiences.projectId,day:experiences.date,title:experiences.title}).from(experiences).where(eq(experiences.career,true)).all()) events.push({...item,kind:"项目经历",tab:"timeline#experience-"+encodeURIComponent(item.id)});
  const byDay = new Map<string,CalendarEvent[]>();
  for (const event of events) {
    if (!event.day.startsWith(month+"-")) continue;
    const bucket = byDay.get(event.day) ?? [];
    bucket.push(event);
    byDay.set(event.day,bucket);
  }
  const agenda = byDay.get(selected) ?? [];
  return <>
    <Heading title="日历" description="按日期查看项目截止、待办到期和项目活动。"/>
    <nav className="tabs" aria-label="日历范围">{Object.entries({month:"月历",term:"学期",year:"学年",career:"大学生涯"}).map(([key,label])=><Link key={key} href={"/calendar?view="+key+"&month="+month} aria-current={key===view ? "page" : undefined}>{label}</Link>)}</nav>
    {view!=="month" ? <StudyOverview plan={plan} view={view} month={month} today={today} events={events}/> : <>
    <section className="card flow" aria-labelledby="calendar-month">
      <PanelHeading id="calendar-month" title={monthLabel(first)} action={<nav className="tabs" aria-label="日历月份">{first>"1901-01-01" && <Link href={"?month="+previous}>上个月</Link>}<Link href="/calendar">今天</Link>{first<"9998-12-01" && <Link href={"?month="+following}>下个月</Link>}</nav>}/>
      <div className="calendar-grid">{weekdayLabels.map(label=><span className="calendar-weekday subtle" key={label}>{label}</span>)}
        {days.map(day=>{
          const items = byDay.get(day) ?? [];
          const number = Number(day.slice(-2));
          return day.startsWith(month+"-") ?
            <Link className="calendar-cell" key={day} scroll={false} href={"?month="+month+"&day="+day} aria-current={day===selected ? "date" : undefined} aria-label={day+"，"+items.length+" 项"+(day===today ? "，今天" : "")}>
              <span className={day===today ? "calendar-today" : undefined}>{number}</span>
              <span className="calendar-events">{items.slice(0,2).map((item,index)=><span className={"calendar-event "+tones[item.kind]} key={index}>{item.title}</span>)}{items.length>2 && <small>另有 {items.length-2} 项</small>}</span>
              {!!items.length && <span className="calendar-count">{items.length}</span>}
            </Link> :
            <span className="calendar-cell calendar-outside" key={day}>{number}</span>;
        })}
      </div>
    </section>
    <section className="card flow"><PanelHeading title={selected}/>
      {agenda.map((item,index)=><div className="record-row" key={index}><span className={"badge "+tones[item.kind]}>{item.kind}</span><div><strong><Link href={"/projects/"+item.projectId+"?tab="+item.tab}>{item.title}</Link></strong><small>{titles.get(item.projectId)}</small></div></div>)}
      {!agenda.length && <p className="subtle">当天暂无日程或项目活动。</p>}
    </section></>}
  </>;
}
