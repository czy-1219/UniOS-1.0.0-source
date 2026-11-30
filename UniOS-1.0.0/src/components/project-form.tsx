import {NewProjectFields} from "./new-project-fields";
import type {projects, skills} from "@/db/schema";
import {saveProject} from "@/actions/mutations";
import {Field,Options} from "./workbench";
import {projectTypes,statuses} from "@/lib/utils";

export function SkillChecks({options, selected=[]}:{options:(typeof skills.$inferSelect)[];selected?:string[]}) {
  return <div className="inline">{options.map(skill => <label className="badge" key={skill.id}><input type="checkbox" name="skill" value={skill.id} defaultChecked={selected.includes(skill.id)}/>{skill.name}</label>)}{!options.length && <small className="subtle">暂无可选技能。</small>}</div>;
}
export function ProjectForm({item, options, selected}: {item?:typeof projects.$inferSelect; options:(typeof skills.$inferSelect)[];selected?:string[]}) {
  return <form action={saveProject.bind(null,item?.id ?? null)} className="flow">
    {item ? <div className="fields">
      <Field label="项目名称"><input name="title" required maxLength={160} defaultValue={item?.title}/></Field>
      <Field label="项目类型"><select name="type" defaultValue={item?.type ?? "general"}><Options values={projectTypes}/></select></Field>
      <Field label="目标" full><textarea name="goal" rows={2} defaultValue={item?.goal ?? ""}/></Field>
      <Field label="学习目标（可选）" full><textarea name="learningGoal" rows={2} maxLength={500} defaultValue={item?.learningGoal ?? ""} placeholder="你想通过这个项目练会什么？"/></Field>
    </div> : <NewProjectFields/>}
    <details open={!!item}><summary>更多设置</summary><div className="fields">
      <Field label="状态"><select name="status" defaultValue={item?.status ?? "active"}><Options values={statuses}/></select></Field>
      <Field label="截止日期"><input name="deadline" type="date" defaultValue={item?.deadline ?? ""}/></Field>
      <Field label="学期"><input name="semester" defaultValue={item?.semester ?? ""}/></Field>
      <Field label="角色"><input name="role" defaultValue={item?.role ?? ""}/></Field>
      <Field label="停滞预警（天）"><input name="threshold" type="number" min={1} max={365} defaultValue={item?.stalledThresholdDays ?? 5}/></Field>
    </div>
    <div className="flow"><strong>要练习的技能</strong><SkillChecks options={options} selected={selected}/></div>
    <Field label="新建并关联技能"><input name="newSkills" maxLength={400} placeholder="多个技能用逗号分隔"/></Field>
    </details>
    <div><button className="button default">{item ? "保存项目" : "创建项目"}</button></div>
  </form>;
}
