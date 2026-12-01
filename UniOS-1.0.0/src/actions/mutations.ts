"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parse } from "csv-parse/sync";
import { db, sqlite } from "@/db";
import * as s from "@/db/schema";
import { refreshActivity } from "@/lib/pulse";
import { createHash } from "node:crypto";
import { reviewPeriod } from "@/lib/review";
import { shiftDate,validDate,webUrl } from "@/lib/utils";

const id = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const value = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
function required(form:FormData,key:string) {
  const input = value(form,key);
  if (!input) throw new Error("请填写必填字段。");
  return input;
}
function choice<T extends string>(form:FormData,key:string, allowed:readonly T[]) {
  const input = value(form,key) as T;
  if (!allowed.includes(input)) throw new Error("选项无效。");
  return input;
}
function project(id:string) {
  const row = db.select().from(s.projects).where(eq(s.projects.id,id)).get();
  if (!row) throw new Error("项目不存在。");
  return row;
}
function url(form:FormData, key:string) {
  const input = value(form,key);
  if (!input) return null;
  const result = webUrl(input);
  if (!result) throw new Error("请输入 HTTP 或 HTTPS 链接。");
  return result;
}
function updateViews() { revalidatePath("/", "layout"); }

export async function saveProject(projectId:string | null, form:FormData) {
  const key = projectId ?? id();
  const newSkills = new Set(value(form,"newSkills").split(/[,，]/).map(name => name.trim()).filter(Boolean));
  const threshold = Number(value(form,"threshold") || 5);
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > 365) throw new Error("停滞阈值必须为 1–365 天。");
  const data = {
    title:required(form,"title"), type:choice(form,"type",["general","research"] as const),
    status:choice(form,"status",["active","paused","completed","archived"] as const),
    goal:value(form,"goal"), learningGoal:value(form,"learningGoal").slice(0,500) || null,
    role:value(form,"role"), semester:value(form,"semester"), deadline:value(form,"deadline") || null,
    stalledThresholdDays:threshold, updatedAt:now(),
  };
  sqlite.transaction(() => {
    if (projectId) db.update(s.projects).set(data).where(eq(s.projects.id,projectId)).run();
    else db.insert(s.projects).values({...data,id:key,createdAt:now()}).run();
    if (!projectId && value(form,"milestoneTitle")) {
      db.insert(s.skillMilestones).values({id:id(),projectId:key,title:value(form,"milestoneTitle").slice(0,160),criteria:value(form,"criteria").slice(0,1200)}).run();
    }
    db.delete(s.projectSkills).where(eq(s.projectSkills.projectId,key)).run();
    const selected = new Set(form.getAll("skill").map(String));
    for (const name of newSkills) {
      db.insert(s.skills).values({id:id(),name,createdAt:now()}).onConflictDoNothing({target:s.skills.name}).run();
      const skill = db.select({id:s.skills.id}).from(s.skills).where(eq(s.skills.name,name)).get();
      if (skill) selected.add(skill.id);
    }
    for (const skillId of selected) db.insert(s.projectSkills).values({projectId:key,skillId}).run();
  }).immediate();
  updateViews();
  if (!projectId) redirect("/projects/"+key+(data.type==="research" ? "?tab=papers" : "?tab=tasks"));
}
export async function saveTask(projectId:string, taskId:string | null, form:FormData) {
  project(projectId);
  const status = choice(form,"status",["todo","in_progress","done"] as const);
  sqlite.transaction(() => {
    const previous = taskId ? db.select().from(s.tasks).where(and(eq(s.tasks.id,taskId),eq(s.tasks.projectId,projectId))).get() : undefined;
    const data = {title:required(form,"title"), description:form.has("description") ? value(form,"description") || null : previous?.description, status, priority:choice(form,"priority",["low","medium","high"] as const), section:value(form,"section"), dueDate:value(form,"dueDate") || null, completedAt:status === "done" ? previous?.completedAt ?? now() : null};
    if (previous) db.update(s.tasks).set(data).where(eq(s.tasks.id,previous.id)).run();
    else if (!taskId) db.insert(s.tasks).values({...data,id:id(),projectId,createdAt:now()}).run();
    refreshActivity(projectId);
  })();
  updateViews();
}
export async function saveMilestone(projectId:string,milestoneId:string|null,form:FormData) {
  const title = required(form,"title").slice(0,160);
  const criteria = value(form,"criteria").slice(0,1200) || null;
  const status = choice(form,"status",["planned","practicing","achieved"] as const);
  const skillId = value(form,"skill") || null;
  const taskId = value(form,"task") || null;
  const noteId = value(form,"note") || null;
  const commitSha = value(form,"commit") || null;

  sqlite.transaction(() => {
    project(projectId);
    const previous = milestoneId ? db.select().from(s.skillMilestones).where(and(eq(s.skillMilestones.id,milestoneId),eq(s.skillMilestones.projectId,projectId))).get() : null;
    if (milestoneId && !previous) throw new Error("里程碑不存在。");
    if (skillId && !db.select().from(s.skills).where(eq(s.skills.id,skillId)).get()) throw new Error("技能不存在。");
    if (taskId && !db.select().from(s.tasks).where(and(eq(s.tasks.id,taskId),eq(s.tasks.projectId,projectId))).get()) throw new Error("请选择当前项目的任务。");
    if (noteId && !db.select().from(s.knowledgeNotes).where(eq(s.knowledgeNotes.id,noteId)).get()) throw new Error("笔记不存在。");
    if (commitSha && !db.select().from(s.githubCommits).where(and(eq(s.githubCommits.sha,commitSha),eq(s.githubCommits.projectId,projectId))).get()) throw new Error("请选择当前项目的提交。");
    const stamp = now();
    const achievedAt = status==="achieved" ? previous?.achievedAt ?? stamp : null;
    const data = {title,criteria,status,skillId,taskId,noteId,commitSha,achievedAt,updatedAt:stamp};
    if (previous) db.update(s.skillMilestones).set(data).where(eq(s.skillMilestones.id,previous.id)).run();
    else db.insert(s.skillMilestones).values({...data,id:id(),projectId,createdAt:stamp}).run();
    if (achievedAt !== (previous?.achievedAt ?? null)) refreshActivity(projectId);
  }).immediate();
  updateViews();
}
export async function deleteMilestone(projectId:string,milestoneId:string) {
  sqlite.transaction(() => {
    const removed = db.delete(s.skillMilestones).where(and(eq(s.skillMilestones.id,milestoneId),eq(s.skillMilestones.projectId,projectId))).returning({achievedAt:s.skillMilestones.achievedAt}).get();
    if (removed?.achievedAt) refreshActivity(projectId);
  }).immediate();
  updateViews();
}
export async function toggleTask(taskId:string) {
  sqlite.transaction(() => {
    const task = db.select().from(s.tasks).where(eq(s.tasks.id,taskId)).get();
    if (!task) return;
    const done = task.status !== "done";
    db.update(s.tasks).set({status:done ? "done" : "todo",completedAt:done ? now() : null}).where(eq(s.tasks.id,taskId)).run();
    refreshActivity(task.projectId);
  })();
  updateViews();
}
export async function deleteTask(taskId:string) {
  sqlite.transaction(() => {
    const task = db.delete(s.tasks).where(eq(s.tasks.id,taskId)).returning().get();
    if (task) refreshActivity(task.projectId);
  })();
  updateViews();
}
export async function saveLog(projectId:string, form:FormData) {
  project(projectId);
  const metrics = value(form,"metrics");
  sqlite.transaction(() => {
    db.insert(s.projectLogs).values({id:id(),projectId,title:required(form,"title"),type:choice(form,"type",["progress","decision","metric"] as const),contentMd:required(form,"content"),metricsJson:metrics ? JSON.stringify(parseMetrics(metrics)) : null,createdAt:now()}).run();
    refreshActivity(projectId);
  })();
  updateViews();
}
function parseMetrics(input:string) {
  const metrics:unknown = JSON.parse(input || "{}");
  if (!metrics || typeof metrics !== "object" || Array.isArray(metrics) || Object.values(metrics).some(item => typeof item !== "string" && (typeof item !== "number" || !Number.isFinite(item)))) throw new Error("指标需要是由名称与数值或字符串组成的 JSON 对象。");
  return metrics;
}
export async function saveExperiment(projectId:string, experimentId:string | null, form:FormData) {
  if (project(projectId).type !== "research") throw new Error("请选择科研课题。");
  const status = choice(form,"status",["improved","neutral","failed"] as const);
  const commitSha = value(form,"commit") || null;
  if (commitSha && !db.select().from(s.githubCommits).where(and(eq(s.githubCommits.projectId,projectId),eq(s.githubCommits.sha,commitSha))).get()) throw new Error("请选择当前项目的提交。");
  const data = {name:required(form,"name"),hypothesis:required(form,"hypothesis"),commitSha,isBaseline:form.get("baseline") === "on",status,metricsJson:JSON.stringify(parseMetrics(value(form,"metrics"))),conclusion:value(form,"conclusion")};
  sqlite.transaction(() => {
    if (experimentId) db.update(s.experiments).set(data).where(and(eq(s.experiments.id,experimentId),eq(s.experiments.projectId,projectId))).run();
    else db.insert(s.experiments).values({...data,id:id(),projectId,createdAt:now()}).run();
    refreshActivity(projectId);
  })();
  updateViews();
}
export async function importExperiments(projectId:string, form:FormData) {
  if (project(projectId).type !== "research") throw new Error("请选择科研课题。");
  let entries: string[][];
  try {
    entries = parse(required(form,"csv"), {bom:true,skip_empty_lines:true,trim:true,max_record_size:20000});
  } catch {
    return {error:"CSV 格式无效，请检查引号和每行的列数。"};
  }
  const [headers,...rows] = entries;
  if (!headers || !rows.length || rows.length > 500 || headers.some(header => !header) || new Set(headers).size !== headers.length || rows.some(row => !row[0]?.trim())) return {error:"CSV 需要唯一且非空的表头、实验名称与最多 500 条有效记录。"};
  const reserved = new Set(["hypothesis","status","conclusion","baseline"]);
  const data = rows.map(row => {
    const fields = Object.fromEntries(headers.slice(1).map((header,index) => [header,row[index+1]]));
    const status = (["baseline","improved","neutral","failed"] as const).find(option => option === fields.status) ?? "neutral";
    const metrics = Object.fromEntries(Object.entries(fields).filter(([key,val]) => !reserved.has(key) && val !== "").map(([key,val]) => [key,Number.isFinite(Number(val)) ? Number(val) : val]));
    return {id:id(),projectId,name:row[0],hypothesis:fields.hypothesis || "CSV 导入",status,isBaseline:status === "baseline" || /^(1|true|yes)$/i.test(fields.baseline ?? ""),conclusion:fields.conclusion,metricsJson:JSON.stringify(metrics),createdAt:now()};
  });
  sqlite.transaction(() => {
    for (const record of data) db.insert(s.experiments).values(record).run();
    refreshActivity(projectId);
  })();
  updateViews();
  return {count:data.length};
}

