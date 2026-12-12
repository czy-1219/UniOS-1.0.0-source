import Link from "next/link";
import type { experiments, githubCommits } from "@/db/schema";
import { saveExperiment } from "@/actions/mutations";
import { experimentStatuses, json, sortStamp } from "@/lib/utils";
import { Field, Options, PanelHeading } from "./workbench";
import { ExperimentImport } from "./experiment-import";

const {baseline: baselineLabel, ...outcomeLabels} = experimentStatuses;

export function ExperimentPanel({projectId,items,commits,sort,direction,edit}: {projectId:string;items:(typeof experiments.$inferSelect)[];commits:(typeof githubCommits.$inferSelect)[];sort?:string;direction?:string;edit?:string}) {
  const rows = items.map(item => ({item,metrics:json<Record<string,string|number>>(item.metricsJson,{})}));
  const columns = [...new Set(rows.flatMap(row => Object.keys(row.metrics)))];
  rows.sort((a,b) => {
    if (!sort || !columns.includes(sort)) return sortStamp(b.item.createdAt)-sortStamp(a.item.createdAt);
    const x = a.metrics[sort], y = b.metrics[sort];
    if (x === undefined || y === undefined) return Number(x === undefined)-Number(y === undefined);
    return (direction === "desc" ? -1 : 1) * (typeof x === "number" && typeof y === "number" ? x-y : String(x).localeCompare(String(y), "zh-CN", {numeric:true}));
  });
  const current = items.find(item => item.id === edit);
  return <section className="flow"><PanelHeading title="实验对比" description="点击指标列标题排序。" action={<ExperimentImport projectId={projectId}/>}/>
    <details className="card" open={!!current} key={current?.id ?? "new"}><summary>{current ? "编辑实验 · "+current.name : "添加实验"}</summary><form className="flow" action={saveExperiment.bind(null,projectId,current?.id ?? null)}>
      <div className="fields"><Field label="实验名称"><input name="name" defaultValue={current?.name} required/></Field><Field label="结果"><select name="status" defaultValue={current && current.status !== "baseline" ? current.status : "neutral"}><Options values={outcomeLabels}/></select></Field>
      <label className="inline full"><input type="checkbox" name="baseline" defaultChecked={current?.isBaseline}/>标记为 Baseline</label>
      <Field label="假设或改动点" full><textarea rows={2} name="hypothesis" defaultValue={current?.hypothesis} required/></Field><Field label="关联 Commit"><select name="commit" defaultValue={current?.commitSha ?? ""}><option value="">无</option>{commits.map(commit => <option value={commit.sha} key={commit.sha}>{commit.hash.slice(0,7)} · {commit.message.split("\n")[0]}</option>)}</select></Field><Field label="指标（JSON）"><input name="metrics" defaultValue={current?.metricsJson ?? ""} placeholder={'{"Recall@10": 0.83}'}/></Field>
      <Field label="结论" full><textarea name="conclusion" rows={2} defaultValue={current?.conclusion ?? ""}/></Field></div>
      <div className="inline"><button className="button default">保存实验</button>{current && <Link className="button secondary" href="?tab=experiments">退出编辑</Link>}</div>
    </form></details>
    <div className="card table-wrap"><table><thead><tr><th>实验</th><th>结果</th>{columns.map(column => <th className="metric" key={column} aria-sort={sort === column ? direction === "desc" ? "descending" : "ascending" : undefined}><Link className="text-link" href={"?"+new URLSearchParams({tab:"experiments",sort:column,direction:sort === column && direction !== "desc" ? "desc" : "asc"})}>{column} {sort === column ? direction === "desc" ? "↓" : "↑" : "↕"}</Link></th>)}<th>Commit</th><th>结论</th><th>操作</th></tr></thead>
    <tbody>{rows.map(({item,metrics}) => <tr id={"experiment-"+item.id} key={item.id} className={item.isBaseline ? "baseline" : undefined}><td><strong>{item.name}</strong><br/><small className="subtle">{item.hypothesis}</small></td><td><div className="inline">{item.isBaseline && <span className="badge blue">{baselineLabel}</span>}{item.status !== "baseline" && <span className={"badge "+(item.status === "improved" ? "green" : item.status === "failed" ? "orange" : "")}>{experimentStatuses[item.status]}</span>}</div></td>{columns.map(column => <td className="metric" key={column}>{Object.hasOwn(metrics,column) ? metrics[column] : "—"}</td>)}<td><code>{commits.find(commit => commit.sha === item.commitSha)?.hash.slice(0,7) ?? "—"}</code></td><td>{item.conclusion || "—"}</td><td><Link className="text-link" href={"?tab=experiments&edit="+item.id}>编辑</Link></td></tr>)}</tbody></table>{!rows.length && <p className="empty">暂无实验记录。</p>}</div>
  </section>;
}
