import Link from "next/link";
import {addMonths,studyPeriod,type StudyPlan,type CalendarView} from "@/lib/study-calendar";
import {saveStudyPlan} from "@/actions/study-plan";
import {PanelHeading} from "./workbench";

type Entry={day:string;title:string;kind:string};
type Props={plan:StudyPlan;view:Exclude<CalendarView,"month">;month:string;today:string;events:Entry[]};

export function StudyOverview({plan,view,month,today,events}:Props) {
  const period=studyPeriod(plan,month);
  const career=view==="career";
  const year=view==="year";
  const start=career ? plan.start : year ? period.yearStart : period.termStart;
  const months=career ? plan.years*12 : year ? 12 : 6;
  const step=career ? 12 : year ? 6 : 1;
  const title=career ? "大学生涯" : "第 "+(period.yearIndex+1)+" 学年"+(year ? "" : period.termIndex%2===0 ? " · 上学期" : " · 下学期");
  const nextView=career ? "year" : year ? "term" : "month";
  const end=addMonths(start,months);
  const entries=events.filter(event=>event.day>=start+"-01" && event.day<end+"-01").sort((a,b)=>a.day.localeCompare(b.day));
  const highlights=entries.filter(event=>event.kind==="项目经历");
  const link=(target:string,date:string)=>"/calendar?view="+target+"&month="+date;
  return <section className="card flow">
    <PanelHeading title={title} description={start+" 至 "+addMonths(start,months-1)} action={!career && <nav className="tabs" aria-label="切换时段">
      {start>plan.start && <Link href={link(view,addMonths(start,-months))}>{year ? "上一学年" : "上一学期"}</Link>}
      {end<addMonths(plan.start,plan.years*12) && <Link href={link(view,end)}>{year ? "下一学年" : "下一学期"}</Link>}
    </nav>}/>
    {career && <details><summary>设置入学时间和学制</summary><form className="inline" action={saveStudyPlan}>
      <label className="field">入学年月<input type="month" name="start" defaultValue={plan.start} min="1901-01" max="9990-12" required/></label>
      <label className="field">学制（年）<input type="number" name="years" defaultValue={plan.years} min={1} max={8} required/></label>
      <button className="button secondary">保存设置</button>
    </form></details>}
    <div className="study-periods">{Array.from({length:months/step},(_,i)=>{
      const first=addMonths(start,i*step);
      const after=addMonths(first,step);
      const group=entries.filter(event=>event.day>=first+"-01" && event.day<after+"-01");
      const current=today>=first+"-01" && today<after+"-01";
      const label=career ? "第 "+(i+1)+" 学年" : year ? (i===0 ? "上学期" : "下学期") : Number(first.slice(0,4))+" 年 "+Number(first.slice(5))+" 月";
      return <Link key={first} className="card flow study-period" href={link(nextView,first)} aria-current={current ? "date" : undefined}>
        <strong>{label}</strong>{step>1 && <small>{first} 至 {addMonths(after,-1)}</small>}
        <span className="subtle">{group.length} 项日程与记录</span>
      </Link>;
    })}</div>
    {view!=="term" && highlights.length>0 && <section className="flow"><h3>重要项目经历</h3>
      {highlights.map((event,i)=><Link key={i} className="record-row" href={"/calendar?month="+event.day.slice(0,7)+"&day="+event.day}><time>{event.day}</time><strong>{event.title}</strong></Link>)}
    </section>}
    {view==="term" && <div className="flow"><h3>本学期日程与记录</h3>
      {entries.map((event,i)=><Link className="record-row" key={i} href={"/calendar?month="+event.day.slice(0,7)+"&day="+event.day}><time>{event.day}</time><div><strong>{event.title}</strong><small>{event.kind}</small></div></Link>)}
      {!entries.length && <p className="subtle">本学期暂无记录。设置项目或任务的截止日期后，会显示在对应月份。</p>}
    </div>}
  </section>;
}
