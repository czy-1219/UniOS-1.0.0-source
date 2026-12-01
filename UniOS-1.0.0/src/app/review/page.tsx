import Link from "next/link";
import { desc,isNotNull } from "drizzle-orm";
import { db,draftWorkspace } from "@/db";
import { projects,tasks,weeklyReviews } from "@/db/schema";
import { createReviewAction,recordReviewResult,saveReview } from "@/actions/mutations";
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
  const actions = db.select().from(tasks).where(isNotNull(tasks.reviewWeek)).all();
  const relevant = actions.filter(task=>(task.reviewWeek ?? "") <= period.start && (!task.reviewResultWeek || task.reviewResultWeek>=period.start || task.reviewWeek===period.start));
  const options = db.select({id:projects.id,title:projects.title}).from(projects).all();
  const conclusions = [...new Set(existing?.summaryMd.split(/\r?\n/).map(line=>line.trim()).filter(line=>line && !line.startsWith("#")))];
  const draftKey = "unios:draft:"+draftWorkspace+":review:"+period.start;
  return <>
    <Heading title="周复盘" description={period.start+" 至 "+period.end+" · 周一至周日"}/>
    <nav className="tabs" aria-label="复盘周次"><Link href={"?week="+shiftDate(period.start,-7)}>上一周</Link><Link href="/review">本周</Link>{next<=reviewPeriod().start && <Link href={"?week="+next}>下一周</Link>}</nav>
    <div className="stats review-stats">{[["笔记与文献",data.notes.length],["提交",data.commits.length],["完成任务",data.tasks.length],["实验记录",data.experiments.length]].map(([title,count])=><div key={title} className="card flow"><h3>{title}</h3><strong className="text-3xl">{count}</strong></div>)}</div>
    {data.milestones.length>0 && <section className="card flow"><PanelHeading title="本周达成的技能里程碑"/>
      {data.milestones.map(item=><div className="record-row" key={item.href}><div><Link className="text-link" href={item.href}>{item.title}</Link><small>{item.project}</small></div><span className="badge green">已达成</span></div>)}
    </section>}
    <section className="card flow"><PanelHeading title="编辑周报" description={existing ? "本周已归档，再次保存会更新同一份周报。" : undefined}/>
      <ReviewDraft notes={data.notes} key={draftKey} draftKey={draftKey} week={period.start} initial={existing?.summaryMd ?? localDraft(data)} action={saveReview.bind(null,period.start,period.end,data.stalled.map(project=>project.id))} enabled={aiEnabled()} projects={data.stalled.map(project=>({...project,step:steps[project.id] ?? ""}))}/>
    </section>
    {conclusions.length>0 && options.length>0 && <section className="card flow"><PanelHeading title="已保存的周报结论"/>
      {conclusions.map(line=><div key={line} className="flow">
        <Markdown content={line}/>
        <details><summary className="text-link">设为下周行动</summary>
          <form className="flow" action={createReviewAction.bind(null,period.start)}>
            <input type="hidden" name="conclusion" value={line}/>
            <label>所属项目<select name="project">{options.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
            <label>下一步行动<input name="title" placeholder="留空则沿用结论原文"/></label>
            <button className="button default">创建任务</button>
          </form>
        </details>
      </div>)}
    </section>}
    {relevant.length>0 && <section className="card flow"><PanelHeading title="复盘行动"/>
      {relevant.map(task=><article className="card flow" key={task.id}><div><Link className="text-link" href={"/projects/"+task.projectId+"?tab=tasks#task-"+task.id}>{task.title}</Link> · {task.status==="done"?"已完成":task.status==="in_progress"?"进行中":"待办"}</div>
        <p><Link href={"?week="+task.reviewWeek}>{task.reviewWeek} 周复盘</Link> · {task.reviewConclusion}</p>
        {task.reviewResult && <p>行动结果（{task.reviewResultWeek}） · {task.reviewResult}</p>}
        {(task.reviewWeek ?? "") < period.start && (!task.reviewResultWeek || task.reviewResultWeek===period.start) && <form className="flow" action={recordReviewResult.bind(null,task.id,period.start)}><label>实际结果<textarea name="result" defaultValue={task.reviewResult ?? ""} required/></label><button className="button default">保存结果</button></form>}
      </article>)}
    </section>}
    <section className="flow"><PanelHeading title="复盘归档"/>{archived.map(item=><details className="card" key={item.id}><summary>{item.weekStart} 至 {item.weekEnd}</summary><div className="flow"><Markdown content={item.summaryMd}/>{reviewPeriod(item.weekStart).start===item.weekStart && shiftDate(item.weekStart,6)===item.weekEnd && <Link className="text-link" href={"?week="+item.weekStart}>编辑这一周</Link>}</div></details>)}{!archived.length && <p className="card empty">暂无已归档的周报。</p>}</section>
  </>;
}
