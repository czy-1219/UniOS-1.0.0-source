# UniOS V1 开发规范文档（Codex 专用）

## 1. 产品定位与 V1 边界

**定位**：单用户、本地优先（Local-First）的个人项目、科研实验与技能成长管理系统。
**核心闭环**：`项目/科研推进 + GitHub 自动同步 → 过程/实验/决策留痕 → 周复盘防烂尾 → 技能关联知识库与成果导出`。

**明确不做的事（严禁 Codex 自行扩展）**：

* 不做多用户、注册、登录、权限管理（本地单人直接进入系统）。
* 不做向量数据库（pgvector/Chroma）和 RAG 文档问答，检索一律使用 SQLite FTS5 + 标签筛选。
* 不做 GitHub Webhook（仅做本地按需增量 Pull）。
* 不做 Notion 式块级富文本编辑器（统一使用纯 Markdown 编辑器 + 预览）。
* 不做 PDF 划词批注和实时训练曲线监控。

---

## 2. 技术栈与工程约定

* **框架**：Next.js 15（App Router）+ TypeScript（strict 模式）
* **样式与组件**：Tailwind CSS + shadcn/ui + Lucide React
* **数据库**：SQLite（`better-sqlite3`）+ Drizzle ORM（`drizzle-orm` / `drizzle-kit`）
* **本地存储**：项目根目录 `./storage/artifacts/`，数据库仅存相对路径
* **GitHub 接入**：原生 `fetch` 或 `@octokit/rest`，使用 `.env.local` 中的 `GITHUB_TOKEN`（Personal Access Token）
* **AI 接入**：Vercel AI SDK（`ai` + `@ai-sdk/openai`），通过 `.env.local` 配置 `LLM_BASE_URL`、`LLM_API_KEY`、`LLM_MODEL`（兼容 OpenAI 格式接口）
* **Markdown 渲染**：`react-markdown` + `remark-gfm` + `remark-math` + `rehype-katex` + `rehype-highlight`
* **数据变更方式**：优先使用 Next.js Server Actions；文件上传、GitHub 同步、导出压缩包和 AI 流式/结构化接口使用 Route Handlers（`src/app/api/**`）

---

## 2.5 UI 视觉规范（Apple Liquid Glass）

- 浅色画布 #F5F5F7，深色画布 #000000 / #1C1C1E。系统字体，数字采用 tabular-nums。
- .liquid-glass 仅用于悬浮导航、顶部胶囊、Cmd/Ctrl+K 弹窗、下拉菜单与悬浮操作。数据表和 Markdown 使用实色，玻璃层不叠加。
- 强调色 #007AFF / #0A84FF，停滞 #FF9500，提升 #34C759。导航和弹窗使用大圆角，卡片使用中圆角，操作优先用胶囊。

## 3. Next.js 项目目录结构

