import assert from "node:assert/strict";
import {test} from "node:test";
import {analysisSchema,eligibleFile,evidencedDate,evidenceFor,type Material} from "../src/lib/experience";
test("experience citations reference the exact selected block",()=>{
  const materials:Material[]=[{path:"报告.md",hash:"a".repeat(64),blocks:[{location:"第 1 行",text:"两轮对照后改用本地索引。"}]}];
  const draft={date:"",title:"迭代",summary:"改用本地索引",refs:[{file:0,block:0,quote:"改用本地索引"}]};
  assert.equal(evidenceFor(draft,materials)[0].location,"第 1 行");
  assert.throws(()=>evidenceFor({...draft,refs:[{file:0,block:0,quote:"准确率翻倍"}]},materials));
  assert.throws(()=>evidenceFor({...draft,refs:[{file:1,block:0,quote:"改用本地索引"}]},materials));
  assert.equal(evidencedDate({...draft,date:"2025-01-01"},materials),"");
  assert.ok(analysisSchema.safeParse({projectId:"project",materials}).success);
  assert.equal(eligibleFile("材料/.git/config.txt"),false);
  assert.equal(eligibleFile("材料/报告.pdf"),true);
});
