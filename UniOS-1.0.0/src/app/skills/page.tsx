import Link from "next/link";
import { db } from "@/db";
import * as s from "@/db/schema";
import { saveSkill } from "@/actions/mutations";
import { levels,milestoneStatuses,skillCategories,webUrl } from "@/lib/utils";
import { milestoneHref } from "@/lib/project-views";
import { Field, Heading, Options } from "@/components/workbench";
import { CategoryFolder } from "@/components/category-folder";

function SkillForm({skill,category}: {skill?:typeof s.skills.$inferSelect;category?:keyof typeof skillCategories}) {
  return <form className="flow" action={saveSkill.bind(null,skill?.id ?? null)}><div className="fields"><Field label="技能名称"><input name="name" required defaultValue={skill?.name}/></Field>
    <Field label="类别"><select name="category" defaultValue={skill?.category ?? category ?? "hard"}><Options values={skillCategories}/></select></Field>
    <Field label="阶段"><select name="level" defaultValue={skill?.level ?? "practicing"}><Options values={levels}/></select></Field><Field label="说明"><input name="description" defaultValue={skill?.description ?? ""}/></Field></div><div><button className="button default">保存技能</button></div></form>;
}
export default async function Skills({searchParams}: {searchParams:Promise<{category?:string;level?:string;skill?:string}>}) {
  const query = await searchParams;
  const activeCategory = Object.keys(skillCategories).find(key=>key===query.category) as keyof typeof skillCategories | undefined;
  const activeLevel = Object.keys(levels).find(key=>key===query.level);
  const skills = db.select().from(s.skills).all().sort((a,b)=>a.name.localeCompare(b.name,"zh-CN"));
  const projects = db.select().from(s.projects).all();
  const notes = db.select().from(s.knowledgeNotes).all();
  const artifacts = db.select().from(s.artifacts).all();
  const projectLinks = db.select().from(s.projectSkills).all();
  const noteLinks = db.select().from(s.knowledgeNoteSkills).all();
  const milestones = db.select().from(s.skillMilestones).all();
  const categories = (Object.entries(skillCategories) as [keyof typeof skillCategories,string][]).filter(([category])=>!activeCategory || category===activeCategory);
  const displayed = skills.filter(skill=>(!activeCategory || skill.category===activeCategory) && (!activeLevel || skill.level===activeLevel));
  return <><Heading title="技能证据库" description="按类别和学习阶段查看技能，展开技能可查看练习项目、成果与笔记。"/>
    <details className="card" key={activeCategory ?? "all-categories"}><summary>添加技能</summary><SkillForm category={activeCategory}/></details>
    <nav className="tabs" aria-label="技能阶段">
      {[["","全部阶段"],...Object.entries(levels)].map(([key,name])=>{
        const params = new URLSearchParams();
        if (activeCategory) params.set("category",activeCategory);
        if (key) params.set("level",key);
        return <Link key={key} href={params.size ? "/skills?"+params : "/skills"} aria-current={(activeLevel ?? "")===key ? "page" : undefined}>{name}</Link>;
      })}
      {activeCategory && <Link href={activeLevel ? "/skills?level="+activeLevel : "/skills"}>查看全部类别</Link>}
    </nav>
    {categories.map(([category,label]) => {
      const group = displayed.filter(skill=>skill.category===category);
      return <CategoryFolder key={category+":"+activeLevel} title={label} count={group.length} unit="项技能" open={!!activeCategory || group.length>0}>
      {Object.entries(levels).map(([level,stage]) => {
        const stageSkills = group.filter(skill=>skill.level===level);
        if (!stageSkills.length) return null;
        return <section className="flow skill-stage" key={level}><h3>{stage}</h3>{stageSkills.map(skill => {
      const linkedProjects = projects.filter(project => projectLinks.some(link => link.projectId===project.id && link.skillId===skill.id));
      const linkedNotes = notes.filter(note => noteLinks.some(link => link.noteId===note.id && link.skillId===skill.id));
      const linkedArtifacts = artifacts.filter(item => linkedProjects.some(project => project.id===item.projectId));
      const linkedMilestones = milestones.filter(item=>item.skillId===skill.id);
      return <details className="card" open={query.skill===skill.id} key={skill.id+":"+query.skill}><summary><span className="inline">{skill.name}<span className="badge">{linkedProjects.length} 个项目 · {linkedNotes.length} 篇笔记</span></span></summary>
        <div className="flow">{skill.description && <p className="subtle">{skill.description}</p>}<div><h3>关联项目</h3>{linkedProjects.map(project => <div className="record-row" key={project.id}><Link className="text-link" href={"/projects/"+project.id}>{project.title}</Link></div>)}{!linkedProjects.length && <p className="subtle">暂无项目。</p>}</div>
        <div><h3>成果附件</h3>{linkedArtifacts.map(item => <div key={item.id} className="record-row"><a className="text-link" target="_blank" rel="noreferrer" href={item.filePath ? "/api/artifacts/"+item.filePath.split("/").map(encodeURIComponent).join("/") : webUrl(item.url)}>{item.title}</a></div>)}{!linkedArtifacts.length && <p className="subtle">暂无成果。</p>}</div>
        <div><h3>知识笔记</h3>{linkedNotes.map(note => <div className="record-row" key={note.id}><Link className="text-link" href={"/knowledge/"+note.id}>{note.title}</Link></div>)}{!linkedNotes.length && <p className="subtle">暂无笔记。</p>}</div>
        {linkedMilestones.length>0 && <div><h3>技能里程碑</h3>{linkedMilestones.map(item=><div className="record-row" key={item.id}><div><Link className="text-link" href={milestoneHref(item.projectId,item.id)}>{item.title}</Link><small>{projects.find(project=>project.id===item.projectId)?.title}</small></div><span className={"badge "+(item.status==="achieved" ? "green" : "")}>{milestoneStatuses[item.status]}</span></div>)}</div>}
        <details><summary>编辑技能</summary><SkillForm skill={skill}/></details></div>
      </details>;
    })}</section>;
      })}
      {!group.length && <p className="subtle">此分类暂无符合条件的技能。</p>}
      </CategoryFolder>;
    })}
  </>;
}
