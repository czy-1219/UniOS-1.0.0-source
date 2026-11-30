import Link from "next/link";
import { Plus } from "lucide-react";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { projects, projectSkills, skillMilestones, skills, tasks } from "@/db/schema";
import { Heading } from "@/components/workbench";
import { ProjectForm } from "@/components/project-form";
import { getPulse } from "@/lib/pulse";
import { isLearningProject,statuses } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/form-dialog";
import { ProjectFolder } from "@/components/project-folder";

const filterGroups = [
  { key:"type", label:"项目类型", options:[["","全部"],["general","通用项目"],["research","科研课题"]] },
  { key:"pulse", label:"项目脉搏", options:[["","全部"],["healthy","正常推进"],["stalled","停滞预警"],["ready_to_archive","待归档"]] },
] as const;

function projectListHref(filters: {type?:string; status?:string; pulse?:string; learning?:string; new?:string}) {
  const query = new URLSearchParams();
  for (const [key,value] of Object.entries(filters)) if (typeof value === "string" && value) query.set(key,value);
  return "/projects"+(query.size ? "?"+query : "");
}

export default async function Projects({searchParams}:{searchParams:Promise<{type?:string;status?:string;pulse?:string;learning?:string;new?:string}>}) {
  const {new: create, ...filter} = await searchParams;
  const options = db.select().from(skills).all();
  const links = db.select().from(projectSkills).all();
  const allTasks = db.select().from(tasks).all();
  const learningIds = new Set([...links,...db.select({projectId:skillMilestones.projectId}).from(skillMilestones).all()].map(item=>item.projectId));
  const entries = db.select().from(projects).orderBy(desc(projects.createdAt)).all().filter(project => (!filter.type || project.type === filter.type) && (!filter.status || project.status === filter.status) && (!filter.pulse || getPulse(project,allTasks.filter(task => task.projectId === project.id)) === filter.pulse) && (filter.learning!=="1" || isLearningProject(project.learningGoal,learningIds.has(project.id))));
  return <>
    <Heading title={filter.learning==="1" ? "学习项目" : "项目"} description="展开项目文件夹，查看学习目标、时间线、任务和成果。" action={<Button asChild><Link href={projectListHref({...filter,new:"1"})} scroll={false}><Plus size={16}/>新建项目</Link></Button>}/>
    {create === "1" && <FormDialog title="新建项目" dismissHref={projectListHref(filter)}><ProjectForm options={options}/></FormDialog>}
    <div className="inline between">
      <div className="flow">
        <nav className="tabs" aria-label="项目范围"><Link href={projectListHref({...filter,learning:undefined})} aria-current={filter.learning!=="1" ? "page" : undefined}>全部项目</Link><Link href={projectListHref({...filter,learning:"1"})} aria-current={filter.learning==="1" ? "page" : undefined}>学习项目</Link></nav>
        {filterGroups.map(({key,label,options}) => <div className="inline" key={key}><span className="subtle">{label}</span><nav className="tabs" aria-label={label}>
          {options.map(([value,name]) => <Link href={projectListHref({...filter,[key]:value})} key={value} aria-current={(filter[key] ?? "") === value ? "page" : undefined}>{name}</Link>)}
        </nav></div>)}
      </div>
      <form className="inline"><label>项目状态 <select name="status" defaultValue={filter.status ?? ""}><option value="">全部状态</option>{Object.entries(statuses).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>{filter.type && <input type="hidden" name="type" value={filter.type}/>}{filter.pulse && <input type="hidden" name="pulse" value={filter.pulse}/>}{filter.learning==="1" && <input type="hidden" name="learning" value="1"/>}<button className="button secondary">筛选</button></form>
    </div>
    <section className="flow" aria-label="项目文件夹">{entries.map(project => <ProjectFolder key={project.id} project={project} items={allTasks.filter(task => task.projectId === project.id)} labels={options.filter(skill => links.some(link => link.projectId === project.id && link.skillId === skill.id)).map(skill => skill.name)}/>)}</section>
    {!entries.length && <div className="card empty">暂无符合条件的项目。</div>}
  </>;
}
