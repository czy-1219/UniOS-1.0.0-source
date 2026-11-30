"use client";
import {useState} from "react";
import {projectTypes} from "@/lib/utils";

const examples = [
  {name:"论文组会",type:"research",title:"准备论文组会",goal:"完成一次 8 分钟的论文汇报",skill:"能解释对照实验的结论适用于哪些数据",proof:"用一张自己重画的对比图和两句话说明结论及局限。"},
  {name:"课程作业",type:"general",title:"完成课程报告",goal:"提交一份包含分析和结论的课程报告",skill:"能用数据回答一个具体问题",proof:"给出一张结果图，说明它如何支持报告的结论。"},
  {name:"个人开发",type:"general",title:"开发个人工具",goal:"交付一个可以实际使用的小工具",skill:"能独立验证核心功能",proof:"用一组典型输入演示功能，记录预期结果与实际结果。"},
];

export function NewProjectFields() {
  const [template,setTemplate] = useState("");
  const example = examples.find(item=>item.name===template);
  return <>
    <label className="field">起步模板<select value={template} onChange={event=>setTemplate(event.target.value)}>
      <option value="">空白项目</option>{examples.map(item=><option key={item.name}>{item.name}</option>)}
    </select></label>
    <div className="fields" key={template}>
      <label className="field">项目名称<input name="title" required maxLength={160} defaultValue={example?.title}/></label>
      <label className="field">项目类型<select name="type" defaultValue={example?.type ?? "general"}>{Object.entries(projectTypes).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label>
      <label className="field full">你想完成什么？<textarea name="goal" rows={2} defaultValue={example?.goal}/></label>
      {example && <>
        <label className="field full">学习目标<input name="learningGoal" maxLength={500} defaultValue={example.skill}/></label>
        <label className="field full">第一个里程碑<input name="milestoneTitle" maxLength={160} defaultValue={example.skill}/></label>
        <label className="field full">怎样证明自己做到了？<textarea name="criteria" maxLength={1200} defaultValue={example.proof}/></label>
      </>}
      {!example && <details className="full"><summary>添加学习目标</summary><label className="field">学习目标<input name="learningGoal" maxLength={500}/></label></details>}
    </div>
  </>;
}
