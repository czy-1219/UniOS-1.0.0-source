import {z} from "zod";
import {eq} from "drizzle-orm";
import {db} from "@/db";
import * as s from "@/db/schema";
import {aiEnabled,ask} from "@/lib/ai";
import {failure,localMutation} from "@/lib/http";
import {json} from "@/lib/utils";

export async function POST(request:Request) {
  if (!localMutation(request)) return failure("请求来源无效。",403);
  const parsed = z.object({projectId:z.string().min(1)}).safeParse(await request.json().catch(()=>null));
  if (!parsed.success) return failure("请选择项目。",400);
  const id = parsed.data.projectId;
  const project = db.select().from(s.projects).where(eq(s.projects.id,id)).get();
  if (!project) return failure("项目不存在。",404);
  if (!aiEnabled()) return failure("请先在设置中配置 LLM。",503);
  const tasks = db.select().from(s.tasks).where(eq(s.tasks.projectId,id)).all().filter(task=>task.status==="done").map(task=>task.title);
  const logs = db.select().from(s.projectLogs).where(eq(s.projectLogs.projectId,id)).all().slice(-40).map(log=>({title:log.title,body:log.contentMd.slice(0,500),metrics:json(log.metricsJson,{})}));
  const experiments = db.select().from(s.experiments).where(eq(s.experiments.projectId,id)).all().slice(-40).map(item=>({name:item.name,hypothesis:item.hypothesis,metrics:json(item.metricsJson,{}),conclusion:item.conclusion}));
  const artifacts = db.select({title:s.artifacts.title,summary:s.artifacts.summary}).from(s.artifacts).where(eq(s.artifacts.projectId,id)).all();
  const commits = db.select({hash:s.githubCommits.hash,message:s.githubCommits.message,files:s.githubCommits.filesChangedJson}).from(s.githubCommits).where(eq(s.githubCommits.projectId,id)).all().slice(-40).map(commit=>({hash:commit.hash,message:commit.message,files:json<string[]>(commit.files,[]).slice(0,15)}));
  try {
    const result = await ask(z.object({bullets:z.array(z.string()).min(1).max(5)}),'返回 {"bullets":["中文简历要点"]}。按 STAR 组织叙述，记录不足时明确说明。',{project,tasks,logs,experiments,artifacts,commits});
    return Response.json({markdown:result.bullets.map(item=>"- "+item).join("\n"),bullets:result.bullets});
  } catch { return failure("简历要点生成失败，请检查模型配置或重试。",502); }
}
