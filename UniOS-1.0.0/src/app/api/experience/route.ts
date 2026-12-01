import {eq} from "drizzle-orm";
import {z} from "zod";
import {db,sqlite} from "@/db";
import {projects,experiences} from "@/db/schema";
import {ask,aiEnabled} from "@/lib/ai";
import {failure,localMutation} from "@/lib/http";
import {analysisSchema,proposalSchema,evidenceFor,evidencedDate,confirmedSchema} from "@/lib/experience";
import {revalidatePath} from "next/cache";

const saveSchema=z.object({projectId:z.string().min(1),entries:z.array(confirmedSchema).min(1).max(12)});
export async function POST(request:Request) {
  if(!localMutation(request)) return failure("请求来源无效。",403);
  const body=await request.json().catch(()=>null);
  if(body?.mode==="analyze"){
    const parsed=analysisSchema.safeParse(body);
    if(!parsed.success) return failure("请选择不超过 40 份材料，总正文最多 60000 字符。",400);
    if(!aiEnabled()) return failure("请先配置模型服务并重启 UniOS。",503);
    const {materials,projectId}=parsed.data;
    if(!db.select({id:projects.id}).from(projects).where(eq(projects.id,projectId)).get()) return failure("项目不存在。",404);
    try{
      const {events}=await ask(z.object({events:z.array(proposalSchema).max(12)}),
        '根据所选材料整理可核实的项目经历及迭代。每个节点写清已有证据支持的工作、变化、原因和结果。材料不足则省略。返回 {"events":[{"date":"YYYY-MM-DD 或空字符串","title":"阶段标题","summary":"经历正文","refs":[{"file":0,"block":0,"quote":"该段逐字原文"}]}]}。file 和 block 是从 0 开始的数组下标。日期只能来自材料，未知或仅有年月则留空。相同事件合并，最多 12 项。无证据时返回空数组。',
        materials.map(({path,blocks})=>({path,blocks})));
      return Response.json({events:events.map(event=>({...event,evidence:evidenceFor(event,materials),date:evidencedDate(event,materials)}))});
    }catch{return failure("生成失败或引文未匹配原文。请检查模型配置，或缩小材料范围后重试。",422);}
  }
  if(body?.mode!=="save") return failure("未知操作。",400);
  const parsed=saveSchema.safeParse(body);
  if(!parsed.success) return failure("请检查标题、日期和来源，每次最多保存 12 条。",400);
  const {projectId,entries}=parsed.data;
  if(new Set(entries.map(row=>row.id)).size!==entries.length) return failure("多个草稿指向同一节点，请先合并。",400);
  try{
    sqlite.transaction(()=>{
      if(!db.select({id:projects.id}).from(projects).where(eq(projects.id,projectId)).get()) throw Error("项目不存在。");
      for(const row of entries){
        const old=db.select().from(experiences).where(eq(experiences.id,row.id)).get();
        const data={title:row.title,date:row.date,summary:row.summary,role:row.role,career:row.career,evidenceJson:JSON.stringify(row.evidence)};
        if(old?.projectId===projectId && Object.entries(data).every(([k,v])=>old[k as keyof typeof old]===v)) continue;
        if(old ? old.projectId!==projectId || old.revision!==row.previous : !!row.previous) throw Error("节点已经更新，请刷新后重新核对。");
        const revision=crypto.randomUUID();
        if(old) db.update(experiences).set({...data,revision}).where(eq(experiences.id,row.id)).run();
        else db.insert(experiences).values({...data,id:row.id,projectId,revision}).run();
      }
    }).immediate();
  }catch{return failure("保存冲突或项目不可用，请刷新后重新核对。",409);}
  revalidatePath("/","layout");
  return Response.json({saved:entries.length});
}
