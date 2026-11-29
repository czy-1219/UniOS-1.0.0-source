import { Buffer } from "node:buffer";
import { revalidatePath } from "next/cache";
import { failure,localMutation } from "@/lib/http";
import { restoreBackup } from "@/lib/restore";
import { backupLimits,BackupError } from "@/lib/backup-limits";

export async function POST(request:Request) {
  if (!localMutation(request)) return failure("请求来源无效。",403);
  if (Number(request.headers.get("content-length"))>backupLimits.compressed) return failure("备份 ZIP 最大为 256 MB。",413);
  const mode = new URL(request.url).searchParams.get("mode");
  if (mode!=="preview" && mode!=="restore") return failure("请选择预览或恢复。",400);
  try {
    let length = 0;
    const chunks:Buffer[] = [];
    const reader = request.body?.getReader();
    if (!reader) return failure("请选择 UniOS 备份 ZIP。",400);
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      length += chunk.value.byteLength;
      if (length>backupLimits.compressed) { await reader.cancel(); return failure("备份 ZIP 最大为 256 MB。",413); }
      chunks.push(Buffer.from(chunk.value));
    }
    const result = await restoreBackup(Buffer.concat(chunks),mode==="restore");
    if (mode==="restore") revalidatePath("/settings");
    return Response.json(result);
  } catch (error) {
    if (error instanceof BackupError) return failure(error.message,error.status);
    return failure("无法读取或写入备份。请检查 ZIP 文件及本地磁盘空间。",422);
  }
}
