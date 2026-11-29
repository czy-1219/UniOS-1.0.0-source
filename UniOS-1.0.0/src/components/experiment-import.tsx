"use client";

import { useState } from "react";
import { importExperiments } from "@/actions/mutations";
import { FormDialog } from "./form-dialog";

export function ExperimentImport({projectId}: {projectId:string}) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [count,setCount] = useState(0);

  return <FormDialog title="粘贴 CSV 批量导入" trigger="粘贴 CSV 批量导入">
    <form className="flow" onSubmit={async event => {
      event.preventDefault();
      const form = event.currentTarget;
      setBusy(true);
      setError("");
      setCount(0);
      try {
        const result = await importExperiments(projectId,new FormData(form));
        if (result.error) setError(result.error);
        else if (result.count) {
          setCount(result.count);
          form.reset();
        }
      } catch {
        setError("导入失败，请重试。");
      } finally {
        setBusy(false);
      }
    }}>
      <label className="field">CSV 文本<textarea name="csv" rows={6} required placeholder={"name,Recall@10,latency_ms,baseline\nBM25,0.71,12.8,true"}/></label>
      <p className="subtle">第一列为实验名称。可选列为 hypothesis、status、conclusion、baseline，其余列作为指标。</p>
      {error && <p role="alert">{error}</p>}
      {count > 0 && <p role="status">已导入 {count} 条实验。</p>}
      <div><button className="button default" disabled={busy}>{busy ? "正在导入…" : "导入实验"}</button></div>
    </form>
  </FormDialog>;
}
