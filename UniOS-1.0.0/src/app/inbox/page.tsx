import Link from "next/link";
import { desc,eq } from "drizzle-orm";
import { db } from "@/db";
import { inboxItems, projects,tasks } from "@/db/schema";
import { captureInbox } from "@/actions/mutations";
import { dateLabel } from "@/lib/utils";
import { Field, Heading } from "@/components/workbench";
import { InboxConvert } from "@/components/inbox-convert";

export default async function Inbox({searchParams}: {searchParams:Promise<{status?:string}>}) {
  const status = (await searchParams).status === "history" ? "history" : "pending";
  const records = db.select({item:inboxItems,taskProject:tasks.projectId}).from(inboxItems).leftJoin(tasks,eq(tasks.id,inboxItems.convertedTaskId)).orderBy(desc(inboxItems.createdAt)).all();
  const displayed = records.filter(({item}) => (item.status === "unprocessed") === (status === "pending"));
  const choices = db.select({id:projects.id,title:projects.title}).from(projects).all();
  return <><Heading title="碎片收件箱" description="整理速记，并将有用的内容转为任务、日志或笔记。"/>
    <details className="card"><summary>记录碎片</summary><form className="flow" action={captureInbox}><Field label="内容"><textarea name="content" rows={4} required maxLength={20000}/></Field><div><button className="button default">保存碎片</button></div></form></details>
    <nav className="tabs" aria-label="收件箱状态"><Link href="/inbox" aria-current={status==="pending" ? "page" : undefined}>待处理</Link><Link href="/inbox?status=history" aria-current={status==="history" ? "page" : undefined}>历史</Link></nav>
    {displayed.map(({item,taskProject}) => <section id={"inbox-"+item.id} className="card flow" key={item.id}><div className="inline between"><small className="subtle">{dateLabel(item.createdAt)} · {item.sourceType==="link" ? "链接" : "速记"}</small><span className="badge">{({unprocessed:"待处理",processed:"已处理",archived:"已归档"})[item.status]}</span></div><p className="whitespace-pre-wrap break-all">{item.content}</p>
      {taskProject && item.convertedTaskId && <Link className="text-link" href={"/projects/"+encodeURIComponent(taskProject)+"?tab=tasks#task-"+encodeURIComponent(item.convertedTaskId)}>查看任务</Link>}
      {item.status==="unprocessed" && <InboxConvert id={item.id} suggested={item.suggestedProjectId} projects={choices}/>}</section>)}
    {!displayed.length && <div className="card empty">暂无碎片。</div>}
  </>;
}
