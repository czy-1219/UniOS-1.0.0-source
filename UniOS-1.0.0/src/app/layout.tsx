import type { Metadata } from "next";
import { desc,eq } from "drizzle-orm";
import { db } from "@/db";
import { inboxItems,projects } from "@/db/schema";
import { Shell } from "@/components/shell";
import "katex/dist/katex.min.css";
import "highlight.js/styles/github.css";
import "./globals.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "UniOS · 个人成长空间", description: "在项目中学习，整理技能、笔记与成果" };

export default async function Layout({children}: {children: React.ReactNode}) {
  const inboxCount = await db.$count(inboxItems, eq(inboxItems.status, "unprocessed"));
  const projectItems = db.select({id:projects.id,title:projects.title,type:projects.type}).from(projects).orderBy(desc(projects.createdAt)).all();
  return <html lang="zh-CN" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:"try{document.documentElement.dataset.theme=localStorage.getItem('unios-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch{}"}}/></head><body><Shell inboxCount={inboxCount} projects={projectItems}>{children}</Shell></body></html>;
}
