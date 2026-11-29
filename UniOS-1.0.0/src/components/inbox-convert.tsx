"use client";
import { useState } from "react";
import { processInbox } from "@/actions/mutations";

export function InboxConvert({id,suggested,projects}: {id:string;suggested:string|null;projects:{id:string;title:string}[]}) {
  const [kind,setKind] = useState("task");
  return <form className="flow" action={processInbox.bind(null,id)}><div className="fields"><label className="field">处理方式<select name="kind" value={kind} onChange={e=>setKind(e.target.value)}><option value="task">转为任务</option><option value="log">转为项目日志</option><option value="note">转为知识笔记</option><option value="archive">归档碎片</option></select></label>
  {kind!=="archive" && <label className="field">关联项目<select name="project" defaultValue={suggested ?? ""} required={kind==="task" || kind==="log"}><option value="">选择项目</option>{projects.map(project => <option key={project.id} value={project.id}>{project.title}</option>)}</select></label>}</div><div><button className="button default">确认处理</button></div></form>;
}
