import Link from "next/link";
import { notFound } from "next/navigation";
import { eq, and, desc } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { dateLabel, json, projectTypes, statuses, workspaceTimeZone } from "@/lib/utils";
import { Heading, PanelHeading } from "@/components/workbench";
import { ProjectForm } from "@/components/project-form";
import { ArtifactPanel, TaskPanel, Timeline } from "@/components/project-details";
import { ExperimentPanel } from "@/components/experiments";
import { RepoBind, RepoSync } from "@/components/repo-panel";
import {ExperienceImport} from "@/components/experience-import";
import {aiEnabled} from "@/lib/ai";
import {evidenceSchema} from "@/lib/experience";
import { ResumeDraft } from "@/components/drafts";
import { LiteraturePanel } from "@/components/literature";
import { projectViews } from "@/lib/project-views";
import { MilestonePanel } from "@/components/milestones";

export default async function ProjectPage({params,searchParams}: {params:Promise<{id:string}>;searchParams:Promise<{tab?:string;sort?:string;direction?:string;edit?:string}>}) {
  const {id} = await params;
  const query = await searchParams;
  const project = db.select().from(s.projects).where(eq(s.projects.id,id)).get();
  if (!project) notFound();
  const tasks = db.select().from(s.tasks).where(eq(s.tasks.projectId,id)).all();
  const repos = db.select().from(s.githubRepos).where(eq(s.githubRepos.projectId,id)).all();
  const commits = db.select().from(s.githubCommits).where(eq(s.githubCommits.projectId,id)).all();
  const skillIds = db.select().from(s.projectSkills).where(eq(s.projectSkills.projectId,id)).all().map(link => link.skillId);
  const skills = db.select().from(s.skills).all();
  const tabs = projectViews(project.type);
  const tab = tabs.find(view => view.id === query.tab)?.id ?? "timeline";
  const experiences=tab==="timeline" ? db.select().from(s.experiences).where(eq(s.experiences.projectId,id)).all().map(row=>{
    const refs=evidenceSchema.array().safeParse(json(row.evidenceJson,[]));
    return {...row,evidence:refs.success ? refs.data : [],previous:row.revision};
  }) : [];
  let provider="已配置的模型服务";
  try {provider=new URL(process.env.LLM_BASE_URL || "https://api.openai.com").host+" / "+(process.env.LLM_MODEL || "");}catch{}
  return <>
    <Heading title={project.title} description={project.goal || undefined} eyebrow={<><Link className="text-link" href="/projects">项目</Link><span> / </span>{projectTypes[project.type]}</>} action={<span className="badge blue">{statuses[project.status]}</span>}/>
    {project.learningGoal && <section className="card flow"><h2>学习目标</h2><p className="subtle whitespace-pre-wrap break-words">{project.learningGoal}</p></section>}
    <div className="inline">{[project.semester,project.role,project.deadline ? "截止 "+dateLabel(project.deadline) : null,...skills.filter(skill => skillIds.includes(skill.id)).map(skill => skill.name)].filter(Boolean).map((label,i) => <span className="badge" key={i}>{label}</span>)}</div>
    <nav className="project-toolbar tabs liquid-glass" aria-label="项目视图">{tabs.map(({id,label}) => <Link key={id} href={"?tab="+id} aria-current={tab === id ? "page" : undefined}>{label}</Link>)}</nav>
    {repos.length>0 && <section className="card flow"><PanelHeading title="GitHub 仓库" action={<RepoSync projectId={id} canSync={!!repos.length} automatic={repos.some(repo => !repo.lastSyncedAt || Date.now()-Date.parse(repo.lastSyncedAt)>1800000)}/>}/>
      {!process.env.GITHUB_TOKEN?.trim() && <p className="subtle">公开仓库可直接同步。私有仓库需要在设置中配置 GitHub Token。</p>}
      {repos.map(repo => <div className="record-row" key={repo.id}><div><a className="text-link" href={"https://github.com/"+repo.owner+"/"+repo.repo} target="_blank" rel="noreferrer">{repo.owner}/{repo.repo}</a><small>{Object.keys(json(repo.languagesJson,{})).join(" · ")}</small></div><small>{repo.lastSyncedAt ? "上次同步 "+new Intl.DateTimeFormat("zh-CN",{dateStyle:"short",timeStyle:"short",timeZone:workspaceTimeZone}).format(new Date(repo.lastSyncedAt)) : "尚未同步"}</small></div>)}
      <RepoBind projectId={id}/>
    </section>}
    {tab === "timeline" && <ExperienceImport key={id} projectId={id} existing={experiences} enabled={aiEnabled()} provider={provider}
      commits={commits.slice().sort((a,b)=>b.committedAt.localeCompare(a.committedAt)).slice(0,80).map(c=>({hash:c.hash,message:c.message,date:c.committedAt,url:c.url}))}/>}
    {tab === "timeline" && <Timeline experiences={experiences} projectId={id} logs={db.select().from(s.projectLogs).where(eq(s.projectLogs.projectId,id)).all()} commits={commits}/>}
    {(tab === "tasks" || tab === "writing") && <TaskPanel projectId={id} items={tasks} writing={tab === "writing"}/>}
    {tab === "artifacts" && <ArtifactPanel projectId={id} items={db.select().from(s.artifacts).where(eq(s.artifacts.projectId,id)).all()}/>}
    {tab === "milestones" && <MilestonePanel projectId={id} items={db.select().from(s.skillMilestones).where(eq(s.skillMilestones.projectId,id)).orderBy(desc(s.skillMilestones.createdAt)).all()} skills={skills} tasks={tasks} commits={commits} notes={db.select({id:s.knowledgeNotes.id,title:s.knowledgeNotes.title,projectId:s.knowledgeNotes.projectId}).from(s.knowledgeNotes).orderBy(desc(s.knowledgeNotes.updatedAt)).all()}/>}
    {tab === "experiments" && <ExperimentPanel projectId={id} items={db.select().from(s.experiments).where(eq(s.experiments.projectId,id)).all()} commits={commits} {...query}/>}
    {tab === "papers" && <LiteraturePanel projectId={id} papers={db.select().from(s.knowledgeNotes).where(and(eq(s.knowledgeNotes.type,"paper"),eq(s.knowledgeNotes.projectId,id))).all()} pdfs={db.select().from(s.artifacts).where(eq(s.artifacts.projectId,id)).all().filter(item=>item.filePath?.toLowerCase().endsWith(".pdf"))}/>}
    <details className="card"><summary>项目设置</summary>{!repos.length && <RepoBind projectId={id}/>}<ProjectForm item={project} selected={skillIds} options={skills}/></details>
    <details className="card"><summary>生成简历要点</summary><ResumeDraft projectId={id} enabled={!!(process.env.LLM_API_KEY && process.env.LLM_MODEL)}/></details>
  </>;
}
