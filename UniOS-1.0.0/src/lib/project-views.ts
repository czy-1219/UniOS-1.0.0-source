import { BookOpen, ClipboardList, FilePenLine, Flag, FlaskConical, FolderOpen, History } from "lucide-react";

const commonViews = [
  {id:"timeline",label:"进展时间线",Icon:History},
  {id:"tasks",label:"任务清单",Icon:ClipboardList},
  {id:"artifacts",label:"成果归档",Icon:FolderOpen},
  {id:"milestones",label:"技能里程碑",Icon:Flag},
] as const;

const researchViews = [
  {id:"experiments",label:"实验对比",Icon:FlaskConical},
  {id:"papers",label:"文献卡片",Icon:BookOpen},
  {id:"writing",label:"写作追踪",Icon:FilePenLine},
] as const;

export function projectViews(type: "general" | "research") {
  return type === "research" ? [...commonViews,...researchViews] : commonViews;
}

export function projectHref(id:string,view?:string) {
  return "/projects/"+encodeURIComponent(id)+(view ? "?tab="+view : "");
}

export function milestoneHref(projectId:string,id:string) {
  return projectHref(projectId,"milestones")+"#milestone-"+encodeURIComponent(id);
}
