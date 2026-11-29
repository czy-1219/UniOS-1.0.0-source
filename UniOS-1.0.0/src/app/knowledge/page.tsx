import Link from "next/link";
import { BookOpen, Plus, Search } from "lucide-react";
import { db, sqlite } from "@/db";
import { searchNotes } from "@/db/fts";
import { knowledgeNotes, knowledgeNoteSkills, skills } from "@/db/schema";
import { dateLabel, noteTypes, sortStamp } from "@/lib/utils";
import { Field, Heading, Options } from "@/components/workbench";
import { CategoryFolder } from "@/components/category-folder";

export default async function Knowledge({searchParams}:{searchParams:Promise<{q?:string;type?:string;skill?:string;group?:string}>}) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0,300) : "";
  const found = query ? searchNotes(sqlite,query) : null;
  const options = db.select().from(skills).all().sort((a,b)=>a.name.localeCompare(b.name,"zh-CN"));
  const links = db.select().from(knowledgeNoteSkills).all();
  const groupBySkill = params.group === "skill";
  const type = Object.keys(noteTypes).find(key=>key===params.type) ?? "";
  const skillId = options.find(item=>item.id===params.skill)?.id ?? "";
  const noteSkills = new Map<string,Set<string>>();
  for (const link of links) {
    const ids = noteSkills.get(link.noteId) ?? new Set<string>();
    ids.add(link.skillId);
    noteSkills.set(link.noteId,ids);
  }
  const notes = db.select().from(knowledgeNotes).all().filter(note => (!found || found.has(note.id)) && (!type || type === note.type) && (!skillId || noteSkills.get(note.id)?.has(skillId))).sort((a,b) => sortStamp(b.updatedAt)-sortStamp(a.updatedAt));
  const groups = groupBySkill ? [
    ...options.filter(item=>!skillId || item.id===skillId).map(item=>({key:item.id,title:item.name,notes:notes.filter(note=>noteSkills.get(note.id)?.has(item.id))})),
    ...(!skillId ? [{key:"untagged",title:"未关联技能",notes:notes.filter(note=>!noteSkills.has(note.id))}] : []),
  ] : Object.entries(noteTypes).filter(([key])=>!type || type===key).map(([key,title])=>({key,title,notes:notes.filter(note=>note.type===key)}));
  const viewQuery = new URLSearchParams();
  if (query) viewQuery.set("q",query);
  if (type) viewQuery.set("type",type);
  if (skillId) viewQuery.set("skill",skillId);
  const newQuery = new URLSearchParams(viewQuery);
  newQuery.delete("q");
  function groupHref(bySkill:boolean) {
    const next = new URLSearchParams(viewQuery);
    if (bySkill) next.set("group","skill");
    return next.size ? "/knowledge?"+next : "/knowledge";
  }
  return <>
    <Heading title="知识库" description="把项目中的问题、方法和文献整理成可以复用的学习笔记。" action={<Link className="button default" href={"/knowledge/new"+(newQuery.size ? "?"+newQuery : "")}><Plus size={16}/>新建笔记</Link>}/>
    <form className="card flow" action="/knowledge" key={viewQuery.toString()+":"+groupBySkill}>{groupBySkill && <input type="hidden" name="group" value="skill"/>}<div className="fields"><Field label="全文搜索" full><input name="q" type="search" defaultValue={query} placeholder="搜索标题与正文" maxLength={300}/></Field><Field label="笔记类型"><select name="type" defaultValue={type}><option value="">全部类型</option><Options values={noteTypes}/></select></Field><Field label="技能"><select name="skill" defaultValue={skillId}><option value="">全部技能</option>{options.map(skill => <option value={skill.id} key={skill.id}>{skill.name}</option>)}</select></Field></div><div className="inline"><button className="button default"><Search size={15}/>搜索</button><Link href={groupBySkill ? "/knowledge?group=skill" : "/knowledge"} className="button secondary">清除筛选</Link></div></form>
    <nav className="tabs" aria-label="知识库分类方式"><Link href={groupHref(false)} aria-current={!groupBySkill ? "page" : undefined}>按笔记类型</Link><Link href={groupHref(true)} aria-current={groupBySkill ? "page" : undefined}>按技能主题</Link></nav>
    {groups.map(group=><CategoryFolder key={(groupBySkill ? "skill:" : "type:")+group.key+":"+query} title={group.title} count={group.notes.length} unit="篇笔记" open={group.notes.length>0 || (groupBySkill ? !!skillId : !!type)}>
      <div>{group.notes.map(note => <Link className="record-row" href={"/knowledge/"+note.id} key={note.id}><span className="tile-icon purple"><BookOpen size={17}/></span><div><strong>{note.title}</strong><small>{dateLabel(note.updatedAt)} · {options.filter(skill => noteSkills.get(note.id)?.has(skill.id)).map(skill => skill.name).join(" · ") || "未关联技能"}</small></div><span className="badge">{noteTypes[note.type]}</span></Link>)}{!group.notes.length && <p className="subtle">此分类暂无符合条件的笔记。</p>}</div>
    </CategoryFolder>)}
    {!notes.length && <p className="subtle">暂无符合条件的笔记。</p>}
  </>;
}
