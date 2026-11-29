"use client";

import { useEffect, useId, useRef } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";

export function FormDialog({ title, trigger, dismissHref, children }: {
  title: string; trigger?: string; dismissHref?: string; children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const router = useRouter();

  useEffect(() => {
    if (dismissHref && !dialog.current?.open) dialog.current?.showModal();
  }, [dismissHref]);

  return <>
    {trigger && <button type="button" className="button secondary" onClick={() => dialog.current?.showModal()}>{trigger}</button>}
    <dialog ref={dialog} className="capture card form-dialog" aria-labelledby={titleId} onClose={() => {
      if (dismissHref) router.replace(dismissHref, { scroll:false });
    }}>
      <div className="flow">
        <div className="section-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon-button" aria-label="关闭" onClick={() => dialog.current?.close()}><X size={18}/></button>
        </div>
        {children}
      </div>
    </dialog>
  </>;
}
