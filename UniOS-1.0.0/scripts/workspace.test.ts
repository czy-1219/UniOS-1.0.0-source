import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp,mkdir,readFile,rm,writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import JSZip from "jszip";

test("完整恢复数据库和附件，拒绝缺失附件的备份",async t=>{
  const root=await mkdtemp(join(tmpdir(),"unios-test-"));
  process.env.UNIOS_STORAGE_DIR=root;
  const {db,sqlite,openWorkspace,artifactRoot}=await import("../src/db");
  t.after(async()=>{
    sqlite.close();
    await rm(root,{recursive:true,force:true});
  });
  const {projects,tasks,artifacts}=await import("../src/db/schema");
  const {exportArchive}=await import("../src/lib/export");
  const {restoreBackup,restoredWorkspaces}=await import("../src/lib/restore");
  const {projectPulse}=await import("../src/lib/pulse");
  const project=db.insert(projects).values({id:"p",title:"实验"}).returning().get();
  db.insert(tasks).values({id:"t",title:"测量",projectId:"p"}).run();
  const filePath="p/"+crypto.randomUUID()+".txt";
  await mkdir(join(artifactRoot,"p"));
  await writeFile(join(artifactRoot,filePath),"结果");
  db.insert(artifacts).values({id:"a",projectId:"p",title:"报告",filePath}).run();
  const bytes=await exportArchive();
  const preview=await restoreBackup(bytes,false);
  assert.equal(preview.summary.attachments,1);
  assert.deepEqual(await restoredWorkspaces(),[]);
  const broken=await JSZip.loadAsync(bytes);
  broken.remove("artifacts/"+filePath);
  await assert.rejects(restoreBackup(await broken.generateAsync({type:"nodebuffer"}),true),/缺少/);
  assert.deepEqual(await restoredWorkspaces(),[]);
  const {directory}=await restoreBackup(bytes,true);
  assert.ok(directory);
  assert.notEqual(directory,root);
  const restored=openWorkspace(directory);
  try {
    assert.deepEqual(restored.prepare("select * from tasks").all(),sqlite.prepare("select * from tasks").all());
    assert.equal(await readFile(join(directory,"artifacts",filePath),"utf8"),"结果");
  } finally { restored.close(); }
  await t.test("停滞阈值与待归档优先级",()=>{
    const p={...project,lastActivityAt:"2026-01-01T00:00:00Z",stalledThresholdDays:5};
    const threshold=Date.parse("2026-01-06T00:00:00Z");
    assert.equal(projectPulse(p,1,0,threshold),"healthy");
    assert.equal(projectPulse(p,1,0,threshold+1),"stalled");
    assert.equal(projectPulse(p,1,1,threshold+1),"ready_to_archive");
  });
});
