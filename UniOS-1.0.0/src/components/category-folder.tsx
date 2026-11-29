import { ChevronRight,Folder,FolderOpen } from "lucide-react";

export function CategoryFolder({title,count,unit,open,children}: {
  title:string;count:number;unit:string;open:boolean;children:React.ReactNode;
}) {
  return <details className="card project-folder category-folder" open={open}>
    <summary>
      <ChevronRight className="folder-chevron" size={16}/>
      <span className="tile-icon blue"><Folder className="folder-closed-icon" size={19}/><FolderOpen className="folder-open-icon" size={19}/></span>
      <span className="folder-title"><strong>{title}</strong></span>
      <span className="badge">{count} {unit}</span>
    </summary>
    <div className="project-folder-content flow">{children}</div>
  </details>;
}
