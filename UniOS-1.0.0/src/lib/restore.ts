import { mkdir,mkdtemp,readdir,rename,rm,writeFile } from "node:fs/promises";
import path from "node:path";
import { crc32 } from "node:zlib";
import { getTableColumns,getTableName } from "drizzle-orm";
import { fromBufferPromise,type Entry,type ZipFile } from "yauzl";
import { openWorkspace,storageRoot } from "@/db";
import * as s from "@/db/schema";
import { artifactPathPattern } from "./artifacts";
import { backupLimits,BackupError,checkBackupLimit } from "./backup-limits";

const restoreRoot = path.join(storageRoot,"restored");
const tables = {
  experiences:s.experiences,
  studyPlans:s.studyPlans,
  projects:s.projects, githubRepos:s.githubRepos, githubCommits:s.githubCommits,
  tasks:s.tasks, logs:s.projectLogs, experiments:s.experiments, artifacts:s.artifacts,
  skills:s.skills, projectSkills:s.projectSkills, notes:s.knowledgeNotes,
  knowledgeNoteSkills:s.knowledgeNoteSkills, inbox:s.inboxItems, noteEdits:s.noteEdits, reviews:s.weeklyReviews, milestones:s.skillMilestones,
};
type TableKey = keyof typeof tables;
type Row = Record<string,unknown>;
const tableKeys = Object.keys(tables) as TableKey[];

