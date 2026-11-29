import {exportArchive} from "@/lib/export";
import {failure} from "@/lib/http";
import {dateKey} from "@/lib/utils";

export async function GET() {
  try {
    const bytes = await exportArchive();
    return new Response(Uint8Array.from(bytes),{headers:{"Content-Type":"application/zip","Content-Disposition":'attachment; filename="unios-'+dateKey()+'.zip"',"Cache-Control":"private, no-store"}});
  } catch { return failure("导出失败。",500); }
}
