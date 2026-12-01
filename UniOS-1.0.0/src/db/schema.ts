import { sqliteTable, text, integer, primaryKey } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

export const studyPlans = sqliteTable("study_plans", {
  id: integer("id").primaryKey(),
  start: text("start_month").notNull(),
  years: integer("years").notNull(),
});

// 1. 项目主表（统一承载通用开发/竞赛项目与科研课题）
export const projects = sqliteTable("projects", {
  id: text("id").primaryKey(), // crypto.randomUUID()
  title: text("title").notNull(),
  learningGoal: text("learning_goal"),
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
  sha: text("sha").primaryKey(), // 仓库绑定 ID + GitHub SHA，允许同一提交出现在多个项目
  hash: text("hash").notNull(), // 原始 GitHub SHA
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
  description: text("description"),
  reviewWeek: text("review_week"),
  reviewConclusion: text("review_conclusion"),
  reviewResult: text("review_result"),
  reviewResultWeek: text("review_result_week"),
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
  pdfArtifactId: text("pdf_artifact_id").references(() => artifacts.id, { onDelete: "set null" }),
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
export const noteEdits = sqliteTable("note_edits", {
  noteId: text("note_id").notNull().references(()=>knowledgeNotes.id, {onDelete:"cascade"}),
  editedAt: text("edited_at").notNull(),
}, table=>[primaryKey({columns:[table.editedAt,table.noteId]})]);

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
  convertedTaskId: text("converted_task_id").references(() => tasks.id, {onDelete:"set null"}),
  suggestedProjectId: text("suggested_project_id").references(() => projects.id, {
    onDelete: "set null",
  }),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

// 13. 周复盘归档表
export const weeklyReviews = sqliteTable("weekly_reviews", {
  id: text("id").primaryKey(),
  nextStepsJson: text("next_steps_json"),
  weekStart: text("week_start").notNull(), // YYYY-MM-DD
  weekEnd: text("week_end").notNull(),     // YYYY-MM-DD
  summaryMd: text("summary_md").notNull(),
  stalledProjectsJson: text("stalled_projects_json"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const skillMilestones = sqliteTable("skill_milestones", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => projects.id,{onDelete:"cascade"}),
  skillId: text("skill_id").references(() => skills.id,{onDelete:"set null"}),
  title: text("title").notNull(),
  criteria: text("criteria"),
  status: text("status",{enum:["planned","practicing","achieved"]}).notNull().default("planned"),
  taskId: text("task_id").references(() => tasks.id,{onDelete:"set null"}),
  noteId: text("note_id").references(() => knowledgeNotes.id,{onDelete:"set null"}),
  commitSha: text("commit_sha").references(() => githubCommits.sha,{onDelete:"set null"}),
  achievedAt: text("achieved_at"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const experiences = sqliteTable("experiences", {
  id:text("id").primaryKey(),
  projectId:text("project_id").notNull().references(()=>projects.id,{onDelete:"cascade"}),
  date:text("event_date").notNull(),title:text("title").notNull(),summary:text("summary").notNull(),
  role:text("role").notNull(),career:integer("career",{mode:"boolean"}).notNull(),
  evidenceJson:text("evidence_json").notNull(),revision:text("revision").notNull(),
});
