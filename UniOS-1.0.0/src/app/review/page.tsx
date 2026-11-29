import Link from "next/link";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { weeklyReviews } from "@/db/schema";
import { saveReview } from "@/actions/mutations";
import { Heading,PanelHeading } from "@/components/workbench";
import { Markdown } from "@/components/markdown";
import { ReviewDraft } from "@/components/drafts";
import { collectReview,localDraft,reviewPeriod } from "@/lib/review";
import { aiEnabled } from "@/lib/ai";
import { json,shiftDate } from "@/lib/utils";

export default async function Review({searchParams}: {searchParams:Promise<{week?:string}>}) {
  const {week} = await searchParams;
  const data = collectReview(reviewPeriod(week));
  const archived = db.select().from(weeklyReviews).orderBy(desc(weeklyReviews.weekStart)).all();
  const {period,existing} = data;
  const next = shiftDate(period.start,7);
  const steps = json<Record<string,string>>(existing?.nextStepsJson ?? null,{});
  return <>
    <Heading title="周复盘" description={period.start+" 至 "+period.end+" · 周一至周日"}/>
    <nav className="tabs" aria-label="复盘周次"><Link href={"?week="+shiftDate(period.start,-7)}>上一周</Link><Link href="/review">本周</Link>{next<=reviewPeriod().start && <Link href={"?week="+next}>下一周</Link>}</nav>
    <div className="stats">{[["提交",data.commits.length],["完成任务",data.tasks.length],["实验记录",data.experiments.length]].map(([title,count])=><div key={title} className="card flow"><h3>{title}</h3><strong className="text-3xl">{count}</strong></div>)}</div>
    {data.milestones.length>0 && <section className="card flow"><PanelHeading title="本周达成的技能里程碑"/>
      {data.milestones.map(item=><div className="record-row" key={item.href}><div><Link className="text-link" href={item.href}>{item.title}</Link><small>{item.project}</small></div><span className="badge green">已达成</span></div>)}
    </section>}
    <section className="card flow"><PanelHeading title="编辑周报" description={existing ? "本周已归档，再次保存会更新同一份周报。" : undefined}/>
      <ReviewDraft key={period.start+":"+existing?.summaryMd+":"+existing?.nextStepsJson} week={period.start} initial={existing?.summaryMd ?? localDraft(data)} action={saveReview.bind(null,period.start,period.end,data.stalled.map(project=>project.id))} enabled={aiEnabled()}>
        <fieldset className="flow"><legend>停滞项目的下一步</legend>
          {data.stalled.map(project=><div className="fields" key={project.id}><Link className="text-link" href={"/projects/"+project.id}>{project.title}</Link><label className="field">下一步<input name={"nextStep:"+project.id} maxLength={500} defaultValue={steps[project.id] ?? ""}/></label></div>)}
          {!data.stalled.length && <p className="subtle">暂无停滞项目记录。</p>}
        </fieldset>
      </ReviewDraft>
    </section>
    <section className="flow"><PanelHeading title="复盘归档"/>{archived.map(item=><details className="card" key={item.id}><summary>{item.weekStart} 至 {item.weekEnd}</summary><div className="flow"><Markdown content={item.summaryMd}/>{reviewPeriod(item.weekStart).start===item.weekStart && shiftDate(item.weekStart,6)===item.weekEnd && <Link className="text-link" href={"?week="+item.weekStart}>编辑这一周</Link>}</div></details>)}{!archived.length && <p className="card empty">暂无已归档的周报。</p>}</section>
  </>;
}
