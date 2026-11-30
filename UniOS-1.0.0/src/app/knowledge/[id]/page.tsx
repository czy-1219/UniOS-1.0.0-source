import Link from "next/link";
import {and,eq} from "drizzle-orm";
import {notFound} from "next/navigation";
import {db,draftWorkspace} from "@/db";
import * as s from "@/db/schema";
import {deleteNote,saveNote} from "@/actions/mutations";
import {noteTypes,webUrl,json} from "@/lib/utils";
import {Field,Heading,Options} from "@/components/workbench";
import {SkillChecks} from "@/components/project-form";
import {NoteEditor} from "@/components/note-editor";

export default async function NotePage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{type?:string;skill?:string;project?:string;log?:string;commit?:string}>}) {
  const {id} = await params;
  const query = await searchParams;
  const draft = id === "new";
  const note = draft ? null : db.select().from(s.knowledgeNotes).where(eq(s.knowledgeNotes.id,id)).get();
  if (!draft && !note) notFound();
  const projects = db.select().from(s.projects).all();
  const sourceProject = projects.find(project => project.id === query.project);
  const projectId = note?.projectId ?? sourceProject?.id ?? null;
  const log = draft && sourceProject && typeof query.log === "string" ? db.select().from(s.projectLogs).where(and(eq(s.projectLogs.id,query.log),eq(s.projectLogs.projectId,sourceProject.id))).get() : undefined;
  const commit = draft && sourceProject && typeof query.commit === "string" ? db.select().from(s.githubCommits).where(and(eq(s.githubCommits.sha,query.commit),eq(s.githubCommits.projectId,sourceProject.id))).get() : undefined;
  const selected = note ? db.select().from(s.knowledgeNoteSkills).where(eq(s.knowledgeNoteSkills.noteId,note.id)).all().map(link=>link.skillId) : sourceProject ? db.select().from(s.projectSkills).where(eq(s.projectSkills.projectId,sourceProject.id)).all().map(link=>link.skillId) : [];
  if (draft && typeof query.skill==="string") selected.push(query.skill);
  const initialType = note?.type ?? Object.keys(noteTypes).find(key=>key===query.type) ?? "concept";
  const commitContent = commit ? [commit.message,"提交："+commit.hash,...json<string[]>(commit.filesChangedJson,[]).map(file=>"- "+file)].join("\n\n") : "";
  const draftKey = "unios:draft:"+draftWorkspace+":note:"+JSON.stringify(note?.id ?? ["new",initialType,sourceProject?.id,log?.id,commit?.sha,typeof query.skill==="string" ? query.skill : null]);
  return <>
    <Heading title={note?.title ?? "新建笔记"} eyebrow={<Link href="/knowledge" className="text-link">返回知识库</Link>} action={projectId ? <Link className="button secondary" href={"/projects/"+projectId+(note?.type==="paper" || query.type==="paper" ? "?tab=papers" : "")}>来源项目</Link> : undefined}/>
    <NoteEditor key={draftKey} draftKey={draftKey} isNew={draft} initial={note?.contentMd ?? log?.contentMd ?? commitContent} action={saveNote.bind(null,note?.id ?? null)}>
      <div className="fields"><Field label="标题" full><input name="title" required defaultValue={note?.title ?? log?.title ?? commit?.message.split("\n")[0] ?? ""}/></Field><Field label="类型"><select name="type" defaultValue={initialType}><Options values={noteTypes}/></select></Field>
      <Field label="关联项目"><select name="project" defaultValue={projectId ?? ""}><option value="">无</option>{projects.map(project => <option value={project.id} key={project.id}>{project.title}</option>)}</select></Field><Field label="来源链接（DOI、arXiv 或网页）" full><input type="url" name="url" defaultValue={webUrl(note?.sourceUrl ?? commit?.url ?? null)}/></Field></div>
      <div className="flow"><strong>技能</strong><SkillChecks options={db.select().from(s.skills).all()} selected={selected}/></div>
    </NoteEditor>
    {note && <details className="card"><summary>删除笔记</summary><form action={deleteNote.bind(null,note.id)}><button className="button secondary">确认删除</button></form></details>}
  </>;
}
