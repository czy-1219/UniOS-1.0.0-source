import {readFile} from "node:fs/promises";
import JSZip from "jszip";
import {db,sqlite} from "@/db";
import * as s from "@/db/schema";
import {artifactFile} from "./artifacts";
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
    milestones:db.select().from(s.skillMilestones).all(),
  }))();
  const zip = new JSZip();
  const key = (id:string) => encodeURIComponent(id).replaceAll(".","%2E");
  const errors:string[] = [];
  zip.file("data.json",JSON.stringify({formatVersion:3,exportedAt:new Date().toISOString(),...data},null,2));
  for (const project of data.projects) {
    const base = "projects/"+key(project.id);
    const tasks = data.tasks.filter(task=>task.projectId===project.id);
    zip.file(base+"/README.md",["# "+project.title,project.goal ?? "", ...(project.learningGoal ? ["## 学习目标",project.learningGoal] : []), "## 任务",...tasks.map(task=>"- ["+(task.status==="done"?"x":" ")+"] "+task.title)].join("\n\n"));
    for (const log of data.logs.filter(log=>log.projectId===project.id)) zip.file(base+"/logs/"+key(log.id)+".md","# "+log.title+"\n\n"+log.contentMd);
    for (const item of data.experiments.filter(item=>item.projectId===project.id)) zip.file(base+"/experiments/"+key(item.id)+".md",["# "+item.name,item.hypothesis,item.conclusion ?? "",...Object.entries(json<Record<string,string|number>>(item.metricsJson,{})).map(([label,value])=>"- "+label+" = "+value)].join("\n\n"));
    for (const milestone of data.milestones.filter(item=>item.projectId===project.id)) {
      const skill = data.skills.find(item=>item.id===milestone.skillId);
      const task = tasks.find(item=>item.id===milestone.taskId);
      const note = data.notes.find(item=>item.id===milestone.noteId);
      const commit = data.githubCommits.find(item=>item.sha===milestone.commitSha);
      zip.file(base+"/milestones/"+key(milestone.id)+".md",[
        "# "+milestone.title,milestoneStatuses[milestone.status],skill?.name,milestone.criteria,
        milestone.achievedAt ? "达成日期 "+milestone.achievedAt.slice(0,10) : null,
        task ? "证据任务："+task.title : null,
        note ? "[证据笔记："+note.title+"](../../../knowledge/"+key(note.id)+".md)" : null,
        commit ? "[证据提交："+commit.hash.slice(0,7)+"]("+commit.url+")" : null,
      ].filter(Boolean).join("\n\n"));
    }
  }
  for (const note of data.notes) zip.file("knowledge/"+key(note.id)+".md",["# "+note.title,note.sourceUrl ?? "",note.contentMd].filter(Boolean).join("\n\n"));
  for (const review of data.reviews) {
    const steps = Object.entries(json<Record<string,string>>(review.nextStepsJson,{}));
    const checklist = steps.map(([id,step])=>"- "+(data.projects.find(project=>project.id===id)?.title ?? id)+"："+step);
    zip.file("reviews/"+review.weekStart+"-"+key(review.id)+".md",review.summaryMd+(checklist.length ? "\n\n## 停滞项目的下一步\n\n"+checklist.join("\n") : ""));
  }
  for (const artifact of data.artifacts) {
    if (!artifact.filePath) continue;
    try { zip.file("artifacts/"+artifact.filePath,await readFile(await artifactFile(artifact.filePath))); }
    catch { errors.push(artifact.filePath); }
  }
  if (errors.length) zip.file("missing-artifacts.txt",errors.join("\n"));
  return zip.generateAsync({type:"uint8array",compression:"DEFLATE"});
}
