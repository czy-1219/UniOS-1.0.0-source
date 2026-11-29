import {eq} from "drizzle-orm";
import {readFile} from "node:fs/promises";
import {db} from "@/db";
import {artifacts} from "@/db/schema";
import {artifactFile,previewTypes} from "@/lib/artifacts";
import {failure} from "@/lib/http";

export async function GET(request:Request,{params}: {params:Promise<{path:string[]}>}) {
  const relative = (await params).path.join("/");
  const record = db.select().from(artifacts).where(eq(artifacts.filePath,relative)).get();
  if (!record) return failure("附件不存在。",404);
  try {
    const file = await readFile(await artifactFile(relative));
    const ext = relative.split(".").at(-1)!;
    const mime = Object.hasOwn(previewTypes,ext) ? previewTypes[ext] : undefined;
    const download = new URL(request.url).searchParams.has("download");
    const name = record.title.toLowerCase().endsWith("."+ext) ? record.title : record.title+"."+ext;
    return new Response(new Uint8Array(file),{headers:{
      "Content-Type":mime ?? "application/octet-stream",
      "Content-Disposition":(mime && !download ? "inline" : "attachment")+"; filename*=UTF-8''"+encodeURIComponent(name).replace(/['()*]/g, c => "%"+c.charCodeAt(0).toString(16)),
      "X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; sandbox","Cache-Control":"private, no-store",
    }});
  } catch { return failure("附件文件不可用。",404); }
}
