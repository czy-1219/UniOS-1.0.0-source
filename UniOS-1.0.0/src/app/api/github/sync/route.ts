import {eq} from "drizzle-orm";
import {db} from "@/db";
import {projects} from "@/db/schema";
import {syncProject} from "@/lib/github";
import {failure,localMutation} from "@/lib/http";

export async function POST(request:Request) {
  if (!localMutation(request)) return failure("请求来源无效。",403);
  const payload = await request.json().catch(() => null);
  const id = payload?.projectId;
  if (typeof id !== "string" || !db.select().from(projects).where(eq(projects.id,id)).get()) return failure("项目不存在。",404);
  const token = process.env.GITHUB_TOKEN?.trim() || undefined;
  try {
    const updated = await syncProject(id,token,payload.automatic === true,payload.fullHistory === true);
    return Response.json({updated,message:updated ? "已同步 "+updated+" 条提交。" : "同步完成，暂无新提交。"});
  } catch(error) { return failure(error instanceof Error ? error.message : "同步失败。",502); }
}
