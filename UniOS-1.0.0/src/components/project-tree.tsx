"use client";

import Link from "next/link";
import { usePathname,useSearchParams } from "next/navigation";
import { useEffect,useId,useState } from "react";
import { Folder,FolderOpen,FolderKanban,Plus } from "lucide-react";
import { projectHref,projectViews } from "@/lib/project-views";
import { NavDisclosure } from "./nav-disclosure";

export type ProjectTreeItem = {id:string;title:string;type:"general"|"research"};

export function ProjectTree({items}: {items:ProjectTreeItem[]}) {
  const pathname = usePathname();
  const query = useSearchParams();
  const viewingProjects = pathname === "/projects" || pathname.startsWith("/projects/");
  const activeProject = items.find(item => projectHref(item.id) === pathname);
  const activeId = activeProject?.id;
  const views = activeProject && projectViews(activeProject.type);
  const activeView = views?.find(view => view.id===query.get("tab"))?.id ?? "timeline";
  const [folders,setFolders] = useState<Set<string>>(() => new Set(activeId ? [activeId] : []));
  const treeId = useId();

  useEffect(() => {
    if (activeId) setFolders(previous => new Set(previous).add(activeId));
  },[activeId]);

  function toggleFolder(id:string) {
    setFolders(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return <NavDisclosure href="/projects" label="项目" icon={<FolderKanban size={18}/>} active={viewingProjects} current={pathname==="/projects"}>
      {items.map(item=>{
        const open = folders.has(item.id);
        const Icon = open ? FolderOpen : Folder;
        const folderId = treeId+"-"+item.id;
        return <li key={item.id}>
          <button type="button" className={"project-tree-folder "+(activeId===item.id ? "selected" : "")} aria-expanded={open} aria-controls={folderId} title={item.title} onClick={()=>toggleFolder(item.id)}>
            <Icon size={15} aria-hidden="true"/><span>{item.title}</span>
          </button>
          <ul className="project-tree-links" id={folderId} hidden={!open}>
            {projectViews(item.type).map(({id,label,Icon})=><li key={id}><Link className="project-tree-link" href={projectHref(item.id,id)} aria-current={activeId===item.id && activeView===id ? "page" : undefined}><Icon size={14}/>{label}</Link></li>)}
          </ul>
        </li>;
      })}
      <li><Link className="project-tree-link project-tree-add" href="/projects?new=1"><Plus size={15}/>新建项目</Link></li>
  </NavDisclosure>;
}
