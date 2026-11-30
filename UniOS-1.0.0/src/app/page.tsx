import Link from "next/link";
import { Activity, Archive, ArrowRight, BookOpen, CalendarDays, Clock3, Flag, Inbox, Paperclip, Plus } from "lucide-react";
import { db } from "@/db";
import { artifacts, inboxItems, knowledgeNotes, projects, projectSkills, skillMilestones, skills, tasks } from "@/db/schema";
import { getPulse } from "@/lib/pulse";
import { dateKey,dateLabel,levels,sortStamp,workspaceTimeZone } from "@/lib/utils";
import { Heading, PanelHeading, ProjectCard, TaskRow } from "@/components/workbench";
import { milestoneHref } from "@/lib/project-views";

const projectFilters = [
  {value:"",label:"全部"},
  {value:"general",label:"通用"},
  {value:"research",label:"科研"},
] as const;

export default async function Dashboard({searchParams}: {searchParams:Promise<{type?:string}>}) {
  const {type} = await searchParams;
  const projectType = projectFilters.find(filter=>filter.value===type)?.value ?? "";
  const allProjects = db.select().from(projects).all();
  const active = allProjects.filter(project => project.status === "active");
  const visibleProjects = active.filter(project=>!projectType || project.type===projectType);
  const activeIds = new Set(active.map(project=>project.id));
  const allTasks = db.select().from(tasks).all();
  const associations = db.select().from(projectSkills).all();
  const allSkills = db.select().from(skills).all();
  const milestones = db.select().from(skillMilestones).all();
  const labelsFor = (id:string) => allSkills.filter(skill => associations.some(link=>link.projectId===id && link.skillId===skill.id)).map(skill=>skill.name);
  const learningLinks = [...associations,...milestones];
  const learningSkills = allSkills.filter(skill=>learningLinks.some(link=>link.skillId===skill.id && activeIds.has(link.projectId)));
  const titles = new Map(allProjects.map(project=>[project.id,project.title]));
  const evidence = [
    ...db.select().from(knowledgeNotes).all().flatMap(note=>note.projectId ? [{id:note.id,projectId:note.projectId,title:note.title,kind:"笔记",at:note.updatedAt,href:"/knowledge/"+note.id}] : []),
    ...db.select().from(artifacts).all().map(item=>({id:item.id,projectId:item.projectId,title:item.title,kind:"成果",at:item.createdAt,href:"/projects/"+item.projectId+"?tab=artifacts"})),
    ...milestones.flatMap(item=>item.achievedAt ? [{id:item.id,projectId:item.projectId,title:item.title,kind:"里程碑",at:item.achievedAt,href:milestoneHref(item.projectId,item.id)}] : []),
  ].sort((a,b)=>sortStamp(b.at)-sortStamp(a.at)).slice(0,4);
  const inbox = db.select().from(inboxItems).all().filter(item => item.status === "unprocessed");
  const projectTasks = (id:string) => allTasks.filter(task => task.projectId === id);
  const pulses = active.map(project => getPulse(project, projectTasks(project.id)));
  const upcoming = allTasks.filter(task => task.status !== "done" && activeIds.has(task.projectId)).sort((a,b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
  const date = new Date();
  const today = dateKey(date);
  const dueCount = upcoming.filter(task => task.dueDate && task.dueDate <= today).length;
  const format = new Intl.DateTimeFormat("zh-CN", { dateStyle:"full", timeZone:workspaceTimeZone });
  const stats = [
    {label:"正常推进",key:"healthy",tone:"green",Icon:Activity},
    {label:"停滞预警",key:"stalled",tone:"orange",Icon:Clock3},
    {label:"待归档",key:"ready_to_archive",tone:"blue",Icon:Archive},
  ];
  return <>
    <Heading title="个人成长工作台" description="跟进学习项目，查看正在练习的技能和积累下来的笔记与成果。" eyebrow={<><CalendarDays size={14}/><time dateTime={today}>{format.format(date).replace(/日\s*(?=星期)/, "日 ")}</time></>} action={<Link className="button default" href="/projects?new=1"><Plus size={17}/>新建项目</Link>}/>
    <section className="flow"><PanelHeading title="项目脉搏" action={<Link className="text-link" href="/projects">项目列表 <ArrowRight size={15}/></Link>}/><div className="stats">{stats.map(({label,key,tone,Icon}) => <Link href={"/projects?pulse="+key} className="card stat" key={key}><span className={"stat-icon "+tone}><Icon size={19}/></span><strong>{pulses.filter(pulse => pulse === key).length}</strong><span>{label}</span></Link>)}</div></section>
    <div className="dashboard-grid">
      <div className="flow">
        <section className="flow" aria-labelledby="active-projects">
          <div className="inline between">
            <h2 id="active-projects">进行中项目</h2>
            <nav className="tabs dashboard-project-tabs" aria-label="进行中项目类型">
              {projectFilters.map(({value,label})=><Link key={value} href={value ? "/?type="+value : "/"} scroll={false} aria-current={projectType===value ? "page" : undefined}>{label}</Link>)}
            </nav>
          </div>
          {visibleProjects.length>0 ? <div className="project-grid">{visibleProjects.map(project=><ProjectCard key={project.id} project={project} items={projectTasks(project.id)} labels={labelsFor(project.id)}/>)}</div> : <div className="card empty">{projectType ? "此类型暂无进行中的项目。" : "暂无进行中的项目。"}</div>}
        </section>
        <section className="card flow"><PanelHeading title="碎片收件箱" action={<Link href="/inbox" className="text-link">处理碎片 <ArrowRight size={15}/></Link>}/><div>{inbox.slice(0,3).map(item => <div className="record-row" key={item.id}><span className="tile-icon purple"><Inbox size={17}/></span><div><strong>{item.content.split("\n")[0].slice(0,110)}</strong></div><span className="badge">待处理</span></div>)}{!inbox.length && <p className="empty">收件箱已清空。</p>}</div></section>
      </div>
      <div className="flow">
        <section className="flow" aria-labelledby="growth-skills"><PanelHeading id="growth-skills" title="项目中的技能" action={<Link className="text-link" href="/skills">技能证据库 <ArrowRight size={15}/></Link>}/>
          <div className="card">{learningSkills.slice(0,6).map(skill=><Link className="record-row" href={"/skills?"+new URLSearchParams({skill:skill.id,category:skill.category})} key={skill.id}><div><strong>{skill.name}</strong></div><span className="badge blue">{levels[skill.level]}</span></Link>)}{!learningSkills.length && <p className="empty">为项目关联一项想练习的技能。</p>}</div>
        </section>
        <section className="flow" aria-labelledby="upcoming-tasks">
          <PanelHeading id="upcoming-tasks" title="近期任务" action={<Link className="text-link" href="/tasks">查看全部 <ArrowRight size={15}/></Link>}/>
          <div className="card">
            <span className="badge blue">{dueCount} 项今日到期或逾期</span>
            {upcoming.slice(0,7).map(task => <TaskRow key={task.id} task={task} today={today} projectTitle={titles.get(task.projectId)}/>)}
            {!upcoming.length && <p className="empty">暂无未完成任务。</p>}
          </div>
        </section>
        <section className="flow"><PanelHeading title="近期学习记录" action={<Link className="text-link" href="/knowledge">知识库 <ArrowRight size={15}/></Link>}/><div className="card">{evidence.map(item=><Link className="record-row" href={item.href} key={item.kind+item.id}><span className="tile-icon purple">{item.kind==="笔记" ? <BookOpen size={16}/> : item.kind==="里程碑" ? <Flag size={16}/> : <Paperclip size={16}/>}</span><div><strong>{item.title}</strong><small>{titles.get(item.projectId)} · {dateLabel(item.at)}</small></div><span className="badge">{item.kind}</span></Link>)}{!evidence.length && <p className="empty">项目笔记、成果和已达成的技能里程碑会出现在这里。</p>}</div></section>
      </div>
    </div>
  </>;
}