```text
unios/
├── SPEC.md
├── .env.local                      # GITHUB_TOKEN, LLM_API_KEY, LLM_BASE_URL, LLM_MODEL
├── drizzle.config.ts
├── storage/
│   ├── unios.db                    # SQLite 单文件数据库
│   └── artifacts/                  # 本地上传的附件、截图、实验图表（按 projectId 分目录）
└── src/
    ├── db/
    │   ├── index.ts                # better-sqlite3 连接与 Drizzle 实例（开启 foreign_keys）
    │   ├── schema.ts               # 完整数据表定义
    │   ├── fts.ts                  # knowledge_notes FTS5 虚拟表初始化与全文检索封装
    │   └── seed.ts                 # 示例种子数据（1个开发项目 + 1个科研项目）
    ├── lib/
    │   ├── github.ts               # GitHub 增量拉取（repos / commits + changed files）
    │   ├── ai.ts                   # 3个结构化 AI 能力（速记解析、周复盘、项目转简历）
    │   ├── pulse.ts                # 项目健康度计算（正常推进 / 停滞预警 / 待归档）
    │   ├── export.ts               # 全量导出为 Markdown + JSON 归档
    │   └── utils.ts
    ├── actions/                    # Server Actions（按领域拆分）
    │   ├── projects.ts
    │   ├── tasks.ts
    │   ├── experiments.ts
    │   ├── logs.ts
    │   ├── knowledge.ts
    │   ├── skills.ts
    │   └── inbox.ts
    ├── components/
    │   ├── layout/                 # 左侧导航栏、全局 Cmd+K 速记弹窗
    │   ├── dashboard/              # 项目脉搏卡片、停滞预警列表
    │   ├── projects/               # 通用项目视图、混合时间线、GitHub 绑定与同步栏
    │   ├── research/               # 实验对比表（含 CSV 粘贴导入）、文献列表、论文写作清单
    │   ├── knowledge/              # Markdown 编辑器、技能/类型筛选器、一键提纯弹窗
    │   ├── review/                 # 周复盘聚合面板
    │   └── ui/                     # shadcn/ui 组件
    └── app/
        ├── layout.tsx              # 全局布局 + Cmd+K 快捷键监听
        ├── page.tsx                # 总览 Dashboard（项目脉搏 + 今日待办 + 未处理收件箱）
        ├── projects/
        │   ├── page.tsx            # 项目列表（筛选：全部 / 通用 / 科研 / 停滞预警）
        │   └── [id]/page.tsx       # 项目详情（按 type 自动切换通用/科研专属标签页）
        ├── knowledge/
        │   ├── page.tsx            # 个人知识库（按 Skill × Type 筛选 + FTS5 搜索）
        │   └── [id]/page.tsx       # 笔记编辑与预览页
        ├── skills/
        │   └── page.tsx            # 技能证据库（点击技能查看关联项目 + 成果 + 知识笔记）
        ├── inbox/
        │   └── page.tsx            # 碎片收件箱（一键转为任务 / 项目日志 / 知识笔记）
        ├── review/
        │   └── page.tsx            # 周复盘专属模式
        ├── settings/
        │   └── page.tsx            # GitHub Token / LLM 配置状态检查 + 一键全量导出
        └── api/
            ├── github/sync/route.ts
            ├── artifacts/upload/route.ts
            ├── artifacts/[...path]/route.ts
            ├── ai/capture/route.ts
            ├── ai/review/route.ts
            ├── ai/resume/route.ts
            └── export/route.ts

```

---

## 4. 完整 SQLite / Drizzle Schema (`src/db/schema.ts`)