export async function savePaper(projectId:string, noteId:string | null, form:FormData) {
  if (project(projectId).type !== "research") throw new Error("请选择科研课题。");
  const pdfArtifactId = value(form,"pdf") || null;
  const pdf = pdfArtifactId ? db.select().from(s.artifacts).where(and(eq(s.artifacts.id,pdfArtifactId),eq(s.artifacts.projectId,projectId))).get() : null;
  if (pdfArtifactId && !pdf?.filePath?.toLowerCase().endsWith(".pdf")) throw new Error("请选择当前项目的 PDF。");
  const data = {title:required(form,"title"),sourceUrl:url(form,"url"),contentMd:value(form,"content"),pdfArtifactId,updatedAt:now()};
  sqlite.transaction(() => {
    if (noteId) {
      const old = db.select().from(s.knowledgeNotes).where(eq(s.knowledgeNotes.id,noteId)).get();
      if (old?.title===data.title && old.contentMd===data.contentMd && old.sourceUrl===data.sourceUrl && old.pdfArtifactId===pdfArtifactId) return;
      db.update(s.knowledgeNotes).set(data).where(and(eq(s.knowledgeNotes.id,noteId),eq(s.knowledgeNotes.projectId,projectId),eq(s.knowledgeNotes.type,"paper"))).run();
    } else {
      db.insert(s.knowledgeNotes).values({...data,id:id(),projectId,type:"paper",createdAt:now()}).run();
    }
    refreshActivity(projectId);
  }).immediate();
  updateViews();
}
export async function saveNote(noteId:string | null, form:FormData) {
  const key = noteId ?? id();
  const projectId = value(form,"project") || null;
  if (projectId) project(projectId);
  const data = {title:required(form,"title"),contentMd:value(form,"content"),type:choice(form,"type",["troubleshooting","playbook","concept","resource","paper"] as const),projectId,sourceUrl:url(form,"url"),updatedAt:now()};
  sqlite.transaction(() => {
    if (noteId) {
      const previous = db.select().from(s.knowledgeNotes).where(eq(s.knowledgeNotes.id,noteId)).get();
      const pdfArtifactId = data.type === "paper" && data.projectId === previous?.projectId ? previous.pdfArtifactId : null;
      const unchanged = previous && previous.title===data.title && previous.contentMd===data.contentMd && previous.projectId===projectId && previous.type===data.type && previous.sourceUrl===data.sourceUrl;
      db.update(s.knowledgeNotes).set({...data,pdfArtifactId,updatedAt:unchanged ? previous.updatedAt : data.updatedAt}).where(eq(s.knowledgeNotes.id,noteId)).run();
      if (previous?.projectId && previous.projectId!==projectId) refreshActivity(previous.projectId);
    }
    else db.insert(s.knowledgeNotes).values({...data,id:key,createdAt:now()}).run();
    if (projectId) refreshActivity(projectId);
    db.delete(s.knowledgeNoteSkills).where(eq(s.knowledgeNoteSkills.noteId,key)).run();
    for (const skillId of new Set(form.getAll("skill").map(String))) db.insert(s.knowledgeNoteSkills).values({noteId:key,skillId}).run();
  })();
  updateViews();
  return key;
}
export async function deleteNote(noteId:string) {
  sqlite.transaction(() => {
    const removed = db.delete(s.knowledgeNotes).where(eq(s.knowledgeNotes.id,noteId)).returning().get();
    if (removed?.projectId) refreshActivity(removed.projectId);
  }).immediate();
  updateViews();
  redirect("/knowledge");
}
export async function saveSkill(skillId:string | null, form:FormData) {
  const data = {name:required(form,"name"),category:choice(form,"category",["hard","soft"] as const),level:choice(form,"level",["learning","practicing","proficient"] as const),description:value(form,"description")};
  if (skillId) db.update(s.skills).set(data).where(eq(s.skills.id,skillId)).run();
  else db.insert(s.skills).values({...data,id:id(),createdAt:now()}).run();
  updateViews();
}
export async function saveInbox(text:string, suggestedProjectId?:string) {
  const content = text.trim();
  if (!content || content.length > 20000) throw new Error("请输入 1–20000 个字符。");
  const suggestion = suggestedProjectId && db.select({id:s.projects.id}).from(s.projects).where(eq(s.projects.id,suggestedProjectId)).get();
  db.insert(s.inboxItems).values({id:id(),content,sourceType:webUrl(content) && !/\s/.test(content) ? "link" : "text",suggestedProjectId:suggestion ? suggestion.id : null,createdAt:now()}).run();
  updateViews();
}
export async function captureInbox(form:FormData) { await saveInbox(required(form,"content")); }
export async function processInbox(itemId:string, form:FormData) {
  const kind = choice(form,"kind",["task","log","note","archive"] as const);
  const projectId = value(form,"project") || null;
  if (kind === "task" || kind === "log") {
    if (!projectId) throw new Error("转为项目任务或日志前，请选择项目。");
    project(projectId);
  }
  sqlite.transaction(() => {
    const item = db.select().from(s.inboxItems).where(and(eq(s.inboxItems.id,itemId),eq(s.inboxItems.status,"unprocessed"))).get();
    if (!item) return;
    const title = item.content.split("\n")[0].slice(0,120);
    const createdAt = now();
    const convertedTaskId = kind==="task" ? id() : null;
    if (convertedTaskId && projectId) {
      const description = item.content.slice(title.length).trim() || null;
      db.insert(s.tasks).values({id:convertedTaskId,projectId,title,description,createdAt}).run();
    }
    if (kind === "log" && projectId) {
      db.insert(s.projectLogs).values({id:id(),projectId,title,contentMd:item.content,createdAt}).run();
      refreshActivity(projectId);
    }
    if (kind === "note") db.insert(s.knowledgeNotes).values({id:id(),projectId,title,contentMd:item.content,sourceUrl:item.sourceType === "link" ? webUrl(item.content) : null,createdAt,updatedAt:createdAt}).run();
    if (kind==="note" && projectId) refreshActivity(projectId);
    db.update(s.inboxItems).set({convertedTaskId,status:kind === "archive" ? "archived" : "processed"}).where(eq(s.inboxItems.id,itemId)).run();
  }).immediate();
  updateViews();
  if (kind==="task") redirect("/inbox?status=history#inbox-"+encodeURIComponent(itemId));
}
export async function bindRepo(projectId:string, form:FormData) {
  project(projectId);
  const reference = required(form,"repo").replace(/^https:\/\/github\.com\//i,"").replace(/\.git\/?$/i,"").replace(/\/$/,"");
  if (!/^[a-z\d-]+\/[a-z\d_.-]+$/i.test(reference)) throw new Error("请输入 owner/repo 或 GitHub 仓库链接。");
  const [owner,repo] = reference.toLowerCase().split("/");
  sqlite.transaction(() => {
    if (!db.select().from(s.githubRepos).where(and(eq(s.githubRepos.projectId,projectId),eq(s.githubRepos.owner,owner),eq(s.githubRepos.repo,repo))).get()) {
      db.insert(s.githubRepos).values({id:id(),projectId,owner,repo,createdAt:now()}).run();
    }
  }).immediate();
  updateViews();
}
export async function saveArtifactLink(projectId:string, form:FormData) {
  project(projectId);
  const href = url(form,"url");
  if (!href) throw new Error("请输入成果链接。");
  sqlite.transaction(() => {
    db.insert(s.artifacts).values({id:id(),projectId,title:required(form,"title"),type:"link",url:href,summary:value(form,"summary"),createdAt:now()}).run();
    refreshActivity(projectId);
  }).immediate();
  updateViews();
}
export async function saveReview(weekStart:string, weekEnd:string, stalled:string[], form:FormData) {
  const summaryMd = required(form,"content");
  sqlite.transaction(() => {
    const existing = db.select().from(s.weeklyReviews).where(and(eq(s.weeklyReviews.weekStart,weekStart),eq(s.weeklyReviews.weekEnd,weekEnd))).get();
    const nextSteps = Object.fromEntries(stalled.map(projectId => [projectId,value(form,"nextStep:"+projectId).slice(0,500)]).filter(([,step]) => step));
    const data = {weekStart,weekEnd,summaryMd,stalledProjectsJson:JSON.stringify(stalled),nextStepsJson:JSON.stringify(nextSteps)};
    if (existing) db.update(s.weeklyReviews).set(data).where(eq(s.weeklyReviews.id,existing.id)).run();
    else db.insert(s.weeklyReviews).values({...data,id:id(),createdAt:now()}).run();
  }).immediate();
  updateViews();
}

export async function convertReviewStep(weekStart:string,projectId:string,form:FormData) {
  const title = value(form,"nextStep:"+projectId);
  const dueDate = value(form,"stepDue:"+projectId);
  if (!title || title.length>500) return {error:"请填写 1–500 字的下一步。"};
  if (dueDate && !validDate(dueDate)) return {error:"请选择有效的截止日期。"};
  if (!db.select({id:s.projects.id}).from(s.projects).where(eq(s.projects.id,projectId)).get()) {
    return {error:"所属项目已不存在。"};
  }
  // Repeated submissions of the same step reuse the task, including after backup restore.
  const key = "review-"+createHash("sha256").update(JSON.stringify([weekStart,projectId,title])).digest("hex");
  const result = db.insert(s.tasks).values({id:key,projectId,title,dueDate:dueDate || null,createdAt:now()})
    .onConflictDoNothing({target:s.tasks.id}).run();
  updateViews();
  return {href:"/projects/"+projectId+"?tab=tasks#task-"+key,created:result.changes>0};
}

export async function createReviewAction(week:string, form:FormData) {
  const review = db.select().from(s.weeklyReviews).where(and(eq(s.weeklyReviews.weekStart,week),eq(s.weeklyReviews.weekEnd,shiftDate(week,6)))).get();
  const conclusion = required(form,"conclusion");
  if (!review || !review.summaryMd.split(/\r?\n/).some(line=>line.trim()===conclusion)) throw new Error("周报已更新，请重新选择结论。");
  const projectId = project(required(form,"project")).id;
  const title = value(form,"title") || conclusion;
  const taskId = createHash("sha256").update(JSON.stringify([week,projectId,conclusion,title])).digest("hex");
  db.insert(s.tasks).values({id:taskId,projectId,title,dueDate:shiftDate(week,13),reviewWeek:week,reviewConclusion:conclusion,createdAt:now()}).onConflictDoNothing().run();
  updateViews();
}

export async function recordReviewResult(taskId:string, week:string, form:FormData) {
  const task = db.select().from(s.tasks).where(eq(s.tasks.id,taskId)).get();
  if (!task?.reviewWeek || reviewPeriod(week).start!==week || week<=task.reviewWeek || (task.reviewResultWeek && task.reviewResultWeek!==week)) throw new Error("请在对应的复盘周记录结果。");
  db.update(s.tasks).set({reviewResult:required(form,"result"),reviewResultWeek:week}).where(eq(s.tasks.id,taskId)).run();
  updateViews();
}
