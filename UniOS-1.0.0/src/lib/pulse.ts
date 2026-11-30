import { eq } from "drizzle-orm";
import { db } from "@/db";
import { projects, tasks, projectLogs, experiments, githubCommits, artifacts, skillMilestones, knowledgeNotes } from "@/db/schema";
import { sortStamp } from "./utils";

export const pulseLabels = { healthy: "正常推进", stalled: "停滞预警", ready_to_archive: "待归档", inactive: "非进行中" };
export function projectActivity(id: string) {
  const project = db.select().from(projects).where(eq(projects.id, id)).get();
  if (!project) return null;
  const dates = [
    ...db.select({ at: knowledgeNotes.updatedAt }).from(knowledgeNotes).where(eq(knowledgeNotes.projectId, id)).all(),
    ...db.select({ at: githubCommits.committedAt }).from(githubCommits).where(eq(githubCommits.projectId, id)).all(),
    ...db.select({ at: projectLogs.createdAt }).from(projectLogs).where(eq(projectLogs.projectId, id)).all(),
    ...db.select({ at: experiments.createdAt }).from(experiments).where(eq(experiments.projectId, id)).all(),
    ...db.select({ at: tasks.completedAt }).from(tasks).where(eq(tasks.projectId, id)).all(),
    ...db.select({ at: artifacts.createdAt }).from(artifacts).where(eq(artifacts.projectId, id)).all(),
    ...db.select({ at: skillMilestones.achievedAt }).from(skillMilestones).where(eq(skillMilestones.projectId, id)).all(),
  ].flatMap(row => row.at ? [sortStamp(row.at)] : []).filter(Number.isFinite);
  return dates.length ? new Date(Math.max(...dates)).toISOString() : project.createdAt;
}
export function refreshActivity(id: string) {
  db.update(projects).set({ lastActivityAt: projectActivity(id), updatedAt: new Date().toISOString() }).where(eq(projects.id, id)).run();
}
export function getPulse(project: typeof projects.$inferSelect, projectTasks: (typeof tasks.$inferSelect)[], now = Date.now()) {
  if (project.status !== "active") return "inactive";
  if (projectTasks.length && projectTasks.every(task => task.status === "done")) return "ready_to_archive";
  return now - sortStamp(project.lastActivityAt ?? project.createdAt) > project.stalledThresholdDays * 86400000 ? "stalled" : "healthy";
}