```ts
import { sqliteTable, text, integer, primaryKey } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

// 1. 项目主表（统一承载通用开发/竞赛项目与科研课题）
export const projects = sqliteTable("projects", {
  id: text("id").primaryKey(), // crypto.randomUUID()
  title: text("title").notNull(),
  type: text("type", { enum: ["general", "research"] }).notNull().default("general"),
  status: text("status", { enum: ["active", "paused", "completed", "archived"] })
    .notNull()
    .default("active"),
  semester: text("semester"), // 如 "2026-Fall" / "大三上"
  goal: text("goal"),
  role: text("role"),
  deadline: text("deadline"), // ISO 日期字符串 YYYY-MM-DD
  stalledThresholdDays: integer("stalled_threshold_days").notNull().default(5),
  lastActivityAt: text("last_activity_at"), // ISO 时间戳，每次同步 Commit 或记日志时更新
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

// 2. 项目绑定的 GitHub 仓库（支持 0、1 或多个仓库）
export const githubRepos = sqliteTable("github_repos", {
  id: text("id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  owner: text("owner").notNull(),
  repo: text("repo").notNull(),
  defaultBranch: text("default_branch").notNull().default("main"),
  languagesJson: text("languages_json"), // JSON: { "Python": 12000, "TypeScript": 4500 }
  lastSyncedAt: text("last_synced_at"), // ISO 时间戳，用于增量拉取 since 参数
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

// 3. GitHub 增量同步的 Commit 记录
export const githubCommits = sqliteTable("github_commits", {
  sha: text("sha").primaryKey(),
  repoId: text("repo_id")
    .notNull()
    .references(() => githubRepos.id, { onDelete: "cascade" }),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  message: text("message").notNull(),
  authorName: text("author_name"),
  committedAt: text("committed_at").notNull(), // ISO 时间戳
  filesChangedJson: text("files_changed_json"), // JSON: string[] 改动文件路径，辅助 AI 理解敷衍的 commit message
  url: text("url").notNull(),
});

// 4. 项目任务表
export const tasks = sqliteTable("tasks", {
  id: text("id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  status: text("status", { enum: ["todo", "in_progress", "done"] })
    .notNull()
    .default("todo"),
  priority: text("priority", { enum: ["low", "medium", "high"] })
    .notNull()
    .default("medium"),
  section: text("section"), // 科研写作模式下可用作章节标签，如 "Intro" / "Experiments" / "Results"
  dueDate: text("due_date"),
  completedAt: text("completed_at"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

// 5. 项目进展、决策与指标日志（非代码推进记录）
export const projectLogs = sqliteTable("project_logs", {
  id: text("id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  type: text("type", { enum: ["progress", "decision", "metric"] })
    .notNull()
    .default("progress"),
  title: text("title").notNull(),
  contentMd: text("content_md").notNull(),
  metricsJson: text("metrics_json"), // 可选 JSON: { "latency_ms": 12.4, "accuracy": 0.94 }
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

// 6. 科研实验追踪表（仅在 type === 'research' 的项目中展示）
export const experiments = sqliteTable("experiments", {
  id: text("id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  hypothesis: text("hypothesis").notNull(), // 核心假设或改动点
  commitSha: text("commit_sha").references(() => githubCommits.sha, {
    onDelete: "set null",
  }), // 关联可复现代码版本
  isBaseline: integer("is_baseline", { mode: "boolean" }).notNull().default(false),
  status: text("status", { enum: ["baseline", "improved", "neutral", "failed"] })
    .notNull()
    .default("neutral"),
  metricsJson: text("metrics_json").notNull().default("{}"), // JSON: Record<string, number | string>
  conclusion: text("conclusion"), // 一句话客观结论
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

// 7. 成果与证据附件表（代码、报告、截图、证书等）
export const artifacts = sqliteTable("artifacts", {
  id: text("id").primaryKey(),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  type: text("type", { enum: ["file", "link", "image", "certificate", "report"] })
    .notNull()
    .default("file"),
  filePath: text("file_path"), // 相对 storage/artifacts/ 的路径
  url: text("url"),
  summary: text("summary"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

// 8. 技能表（成长中心与知识库的共享分类维度）
export const skills = sqliteTable("skills", {
  id: text("id").primaryKey(),
  name: text("name").notNull().unique(),
  category: text("category", { enum: ["hard", "soft"] }).notNull().default("hard"),
  level: text("level", { enum: ["learning", "practicing", "proficient"] })
    .notNull()
    .default("practicing"),
  description: text("description"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

// 9. 项目-技能关联表（自动构建技能证据库）
export const projectSkills = sqliteTable(
  "project_skills",
  {
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    skillId: text("skill_id")
      .notNull()
      .references(() => skills.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.skillId] })]
);

// 10. 个人知识库笔记表（含科研文献卡片 type = 'paper'）
export const knowledgeNotes = sqliteTable("knowledge_notes", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  type: text("type", {
    enum: ["troubleshooting", "playbook", "concept", "resource", "paper"],
  })
    .notNull()
    .default("concept"),
  contentMd: text("content_md").notNull(),
  sourceUrl: text("source_url"), // 文献 arXiv/DOI 或参考链接
  projectId: text("project_id").references(() => projects.id, {
    onDelete: "set null",
  }), // 可选关联来源项目
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

// 11. 知识笔记-技能关联表
export const knowledgeNoteSkills = sqliteTable(
  "knowledge_note_skills",
  {
    noteId: text("note_id")
      .notNull()
      .references(() => knowledgeNotes.id, { onDelete: "cascade" }),
    skillId: text("skill_id")
      .notNull()
      .references(() => skills.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.noteId, t.skillId] })]
);

// 12. 全局碎片收件箱
export const inboxItems = sqliteTable("inbox_items", {
  id: text("id").primaryKey(),
  content: text("content").notNull(),
  sourceType: text("source_type", { enum: ["text", "link", "file"] })
    .notNull()
    .default("text"),
  filePath: text("file_path"),
  status: text("status", { enum: ["unprocessed", "processed", "archived"] })
    .notNull()
    .default("unprocessed"),
  suggestedProjectId: text("suggested_project_id").references(() => projects.id, {
    onDelete: "set null",
  }),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

// 13. 周复盘归档表
export const weeklyReviews = sqliteTable("weekly_reviews", {
  id: text("id").primaryKey(),
  weekStart: text("week_start").notNull(), // YYYY-MM-DD
  weekEnd: text("week_end").notNull(),     // YYYY-MM-DD
  summaryMd: text("summary_md").notNull(),
  stalledProjectsJson: text("stalled_projects_json"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

```

