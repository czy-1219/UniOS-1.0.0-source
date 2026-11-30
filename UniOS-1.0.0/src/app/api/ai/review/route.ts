import {z} from "zod";
import {aiEnabled,ask} from "@/lib/ai";
import {failure,localMutation} from "@/lib/http";
import {collectReview,reviewPeriod} from "@/lib/review";

export async function POST(request:Request) {
  if (!localMutation(request)) return failure("请求来源无效。",403);
  if (!aiEnabled()) return failure("请先在设置中配置 LLM。",503);
  const payload = await request.json().catch(()=>null);
  const data = collectReview(reviewPeriod(payload?.week));
  try {
    const result = await ask(z.object({markdown:z.string().min(1)}),'返回 {"markdown":"中文 Markdown 周报"}。包括进展、实验、技能里程碑、停滞与建议的下一步，清楚区分建议和事实。',{period:data.period,notes:data.notes.slice(0,60),commits:data.commits.slice(0,80),tasks:data.tasks.slice(0,100),experiments:data.experiments.slice(0,60),logs:data.logs.slice(0,60),milestones:data.milestones.slice(0,60).map(({project,title,criteria})=>({project,title,criteria})),stalled:data.stalled});
    return Response.json(result);
  } catch { return failure("周报生成失败，请检查模型配置或重试。",502); }
}
