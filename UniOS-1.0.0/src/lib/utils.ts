import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export function cn(...values: ClassValue[]) { return twMerge(clsx(values)); }
export const workspaceTimeZone = (() => {
  const configured = process.env.UNIOS_TIME_ZONE?.trim();
  if (configured) {
    try { return new Intl.DateTimeFormat("en",{timeZone:configured}).resolvedOptions().timeZone; }
    catch {}
  }
  return "Asia/Shanghai";
})();
const workspaceDate = new Intl.DateTimeFormat("sv-SE", { timeZone:workspaceTimeZone });
export function dateKey(date = new Date()) {
  return workspaceDate.format(date);
}
export function startOfWorkspaceDay(day:string) {
  const utcMidnight = Date.parse(day);
  // Find the local date boundary even when this day starts at a DST transition.
  let before = utcMidnight - 36*3600000;
  let after = utcMidnight + 36*3600000;
  while (after-before>1) {
    const middle = Math.floor((before+after)/2);
    if (dateKey(new Date(middle))<day) before=middle;
    else after=middle;
  }
  return after;
}
export function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const stamp = Date.parse(value);
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0,10) === value;
}
export function shiftDate(day: string, count: number) {
  return new Date(Date.parse(day) + count * 86400000).toISOString().slice(0,10);
}
export function dateLabel(value: string | null) {
  if (!value) return "—";
  const stamp = sortStamp(value);
  const day = value.length>10 && Number.isFinite(stamp) ? dateKey(new Date(stamp)) : value.slice(0,10);
  return day.replaceAll("-", ".");
}
export const projectTypes = { general: "开发项目", research: "科研课题" };
export const statuses = { active: "进行中", paused: "已暂停", completed: "已完成", archived: "已归档" };
export const taskStatuses = { todo: "待处理", in_progress: "进行中", done: "已完成" };
export const priorities = { low: "低", medium: "中", high: "高" };
export const noteTypes = { troubleshooting: "问题排查", playbook: "实践手册", concept: "概念笔记", resource: "资源", paper: "文献" };
export const experimentStatuses = { baseline: "基准", improved: "提升", neutral: "持平", failed: "失败" };
export const logTypes = { progress: "进展", decision: "决策", metric: "指标" };
export const levels = { learning: "学习中", practicing: "实践中", proficient: "熟练" };
export const skillCategories = { hard:"专业技能", soft:"通用技能" };
export const milestoneStatuses = { planned:"待练习", practicing:"练习中", achieved:"已达成" };
export function isLearningProject(goal:string|null,hasRelatedLearning:boolean) {
  return !!goal?.trim() || hasRelatedLearning;
}
export function json<T>(value: string | null, fallback: T): T { try { return value ? JSON.parse(value) as T : fallback; } catch { return fallback; } }
export function sortStamp(value: string) { return Date.parse(value.includes(" ") ? value.replace(" ", "T") + "Z" : value); }
export function webUrl(value: string | null) {
  try { const url = new URL(value ?? ""); return ["http:", "https:"].includes(url.protocol) ? url.href : undefined; } catch { return undefined; }
}