---

## 5. 关键业务规则（Codex 必须严格遵守）

1. **项目脉搏与停滞预警（`src/lib/pulse.ts`）**：
* 若 `status === 'active'` 且距离 `lastActivityAt`（取最新提交、项目日志、实验、成果及任务完成时间的最大值）超过 `stalledThresholdDays`（默认 5 天），标记为 `stalled`（首页与列表高亮提示）。
* 若 `status === 'active'` 且所有关联 `tasks` 均已 `done`，标记为 `ready_to_archive`（提示补充最终成果并归档）。


2. **GitHub 增量同步（`src/lib/github.ts`）**：
* 拉取仓库信息（更新 `languagesJson`）及提交记录（传入 `since = repo.lastSyncedAt`）。
* 对新拉取的每条 Commit（单次最多拉取最近 30 条），补拉一次详情获取 `files[].filename` 存入 `filesChangedJson`，解决 `fix`/`update` 等无意义 Commit 信息的问题。
* 同步完成后自动更新 `github_repos.lastSyncedAt` 和 `projects.lastActivityAt`。


3. **科研模式专属行为**：
* 当 `project.type === 'research'` 时，项目详情页额外显示 3 个标签页：**实验对比（Experiments）**、**文献卡片（Literature，自动过滤 `knowledge_notes` 中 `projectId = 当前项目 && type = 'paper'`）**、**论文/汇报写作（按 `tasks.section` 分组）**。
* 实验对比表支持直接粘贴 CSV 文本批量解析导入指标列，并高亮显示 `isBaseline = true` 的基准行。


4. **知识库 FTS5 全文检索（`src/db/fts.ts`）**：
* 在数据库初始化时执行 `CREATE VIRTUAL TABLE IF NOT EXISTS knowledge_notes_fts USING fts5(note_id UNINDEXED, title, content_md);`，在创建、更新、删除 `knowledge_notes` 时同步维护该索引。


5. **一键提纯与数据可迁移**：
* 在项目日志或 Commit 卡片旁提供“沉淀到知识库”按钮，预填标题与内容并跳转到新建知识笔记。
* `GET /api/export` 将所有项目、实验、知识笔记和周复盘打包输出为可读的 JSON + Markdown 目录结构（ZIP 或 JSON）。



---

## 6. 分阶段 Codex 执行提示词

按顺序分 4 次发送给 Codex，每次验收通过后再进入下一阶段，避免单次上下文过大导致代码错乱。

### Phase 1：工程初始化、数据库与项目总览

> 请阅读根目录的 `SPEC.md`，先完成 **Phase 1**：
> 1. 初始化 Next.js 15 (App Router) + TypeScript + Tailwind CSS + shadcn/ui（暗色/极简学术风格）+ `better-sqlite3` + Drizzle ORM。
> 2. 按 `SPEC.md` 第 4 节完整创建 `src/db/schema.ts`、`src/db/index.ts`（开启 SQLite `PRAGMA foreign_keys = ON`）和 `src/db/fts.ts`（创建 FTS5 虚拟表），并配置 `drizzle.config.ts` 和推送建表脚本。
> 3. 编写 `src/db/seed.ts`，插入 1 个通用开发项目、1 个科研项目（含 3 条带指标的实验记录）、若干任务、技能和知识笔记，方便启动验收。
> 4. 实现左侧固定导航栏（Dashboard、Projects、Knowledge、Skills、Inbox、Weekly Review、Settings）以及 `/` 首页 Dashboard：展示项目脉搏统计（正常推进 / 停滞预警 / 待归档）、进行中项目卡片和近期未完成任务。
> 5. 确保 `npm run build` 和 `npm run dev` 无报错。
> 
> 

