"use client";

import Link from "next/link";
import { usePathname,useSearchParams } from "next/navigation";
import { Folder } from "lucide-react";
import { NavDisclosure } from "./nav-disclosure";

export function CategoryTree({href,label,parameter,categories,icon}: {
  href:string;label:string;parameter:string;categories:Record<string,string>;icon:React.ReactNode;
}) {
  const path = usePathname();
  const query = useSearchParams();
  return <NavDisclosure href={href} label={label} icon={icon} current={path===href && !query.has(parameter)} active={path===href || path.startsWith(href+"/")}>
    {Object.entries(categories).map(([key,name]) => <li key={key}>
      <Link className="project-tree-link" href={href+"?"+new URLSearchParams({[parameter]:key})} aria-current={path===href && query.get(parameter)===key ? "page" : undefined}><Folder size={14}/>{name}</Link>
    </li>)}
  </NavDisclosure>;
}