function invalid(message: string):never { throw new BackupError(message); }
function isRecord(value:unknown):value is Row {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
async function readEntry(zip:ZipFile,entry:Entry,maximum:number) {
  if (entry.uncompressedSize > maximum) invalid("备份中的单个文件超过大小上限。");
  const stream = await zip.openReadStreamPromise(entry);
  const chunks:Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const bytes = Buffer.concat(chunks);
  if (crc32(bytes) !== entry.crc32) invalid("备份有文件校验失败，请重新导出。");
  return bytes;
}

async function inspectBackup(zip:ZipFile) {
  checkBackupLimit("entries",zip.entryCount);
  const entries = new Map<string,Entry>();
  let total = 0;
  for await (const entry of zip.eachEntry()) {
    total += entry.uncompressedSize;
    checkBackupLimit("expanded",total);
    if (entry.fileName.endsWith("/")) continue;
    if (entries.has(entry.fileName)) invalid("备份中存在重名文件。");
    entries.set(entry.fileName,entry);
  }
  const manifest = entries.get("data.json");
  if (!manifest) invalid("缺少 data.json，请选择 UniOS 导出的 ZIP。");
  let data:unknown;
  checkBackupLimit("manifest",manifest.uncompressedSize);
  try { data = JSON.parse((await readEntry(zip,manifest,backupLimits.manifest)).toString("utf8")); }
  catch (error) { if (error instanceof BackupError) throw error; invalid("无法读取备份的数据清单。"); }
  if (!isRecord(data) || (data.formatVersion!==1 && data.formatVersion!==2 && data.formatVersion!==3 && data.formatVersion!==4 && data.formatVersion!==5 && data.formatVersion!==6)) invalid("备份版本不受支持。");

  const records = new Map<TableKey,{columns:string[];rows:(string|number|null)[][]}>();
  for (const key of tableKeys) {
    const absentInOlderFormat = (key==="milestones" && data.formatVersion<3) || (key==="noteEdits" && data.formatVersion<4) || (key==="studyPlans" && data.formatVersion<5) || (key==="experiences" && data.formatVersion<6);
    const rows = absentInOlderFormat && !Object.hasOwn(data,key) ? [] : data[key];
    if (!Array.isArray(rows) || rows.some(row=>!isRecord(row))) invalid("备份缺少有效数据表："+key);
    const columns = Object.entries(getTableColumns(tables[key]));
    const values = rows.map((row:Row) => columns.map(([property,column]) => {
      const value = Object.hasOwn(row,property) ? row[property] : null;
      if (value == null && !column.notNull) return null;
      if (column.dataType==="boolean" && typeof value==="boolean") return Number(value);
      if (column.dataType==="number" && typeof value==="number" && Number.isSafeInteger(value)) return value;
      if (column.dataType==="string" && typeof value==="string" && (!column.enumValues?.length || column.enumValues.includes(value))) return value;
      return invalid("备份中的字段不符合格式："+key+"."+property);
    }));
    records.set(key,{columns:columns.map(([,column])=>column.name),rows:values});
  }

  const files = new Map<string,Entry>();
  let missing = 0;
  for (const row of data.artifacts as Row[]) {
    if (row.filePath == null) continue;
    if (typeof row.filePath!=="string" || !artifactPathPattern.test(row.filePath) || !row.filePath.startsWith(row.projectId+"/")) invalid("备份中存在无效的附件路径。");
    const relative = row.filePath;
    const entry = entries.get("artifacts/"+relative);
    if (!entry) { missing++; continue; }
    checkBackupLimit("attachment",entry.uncompressedSize);
    if (files.has(relative)) invalid("备份中有重复的附件路径。");
    files.set(relative,entry);
  }
  const summary = {
    projects:records.get("projects")!.rows.length, notes:records.get("notes")!.rows.length,
    tasks:records.get("tasks")!.rows.length, reviews:records.get("reviews")!.rows.length, milestones:records.get("milestones")!.rows.length,
    attachments:files.size+missing, missing,
  };
  return {summary,files,records};
}

export async function restoreBackup(bytes:Buffer,commit:boolean) {
  checkBackupLimit("compressed",bytes.length);
  const zip = await fromBufferPromise(bytes,{strictFileNames:true,validateEntrySizes:true});
  let staging:string|undefined;
  try {
    const {summary,files,records} = await inspectBackup(zip);
    if (!commit) return {summary};
    if (summary.missing) invalid("备份缺少 "+summary.missing+" 个附件。请确认原件后重新导出。");

    await mkdir(restoreRoot,{recursive:true});
    staging = await mkdtemp(path.join(restoreRoot,".pending-"));
    const sqlite = openWorkspace(staging);
    try {
      try {
        sqlite.transaction(() => {
          sqlite.pragma("defer_foreign_keys = ON");
          for (const [key,{columns,rows}] of records) {
            const statement = sqlite.prepare('INSERT INTO "'+getTableName(tables[key])+'" ("'+columns.join('","')+'") VALUES ('+columns.map(()=>"?").join(",")+")");
            for (const row of rows) statement.run(...row);
          }
          sqlite.exec(`UPDATE projects SET last_activity_at = (
            SELECT MAX(n.updated_at) FROM knowledge_notes n WHERE n.project_id = projects.id
          ) WHERE EXISTS (SELECT 1 FROM knowledge_notes n WHERE n.project_id = projects.id
            AND julianday(n.updated_at) > julianday(COALESCE(projects.last_activity_at, projects.created_at)))`);
          const brokenReferences = sqlite.pragma("foreign_key_check") as unknown[];
          if (brokenReferences.length) invalid("备份包含失效的数据关联。");
        }).immediate();
      } catch (error) {
        if (error instanceof BackupError) throw error;
        if (error instanceof Error && "code" in error && String(error.code).startsWith("SQLITE_CONSTRAINT")) invalid("备份包含重复记录或失效的数据关联。");
        throw error;
      }
    } finally { sqlite.close(); }

    for (const [relative,entry] of files) {
      const target = path.join(staging,"artifacts",...relative.split("/"));
      await mkdir(path.dirname(target),{recursive:true});
      await writeFile(target,await readEntry(zip,entry,backupLimits.attachment),{flag:"wx"});
    }

    const directory = path.join(restoreRoot,"workspace-"+crypto.randomUUID());
    await rename(staging,directory);
    staging = undefined;
    return {summary,directory};
  } finally {
    zip.close();
    if (staging && path.dirname(path.resolve(staging)) === restoreRoot && path.basename(staging).startsWith(".pending-")) {
      await rm(staging,{recursive:true,force:true}).catch(()=>{});
    }
  }
}

export async function restoredWorkspaces() {
  try {
    return (await readdir(restoreRoot,{withFileTypes:true}))
      .filter(item=>item.isDirectory() && /^workspace-[a-f\d-]{36}$/.test(item.name))
      .map(item=>path.join(restoreRoot,item.name));
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code==="ENOENT") return [];
    throw error;
  }
}
