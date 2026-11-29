import Link from "next/link";
import { ChevronRight,Folder,FolderOpen } from "lucide-react";
import type { projects,tasks } from "@/db/schema";
import { getPulse,pulseLabels } from "@/lib/pulse";
import { dateLabel,projectTypes,statuses } from "@/lib/utils";
import { projectHref,projectViews } from "@/lib/project-views";

const pulseTone = {healthy:"green",stalled:"orange",ready_to_archive:"blue",inactive:""};

export function ProjectFolder({project,items,labels}: {
  project:typeof projects.$inferSelect;items:(typeof tasks.$inferSelect)[];labels:string[];
}) {
  const pulse = getPulse(project,items);
  const completed = items.filter(task=>task.status==="done").length;
  return <details className="card project-folder">
    <summary>
      <ChevronRight className="folder-chevron" size={16}/>
      <span className={"tile-icon "+(project.type==="research" ? "purple" : "blue")}>
        <Folder className="folder-closed-icon" size={19}/><FolderOpen className="folder-open-icon" size={19}/>
      </span>
      <span className="folder-title"><strong>{project.title}</strong><small className="subtle">{projectTypes[project.type]}</small></span>
      <span className={"badge "+pulseTone[pulse]}><i className="dot"/>{pulse==="inactive" ? statuses[project.status] : pulseLabels[pulse]}</span>
    </summary>
    <div className="project-folder-content flow">
      {project.learningGoal && <p><strong>学习目标 · </strong>{project.learningGoal}</p>}
      {project.goal && <p className="subtle">{project.goal}</p>}
      <div className="inline">
        <span className="badge">任务完成 {completed}/{items.length}</span>
        {project.deadline && <span className="badge">截止 {dateLabel(project.deadline)}</span>}
        {labels.map(label=><span className="badge" key={label}>{label}</span>)}
      </div>
      <nav className="folder-views" aria-label={project.title+"的页面"}>
        {projectViews(project.type).map(({id,label,Icon}) => <Link className="button secondary" key={id} href={projectHref(project.id,id)}><Icon size={15}/>{label}</Link>)}
      </nav>
    </div>
  </details>;
}
