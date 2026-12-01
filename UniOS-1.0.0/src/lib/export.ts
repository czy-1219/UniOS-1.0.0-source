import {open} from "node:fs/promises";
import {Readable} from "node:stream";
import JSZip from "jszip";
import {db,sqlite} from "@/db";
import * as s from "@/db/schema";
import {artifactFile,artifactPathPattern} from "./artifacts";
import {BackupError,checkBackupLimit} from "./backup-limits";
import {json,milestoneStatuses} from "./utils";

export async function exportArchive() {
  const data = sqlite.transaction(()=>({
    projects:db.select().from(s.projects).all(), tasks:db.select().from(s.tasks).all(),
    logs:db.select().from(s.projectLogs).all(), experiments:db.select().from(s.experiments).all(),
    githubRepos:db.select().from(s.githubRepos).all(), githubCommits:db.select().from(s.githubCommits).all(),
    artifacts:db.select().from(s.artifacts).all(), skills:db.select().from(s.skills).all(),
    projectSkills:db.select().from(s.projectSkills).all(), notes:db.select().from(s.knowledgeNotes).all(),
    knowledgeNoteSkills:db.select().from(s.knowledgeNoteSkills).all(), inbox:db.select().from(s.inboxItems).all(),
    reviews:db.select().from(s.weeklyReviews).all(),
    experiences:db.select().from(s.experiences).all(),
    studyPlans:db.select().from(s.studyPlans).all(),
    noteEdits:db.select().from(s.noteEdits).all(),
    milestones:db.select().from(s.skillMilestones).all(),
  }))();
  const zip = new JSZip();
  const key = (id:string) => encodeURIComponent(id).replaceAll(".","%2E");
  let expanded = 0;
  let entries = 0;
  function reserve(bytes:number) {
    checkBackupLimit("entries",++entries);
    expanded += bytes;
    checkBackupLimit("expanded",expanded);
  }
  function addText(name:string,content:string) {
    reserve(Buffer.byteLength(content));
    zip.file(name,content,{createFolders:false});
  }
  const manifest = JSON.stringify({formatVersion:6,exportedAt:new Date().toISOString(),...data},null,2);
  checkBackupLimit("manifest",Buffer.byteLength(manifest));
  addText("data.json",manifest);
  for (const project of data.projects) {
    const base = "projects/"+key(project.id);
    const tasks = data.tasks.filter(task=>task.projectId===project.id);
    addText(base+"/README.md",["# "+project.title,project.goal ?? "", ...(project.learningGoal ? ["## 学习目标",project.learningGoal] : []), "## 任务",...tasks.map(task=>"- ["+(task.status==="done"?"x":" ")+"] "+task.title+(task.description ? "\n  "+task.description.replaceAll("\n","\n  ") : ""))].join("\n\n"));
    for (const row of data.experiences.filter(item=>item.projectId===project.id)) {
      const refs=json<{path:string;location:string;quote:string}[]>(row.evidenceJson,[]);
      addText(base+"/experiences/"+key(row.id)+".md",["# "+row.title,row.date,row.summary,row.role && "我的工作 · "+row.role,
        ...refs.map(ref=>ref.path+" · "+ref.location+"\n\n> "+ref.quote.replaceAll("\n","\n> "))].filter(Boolean).join("\n\n"));
    }
    for (const log of data.logs.filter(log=>log.projectId===project.id)) addText(base+"/logs/"+key(log.id)+".md","# "+log.title+"\n\n"+log.contentMd);
    for (const item of data.experiments.filter(item=>item.projectId===project.id)) addText(base+"/experiments/"+key(item.id)+".md",["# "+item.name,item.hypothesis,item.conclusion ?? "",...Object.entries(json<Record<string,string|number>>(item.metricsJson,{})).map(([label,value])=>"- "+label+" = "+value)].join("\n\n"));
    for (const milestone of data.milestones.filter(item=>item.projectId===project.id)) {
      const skill = data.skills.find(item=>item.id===milestone.skillId);
      const task = tasks.find(item=>item.id===milestone.taskId);
      const note = data.notes.find(item=>item.id===milestone.noteId);
      const commit = data.githubCommits.find(item=>item.sha===milestone.commitSha);
      addText(base+"/milestones/"+key(milestone.id)+".md",[
        "# "+milestone.title,milestoneStatuses[milestone.status],skill?.name,milestone.criteria,
        milestone.achievedAt ? "达成日期 "+milestone.achievedAt.slice(0,10) : null,
        task ? "证据任务："+task.title : null,
        note ? "[证据笔记："+note.title+"](../../../knowledge/"+key(note.id)+".md)" : null,
        commit ? "[证据提交："+commit.hash.slice(0,7)+"]("+commit.url+")" : null,
      ].filter(Boolean).join("\n\n"));
    }
  }
  for (const note of data.notes) addText("knowledge/"+key(note.id)+".md",["# "+note.title,note.sourceUrl ?? "",note.contentMd].filter(Boolean).join("\n\n"));
  for (const review of data.reviews) {
    const steps = Object.entries(json<Record<string,string>>(review.nextStepsJson,{}));
    const checklist = steps.map(([id,step])=>"- "+(data.projects.find(project=>project.id===id)?.title ?? id)+"："+step);
    addText("reviews/"+key(review.weekStart)+"-"+key(review.id)+".md",review.summaryMd+(checklist.length ? "\n\n## 停滞项目的下一步\n\n"+checklist.join("\n") : ""));
  }
  const seen = new Set<string>();
  const unavailable:string[] = [];
  for (const artifact of data.artifacts) {
    if (!artifact.filePath) continue;
    if (!artifactPathPattern.test(artifact.filePath) || !artifact.filePath.startsWith(artifact.projectId+"/") || seen.has(artifact.filePath)) {
      throw new BackupError("附件路径无效或重复："+artifact.title);
    }
    seen.add(artifact.filePath);
    try {
      const file = await open(await artifactFile(artifact.filePath),"r");
      try {
        const {size} = await file.stat();
        checkBackupLimit("attachment",size);
        reserve(size);
        const bytes = await file.readFile();
        if (bytes.length!==size) throw new BackupError("打包时附件大小发生变化，请重试："+artifact.title);
        zip.file("artifacts/"+artifact.filePath,bytes,{createFolders:false});
      } finally { await file.close(); }
    } catch(error) {
      if (error instanceof BackupError) throw error;
      unavailable.push(artifact.title);
    }
  }
  if (unavailable.length) {
    throw new BackupError("有 "+unavailable.length+" 个附件缺失或无法读取："+unavailable.slice(0,3).join("、")+(unavailable.length>3 ? " 等。" : "。"));
  }
  let compressed = 0;
  const chunks:Buffer[] = [];
  const stream = new Readable().wrap(zip.generateNodeStream({compression:"DEFLATE",streamFiles:true}));
  for await (const chunk of stream) {
    compressed += chunk.length;
    checkBackupLimit("compressed",compressed);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks,compressed);
}
