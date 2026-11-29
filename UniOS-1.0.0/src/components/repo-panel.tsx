"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { bindRepo } from "@/actions/mutations";
import { RequestButton } from "./request-button";

export function RepoBind({projectId}: {projectId:string}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  return <>
    <div><button type="button" className="button secondary" onClick={() => dialog.current?.showModal()}>绑定仓库</button></div>
    <dialog ref={dialog} className="capture card" aria-labelledby="repo-bind-title">
      <form className="flow" onSubmit={async event => {
        event.preventDefault();
        const form = event.currentTarget;
        setBusy(true);
        setError("");
        try {
          await bindRepo(projectId,new FormData(form));
          form.reset();
          dialog.current?.close();
        } catch {
          setError("绑定失败，请检查仓库地址后重试。");
        } finally {
          setBusy(false);
        }
      }}>
        <h2 id="repo-bind-title">绑定 GitHub 仓库</h2>
        <label className="field">仓库地址<input name="repo" placeholder="owner/repo" required maxLength={200}/></label>
        {error && <p role="alert">{error}</p>}
        <div className="inline"><button className="button default" disabled={busy}>{busy ? "绑定中…" : "绑定"}</button><button type="button" className="button secondary" onClick={() => dialog.current?.close()}>取消</button></div>
      </form>
    </dialog>
  </>;
}

export function RepoSync({projectId,automatic,canSync}: {projectId:string;automatic:boolean;canSync:boolean}) {
  const router = useRouter();
  useEffect(() => {
    if (!automatic || !canSync) return;
    let disposed = false;
    fetch("/api/github/sync",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({projectId,automatic:true})})
      .then(response => {
        if (response.ok && !disposed) router.refresh();
      }).catch(() => {});
    return () => { disposed = true; };
  },[automatic,canSync,projectId,router]);
  return <div className="inline">
    <RequestButton label="立即同步" endpoint="/api/github/sync" disabled={!canSync} data={{projectId}}/>
    {canSync && <RequestButton label="补查历史提交" endpoint="/api/github/sync" data={{projectId,fullHistory:true}}/>}
  </div>;
}
