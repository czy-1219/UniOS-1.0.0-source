import { db, sqlite } from "./index";
import { artifacts, experiments, inboxItems, knowledgeNotes, knowledgeNoteSkills, projectLogs, projects, projectSkills, skills, tasks } from "./schema";
import { dateKey } from "../lib/utils";

const at = (days: number) => new Date(Date.now() - days * 86400000).toISOString();
const due = (days: number) => dateKey(new Date(Date.now() + days * 86400000));
sqlite.transaction(() => {
  if (db.select().from(projects).limit(1).get()) return;
  db.insert(projects).values([
    { id: "unios-dev", title: "UniOS 个人工作台", type: "general", goal: "把项目进展、决策和知识归拢到一个本地工作台。", role: "独立开发", deadline: due(9), semester: "秋季学期", createdAt: at(14), lastActivityAt: at(0) },
    { id: "retrieval-research", title: "轻量检索实验", type: "research", goal: "比较全文检索与重排序策略，找出准确率与延迟的平衡点。", role: "实验设计", deadline: due(18), semester: "秋季学期", createdAt: at(20), lastActivityAt: at(7) },
  ]).run();
  db.insert(skills).values([
    { id: "typescript", name: "TypeScript", level: "proficient" },
    { id: "sqlite", name: "SQLite", level: "practicing" },
    { id: "evaluation", name: "实验评估", level: "practicing" },
  ]).run();
  db.insert(projectSkills).values([{projectId:"unios-dev",skillId:"typescript"},{projectId:"unios-dev",skillId:"sqlite"},{projectId:"retrieval-research",skillId:"evaluation"}]).run();
  db.insert(tasks).values([
    { id:"task-schema", projectId:"unios-dev", title:"设计工作台数据结构", status:"done", completedAt:at(0) },
    { id:"task-overview", projectId:"unios-dev", title:"完善总览与项目脉搏", priority:"high", dueDate:due(0), status:"in_progress" },
    { id:"task-search", projectId:"unios-dev", title:"验证笔记全文检索", dueDate:due(1) },
    { id:"task-compare", projectId:"retrieval-research", title:"复查实验对比结果", priority:"high", dueDate:due(0), section:"Results" },
    { id:"task-protocol", projectId:"retrieval-research", title:"冻结评估协议", status:"done", completedAt:at(8), section:"Method" },
    { id:"task-paper", projectId:"retrieval-research", title:"整理实验设置与局限", dueDate:due(3), section:"Method" },
  ]).run();
  db.insert(projectLogs).values([
    { id:"log-layout", projectId:"unios-dev", title:"确定工作台信息架构", type:"decision", contentMd:"采用 **总览 → 项目 → 时间线** 的导航结构。", createdAt:at(0) },
    { id:"log-fts", projectId:"unios-dev", title:"验证本地检索方案", contentMd:"通过 SQLite FTS5 索引标题和正文。", createdAt:at(1) },
  ]).run();
  db.insert(experiments).values([
    { id:"exp-base",projectId:"retrieval-research",name:"BM25",hypothesis:"记录全文检索基线",isBaseline:true,status:"baseline",metricsJson:'{"Recall@10":0.71,"延迟 (ms)":12.8}',createdAt:at(10) },
    { id:"exp-weight",projectId:"retrieval-research",name:"标题加权",hypothesis:"标题加权可提高召回",status:"improved",metricsJson:'{"Recall@10":0.79,"延迟 (ms)":13.5}',createdAt:at(8) },
    { id:"exp-rerank",projectId:"retrieval-research",name:"混合重排序",hypothesis:"候选集重排改善相关性",status:"improved",metricsJson:'{"Recall@10":0.83,"延迟 (ms)":24.1}',conclusion:"召回提高，延迟也有所增加。",createdAt:at(7) },
  ]).run();
  db.insert(knowledgeNotes).values([
    {id:"note-fts",title:"SQLite 全文检索实践",type:"playbook",contentMd:"## 索引设计\n\n使用 FTS5 为笔记标题与正文建立索引。\n\n- 对中文长片段使用 trigram 索引。\n- 写入主表时用触发器更新索引。",projectId:"unios-dev"},
    {id:"note-eval",title:"召回率与延迟评估",type:"paper",contentMd:"## 实验记录\n\n固定测试集并比较 $\\mathrm{Recall}@10$ 和延迟。",projectId:"retrieval-research"},
  ]).run();
  db.insert(knowledgeNoteSkills).values([{noteId:"note-fts",skillId:"sqlite"},{noteId:"note-eval",skillId:"evaluation"}]).run();
  db.insert(inboxItems).values([
    {id:"inbox-eval",content:"为检索实验补一组长查询样本",suggestedProjectId:"retrieval-research"},
    {id:"inbox-shortcut",content:"把常用的 Markdown 速记格式整理成笔记",suggestedProjectId:"unios-dev"},
  ]).run();
  db.insert(artifacts).values({id:"artifact-sqlite",projectId:"unios-dev",title:"SQLite FTS5 文档",type:"link",url:"https://www.sqlite.org/fts5.html",summary:"本地全文检索的实现参考"}).run();
})();
