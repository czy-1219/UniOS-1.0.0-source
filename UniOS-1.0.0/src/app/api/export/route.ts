import {exportArchive} from "@/lib/export";
import {failure} from "@/lib/http";
import {dateKey} from "@/lib/utils";
import {BackupError} from "@/lib/backup-limits";

export async function GET() {
  try {
    const bytes = await exportArchive();
    return new Response(Uint8Array.from(bytes),{headers:{"Content-Type":"application/zip","Content-Disposition":'attachment; filename="unios-'+dateKey()+'.zip"',"Cache-Control":"private, no-store"}});
  } catch(error) {
    if (error instanceof BackupError) return failure(error.message,error.status);
    return failure("导出失败。",500);
  }
}
