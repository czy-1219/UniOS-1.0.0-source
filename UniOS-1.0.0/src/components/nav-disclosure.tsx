"use client";

import Link from "next/link";
import { useEffect,useId,useState } from "react";
import { ChevronRight } from "lucide-react";

export function NavDisclosure({href,label,icon,active,current,children}: {
  href:string;label:string;icon:React.ReactNode;active:boolean;current:boolean;children:React.ReactNode;
}) {
  const [open,setOpen] = useState(active);
  const id = useId();
  useEffect(() => { if (active) setOpen(true); },[active]);

  return <>
    <div className={"project-nav-root "+(active ? "selected" : "")}>
      <Link href={href} className="nav-item" aria-current={current ? "page" : undefined} onClick={()=>setOpen(true)}>{icon}<span>{label}</span></Link>
      <button type="button" className="tree-toggle" aria-label={(open ? "折叠" : "展开")+(label==="项目" ? "项目树" : label+"分类")} aria-expanded={open} aria-controls={id} onClick={()=>setOpen(value=>!value)}><ChevronRight size={15}/></button>
    </div>
    <ul className="project-nav-body" id={id} hidden={!open}>{children}</ul>
  </>;
}
