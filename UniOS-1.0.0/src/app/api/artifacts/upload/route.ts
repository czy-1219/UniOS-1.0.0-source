import {and,eq} from "drizzle-orm";
import {lstat,mkdir,unlink,writeFile} from "node:fs/promises";
import path from "node:path";
import {artifactRoot,db,sqlite} from "@/db";
import {artifacts,knowledgeNotes,projects} from "@/db/schema";
import {failure,localMutation} from "@/lib/http";
import {previewTypes} from "@/lib/artifacts";
import {refreshActivity} from "@/lib/pulse";
import {revalidatePath} from "next/cache";

const limit = 20*1024*1024;
export async function POST(request:Request) {
  if (!localMutation(request)) return failure("请求来源无效。",403);
  if (Number(request.headers.get("content-length")) > limit+128*1024) return failure("附件最大 20 MB。",413);
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const projectId = String(form?.get("projectId") ?? "");
  const paperId = String(form?.get("paperId") ?? "");
  if (!(file instanceof File) || !file.size || file.size > limit) return failure("请选择 20 MB 以内的非空文件。",400);
  if (!/^[a-z0-9-]+$/i.test(projectId) || !db.select().from(projects).where(eq(projects.id,projectId)).get()) return failure("项目不存在。",404);
  const id = crypto.randomUUID();
  const originalExt = path.extname(file.name).slice(1).toLowerCase();
  const ext = /^[a-z0-9]{1,12}$/.test(originalExt) ? originalExt : "bin";
  if (paperId && (ext !== "pdf" || await file.slice(0,5).text() !== "%PDF-")) return failure("请选择有效的 PDF 文件。",400);
  const paperFilter = and(eq(knowledgeNotes.id,paperId),eq(knowledgeNotes.projectId,projectId),eq(knowledgeNotes.type,"paper"));
  if (paperId && !db.select({id:knowledgeNotes.id}).from(knowledgeNotes).where(paperFilter).get()) return failure("文献不存在。",404);
  const relative = projectId+"/"+id+"."+ext;
  const folder = path.join(artifactRoot,projectId);
  const full = path.join(folder,id+"."+ext);
  let written = false;
  try {
    await mkdir(folder,{recursive:true});
    if (!(await lstat(folder)).isDirectory()) throw new Error("Invalid folder");
    await writeFile(full,Buffer.from(await file.arrayBuffer()),{flag:"wx"});
    written = true;
    const mime = Object.hasOwn(previewTypes,ext) ? previewTypes[ext] : "";
    sqlite.transaction(() => {
      db.insert(artifacts).values({id,projectId,title:String(form?.get("title") ?? "").trim().slice(0,240) || file.name.slice(0,240),type:mime.startsWith("image/") ? "image" : ext === "pdf" ? "report" : "file",summary:String(form?.get("summary") ?? "").trim().slice(0,1000),filePath:relative,createdAt:new Date().toISOString()}).run();
      if (paperId && !db.update(knowledgeNotes).set({pdfArtifactId:id,updatedAt:new Date().toISOString()}).where(paperFilter).run().changes) throw new Error("Paper changed during upload");
      refreshActivity(projectId);
    }).immediate();
  } catch {
    if (written) await unlink(full).catch(() => {});
    return failure("写入附件失败。",500);
  }
  revalidatePath("/", "layout");
  return Response.json({id});
}
