import assert from "node:assert/strict";
import {mkdtempSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {test} from "node:test";
import JSZip from "jszip";

test("review keeps an earlier edit week and restored tasks retain capture details",async t=>{
  process.env.UNIOS_STORAGE_DIR=mkdtempSync(path.join(tmpdir(),"unios-learning-test-"));
  const {sqlite,openWorkspace}=await import("../src/db");
  const {collectReview,reviewPeriod}=await import("../src/lib/review");
  const {exportArchive}=await import("../src/lib/export");
  const {restoreBackup}=await import("../src/lib/restore");
  t.after(()=>sqlite.close());
  sqlite.exec(`
    INSERT INTO study_plans (id,start_month,years) VALUES (1,'2023-09',5);
    INSERT INTO projects (id,title,created_at) VALUES ('project','组会','2024-01-01T00:00:00Z');
    INSERT INTO experiences (id,project_id,event_date,title,summary,role,career,evidence_json,revision)
      VALUES ('event','project','2024-01-10','整理实验','完成资料核对','记录',1,'[]','rev1');
    INSERT INTO knowledge_notes (id,project_id,title,content_md,created_at,updated_at)
      VALUES ('paper','project','读论文','读书笔记','2024-01-02T12:00:00Z','2024-01-10T12:00:00Z');
    UPDATE knowledge_notes SET updated_at='2024-01-17T12:00:00Z' WHERE id='paper';
    INSERT INTO tasks (id,project_id,title,description) VALUES ('task','project','做对照','使用同一测试集');
    INSERT INTO inbox_items (id,content,converted_task_id) VALUES ('capture','做对照','task');
  `);
  assert.deepEqual(collectReview(reviewPeriod("2024-01-10")).notes.map(note=>note.title),["读论文"]);
  const cache = require("next/cache") as typeof import("next/cache");
  t.mock.method(cache,"revalidatePath",()=>{});
  const {createReviewAction,recordReviewResult} = await import("../src/actions/mutations");
  sqlite.prepare("INSERT INTO weekly_reviews (id,week_start,week_end,summary_md) VALUES (?,?,?,?)").run("review","2024-01-01","2024-01-07","找不到阅读入口");
  const form = new FormData();
  form.set("project","project");
  form.set("conclusion","找不到阅读入口");
  form.set("title","请同学试用阅读入口");
  await createReviewAction("2024-01-01",form);
  await createReviewAction("2024-01-01",form);
  const actions = sqlite.prepare("SELECT id,due_date FROM tasks WHERE review_week IS NOT NULL").all() as {id:string;due_date:string}[];
  assert.equal(actions.length,1);
  assert.equal(actions[0].due_date,"2024-01-14");
  form.set("result","两位同学都找到了");
  await assert.rejects(recordReviewResult(actions[0].id,"2024-01-01",form));
  await recordReviewResult(actions[0].id,"2024-01-08",form);
  const bytes=Buffer.from(await exportArchive());
  const result=await restoreBackup(bytes,true);
  assert.ok(result.directory);
  const copy=openWorkspace(result.directory);
  try {
    assert.deepEqual(copy.prepare("SELECT description FROM tasks WHERE id='task'").get(),{description:"使用同一测试集"});
    assert.equal(copy.prepare("SELECT review_result FROM tasks WHERE review_result_week=?").pluck().get("2024-01-08"),"两位同学都找到了");
    assert.equal(copy.prepare("SELECT title FROM experiences").pluck().get(),"整理实验");
    assert.deepEqual(copy.prepare("SELECT start_month,years FROM study_plans").get(),{start_month:"2023-09",years:5});
    assert.equal(copy.prepare("SELECT count(*) FROM note_edits").pluck().get(),1);
    copy.prepare("DELETE FROM tasks WHERE id='task'").run();
    assert.equal(copy.prepare("SELECT converted_task_id FROM inbox_items").pluck().get(),null);
  } finally {copy.close();}

  const zip=await JSZip.loadAsync(bytes);
  const legacy=JSON.parse(await zip.file("data.json")!.async("string"));
  legacy.formatVersion=3;
  delete legacy.noteEdits;
  delete legacy.studyPlans;
  delete legacy.experiences;
  delete legacy.tasks[0].description;
  delete legacy.inbox[0].convertedTaskId;
  zip.file("data.json",JSON.stringify(legacy));
  const older=await restoreBackup(await zip.generateAsync({type:"nodebuffer"}),true);
  assert.ok(older.directory);
  const restored=openWorkspace(older.directory);
  try {
    assert.equal(restored.prepare("SELECT last_activity_at FROM projects").pluck().get(),"2024-01-17T12:00:00Z");
  } finally {restored.close();}
});