### Phase 2：项目管理、科研实验追踪与本地成果归档

> 继续按 `SPEC.md` 实现 **Phase 2（项目与科研核心工作台）**：
> 1. 完成 `/projects` 项目列表页（支持新建通用/科研项目、按类型和状态筛选、绑定技能标签）。
> 2. 完成 `/projects/[id]` 项目详情页：
> * 通用标签页：混合进展时间线（暂展示 `project_logs`，预留 GitHub Commits 混排位置）、任务清单（CRUD + 状态切换）、决策与指标日志、成果归档（实现 `POST /api/artifacts/upload` 存入 `./storage/artifacts/[projectId]/` 及 `GET /api/artifacts/[...path]` 本地预览/下载）。
> * 当 `project.type === 'research'` 时，额外解锁：**实验对比表**（支持新增实验、标记 Baseline、粘贴 CSV 自动解析生成多组实验记录、按任意指标列排序）、**文献卡片**（直接读写关联当前项目的 `type='paper'` 知识笔记）、**写作追踪**（按 `tasks.section` 分组展示）。
> 
> 
> 3. 每次新增日志、实验、上传附件、添加外部成果链接或完成任务时，同步更新 `projects.lastActivityAt`。
> 
> 

### Phase 3：GitHub 增量同步与混合时间线打通

> 继续按 `SPEC.md` 实现 **Phase 3（GitHub 联动）**：
> 1. 实现 `src/lib/github.ts` 和 `POST /api/github/sync`：读取 `.env.local` 中的 `GITHUB_TOKEN`，支持为任意项目绑定 0～N 个 GitHub 仓库（输入 `owner/repo`）。
> 2. 实现增量拉取逻辑：使用 `since = lastSyncedAt` 拉取最新 Commits，并为每条新 Commit 获取修改的文件路径列表存入 `filesChangedJson`，同时更新仓库的 `languagesJson` 和项目的 `lastActivityAt`。
> 3. 在 `/projects/[id]` 顶部增加仓库绑定弹窗与“立即同步”按钮（进入页面若距上次同步超过 30 分钟则静默触发一次同步）。
> 4. 将 `github_commits` 与 `project_logs` 按时间倒序混排在项目时间线中；在科研模式的“新增/编辑实验”表单中，支持从已同步的 Commit 列表里下拉选择关联 `commitSha`。
> 
> 

### Phase 4：碎片收件箱、技能关联知识库、周复盘与 AI 提效

> 继续按 `SPEC.md` 实现 **Phase 4（收口与复利模块）**：
> 1. **全局速记与收件箱**：在 `layout.tsx` 监听 `Cmd/Ctrl + K` 打开速记弹窗，写入 `inbox_items`；在 `/inbox` 支持一键将碎片转为“项目任务 / 项目日志 / 知识笔记”。
> 2. **技能关联知识库与技能证据库**：完成 `/knowledge` 和 `/knowledge/[id]`（纯 Markdown 编辑 + KaTeX 公式与代码高亮预览 + 按 Skill 与 Type 筛选 + FTS5 全文搜索）；在项目日志和 Commit 旁加“沉淀到知识库”按钮；完成 `/skills` 页面，点开任意技能展示关联项目、成果附件和该技能下的所有知识笔记。
> 3. **周复盘与 AI 接口**：使用 Vercel AI SDK 实现 `src/lib/ai.ts` 及 3 个 API（`/api/ai/capture` 解析速记、`/api/ai/review` 读取近 7 天 Commits/任务/实验/停滞项目生成周复盘、`/api/ai/resume` 基于项目真实记录与指标按 STAR 法则生成简历要点）；完成 `/review` 页面支持编辑与归档周报。
> 4. **设置与数据导出**：完成 `/settings` 页面（检测环境变量是否就绪）和 `GET /api/export`（导出全部数据与 Markdown 笔记）。
> 
>
