import {z} from "zod";
import {db} from "@/db";
import {projects} from "@/db/schema";
import {aiEnabled,ask} from "@/lib/ai";
import {failure,localMutation} from "@/lib/http";

const result = z.object({title:z.string(),kind:z.enum(["task","log","note"]),projectId:z.string().nullable()});
export async function POST(request:Request) {
  if (!localMutation(request)) return failure("请求来源无效。",403);
  const parsed = z.object({text:z.string().trim().min(1).max(20000)}).safeParse(await request.json().catch(()=>null));
  if (!parsed.success) return failure("请输入速记内容。",400);
  if (!aiEnabled()) return failure("请先在设置中配置 LLM。",503);
  const options = db.select({id:projects.id,title:projects.title}).from(projects).all();
  try {
    const data = await ask(result,'返回 {"title":"简短标题","kind":"task、log 或 note","projectId":"列表中的项目 ID 或 null"}。',{text:parsed.data.text,projects:options});
    const project = options.find(item=>item.id===data.projectId);
    return Response.json({...data,projectId:project?.id ?? null,projectTitle:project?.title ?? ""});
  } catch { return failure("AI 未返回可用结果，请检查模型配置或重试。",502); }
}
