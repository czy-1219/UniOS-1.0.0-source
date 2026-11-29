import assert from "node:assert/strict";
import {mkdtempSync} from "node:fs";
import {mkdir,truncate,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {test} from "node:test";
import {backupLimits,checkBackupLimit} from "../src/lib/backup-limits";

test("limits accept the boundary and reject the next byte", ()=>{
  for (const key of Object.keys(backupLimits) as (keyof typeof backupLimits)[]) {
    assert.doesNotThrow(()=>checkBackupLimit(key,backupLimits[key]));
    assert.throws(()=>checkBackupLimit(key,backupLimits[key]+1),{status:413});
  }
});

test("only complete backups within the import limits are downloadable", async (t)=>{
  process.env.UNIOS_STORAGE_DIR=mkdtempSync(path.join(tmpdir(),"unios-backup-test-"));
  const {artifactRoot,sqlite} = await import("../src/db");
  const {GET} = await import("../src/app/api/export/route");
  const {restoreBackup} = await import("../src/lib/restore");
  t.after(()=>sqlite.close());

  const original = Buffer.from("example evidence");
  const relative = "project/01234567-89ab-cdef-0123-456789abcdef.txt";
  const filename = path.join(artifactRoot,...relative.split("/"));
  sqlite.prepare("INSERT INTO projects (id,title) VALUES (?,?)").run("project","Test project");
  sqlite.prepare("INSERT INTO artifacts (id,project_id,title,file_path) VALUES (?,?,?,?)").run("a","project","Test attachment",relative);
  const missing = await GET();
  assert.equal(missing.status,400);
  assert.match((await missing.json()).error,/Test attachment/);
  await mkdir(path.dirname(filename),{recursive:true});
  await writeFile(filename,original);
  await truncate(filename,backupLimits.attachment+1);
  assert.equal((await GET()).status,413);
  await writeFile(filename,original);
  const ok = await GET();
  assert.equal(ok.status,200);
  const buffer = Buffer.from(await ok.arrayBuffer());
  const {compressed,expanded} = backupLimits;
  try {
    backupLimits.compressed = 64;
    assert.equal((await GET()).status,413);
    await assert.rejects(restoreBackup(buffer,false),{status:413});
    backupLimits.compressed = compressed;
    backupLimits.expanded = 64;
    assert.equal((await GET()).status,413);
    await assert.rejects(restoreBackup(buffer,false),{status:413});
  } finally {
    backupLimits.compressed = compressed;
    backupLimits.expanded = expanded;
  }
  const preview = await restoreBackup(buffer,false);
  assert.equal(preview.summary.attachments,1);
  assert.equal(preview.summary.missing,0);
  const restored = await restoreBackup(buffer,true);
  assert.ok(restored.directory);
  const {readFile} = await import("node:fs/promises");
  assert.deepEqual(await readFile(path.join(restored.directory,"artifacts",...relative.split("/"))),original);
});
