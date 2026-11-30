import { and,gte,lt } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { getPulse } from "./pulse";
import { milestoneHref } from "./project-views";
import { dateKey, experimentStatuses, json, shiftDate, sortStamp, startOfWorkspaceDay, validDate } from "./utils";

export function reviewPeriod(requested?: unknown, today = dateKey()) {
  const day = validDate(requested) && requested >= "1901-01-01" && requested <= today ? requested : today;
  const weekday = new Date(day).getUTCDay();
  const start = shiftDate(day,-((weekday+6)%7));
  const end = shiftDate(start,6);
  return {start,end,lower:startOfWorkspaceDay(start),upper:startOfWorkspaceDay(shiftDate(end,1))};
}
export function collectReview(period = reviewPeriod()) {
  const within = (date:string|null) => {
    if (!date) return false;
    const stamp = sortStamp(date);
    return stamp >= period.lower && stamp < period.upper;
  };
  const allProjects = db.select().from(s.projects).all();
  const allTasks = db.select().from(s.tasks).all();
  const title = (id:string) => allProjects.find(project=>project.id===id)?.title ?? id;
  const commits = db.select().from(s.githubCommits).all().filter(commit=>within(commit.committedAt)).sort((a,b)=>sortStamp(b.committedAt)-sortStamp(a.committedAt)).map(commit=>({project:title(commit.projectId),hash:commit.hash,message:commit.message,files:json<string[]>(commit.filesChangedJson,[]).slice(0,20)}));
  const tasks = allTasks.filter(task=>task.status==="done" && within(task.completedAt)).map(task=>({project:title(task.projectId),title:task.title}));
  const experiments = db.select().from(s.experiments).all().filter(item=>within(item.createdAt)).map(item=>({project:title(item.projectId),name:item.name,status:experimentStatuses[item.status],metrics:json(item.metricsJson,{}),conclusion:item.conclusion}));
  const logs = db.select().from(s.projectLogs).all().filter(log=>within(log.createdAt)).map(log=>({project:title(log.projectId),title:log.title,type:log.type,text:log.contentMd.slice(0,500)}));
  const milestones = db.select().from(s.skillMilestones).all().filter(item=>item.status==="achieved" && within(item.achievedAt)).map(item=>({project:title(item.projectId),title:item.title,criteria:item.criteria,href:milestoneHref(item.projectId,item.id)}));
  const previousEdits = db.select({id:s.noteEdits.noteId}).from(s.noteEdits).where(and(
    gte(s.noteEdits.editedAt,new Date(period.lower).toISOString()),
    lt(s.noteEdits.editedAt,new Date(period.upper).toISOString()),
  )).all();
  const editedNoteIds = new Set(previousEdits.map(row=>row.id));
  const notes = db.select().from(s.knowledgeNotes).all()
    .filter(note=>within(note.createdAt) || within(note.updatedAt) || editedNoteIds.has(note.id))
    .sort((a,b)=>sortStamp(b.updatedAt)-sortStamp(a.updatedAt))
    .map(note=>({title:note.title,project:note.projectId ? title(note.projectId) : "",href:"/knowledge/"+encodeURIComponent(note.id)}));
  const existing = db.select().from(s.weeklyReviews).all().find(row=>row.weekStart===period.start && row.weekEnd===period.end);
  const archivedIds = json<string[]>(existing?.stalledProjectsJson ?? null,[]);
  const current = reviewPeriod();
  const stalled = allProjects.filter(project=>archivedIds.includes(project.id) || (period.start===current.start && getPulse(project,allTasks.filter(task=>task.projectId===project.id))==="stalled")).map(project=>({id:project.id,title:project.title}));
  return {period,notes,commits,tasks,experiments,logs,milestones,stalled,existing};
}

export function localDraft(review: ReturnType<typeof collectReview>) {
  const list = (items:string[]) => items.length ? items.map(item=>"- "+item.replaceAll("\n"," ")).join("\n") : "- 暂无记录";
  return [
    "## 本周推进", list([...review.notes.map(note=>[note.project,note.title].filter(Boolean).join(" · ")),...review.tasks.map(task=>task.project+" · "+task.title),...review.logs.map(log=>log.project+" · "+log.title),...review.commits.map(commit=>commit.project+" · "+commit.message.split("\n")[0]+" ("+commit.hash.slice(0,7)+")")]),
    "## 实验结果", list(review.experiments.map(item=>[item.project,item.name,item.status,item.conclusion].filter(Boolean).join(" · "))),
    "## 达成的技能里程碑", list(review.milestones.map(item=>item.project+" · "+item.title)),
    "## 停滞项目", list(review.stalled.map(project=>project.title)),
    "## 下周计划", "- ",
  ].join("\n\n");
}
