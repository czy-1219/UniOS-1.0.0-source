"use client";

import {useEffect,useRef,useState,type FormEvent} from "react";

type Fields = Record<string,string[]>;

function readFields(form:HTMLFormElement) {
  const fields:Fields = Object.create(null);
  for (const [name,value] of new FormData(form)) {
    if (typeof value === "string") (fields[name] ??= []).push(value);
  }
  return fields;
}

function restoreFields(form:HTMLFormElement, fields:Fields) {
  for (const control of form.elements) {
    if (!(control instanceof HTMLInputElement || control instanceof HTMLSelectElement || control instanceof HTMLTextAreaElement)) continue;
    if (!Object.hasOwn(fields,control.name)) continue;
    const values = fields[control.name];
    if (!Array.isArray(values) || !values.every(value=>typeof value==="string")) continue;
    if (control instanceof HTMLInputElement && ["checkbox","radio"].includes(control.type)) {
      control.checked = values.includes(control.value);
    } else if (control instanceof HTMLSelectElement) {
      if (Array.from(control.options).some(option=>option.value===values[0])) control.value = values[0];
    } else if (!(control instanceof HTMLInputElement && control.type==="file")) {
      control.value = values[0] ?? "";
    }
  }
}

export function useDraftForm<T>(draftKey:string,action:(data:FormData)=>Promise<T>,onSaved?:(result:T)=>void) {
  const ref = useRef<HTMLFormElement>(null);
  const baseline = useRef<Fields | null>(null);
  const busy = useRef(false);
  const [pending,setPending] = useState(false);
  const [status,setStatus] = useState("");
  const [error,setError] = useState("");
  const [content,setContent] = useState<string>();

  useEffect(()=>{
    const form = ref.current;
    if (!form || baseline.current) return;
    baseline.current = readFields(form);
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) {
        restoreFields(form,JSON.parse(saved));
        setStatus("已恢复本机草稿");
      }
    } catch {
      setStatus("无法读取本机草稿，请手动保存。");
    }
    setContent(String(new FormData(form).get("content") ?? ""));
  },[draftKey]);

  function capture() {
    const form = ref.current;
    if (!form || !baseline.current) return;
    const current = readFields(form);
    setContent(current.content?.[0] ?? "");
    const names = new Set([...Object.keys(baseline.current),...Object.keys(current)]);
    const changes = Object.fromEntries([...names].flatMap(name=>{
      const values = current[name] ?? [];
      return JSON.stringify(values) === JSON.stringify(baseline.current?.[name] ?? []) ? [] : [[name,values]];
    }));
    try {
      if (Object.keys(changes).length) {
        localStorage.setItem(draftKey,JSON.stringify(changes));
        setStatus("草稿已保存到此浏览器");
      } else {
        localStorage.removeItem(draftKey);
        setStatus("");
      }
    } catch {
      setStatus("草稿自动保存失败，请手动保存。");
    }
  }

  function replaceContent(text:string) {
    if (busy.current) return;
    const control = ref.current?.elements.namedItem("content");
    if (!(control instanceof HTMLTextAreaElement)) return;
    control.value = text;
    capture();
  }

  async function onSubmit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const submitted = readFields(form);
    let storedAtSubmit:string|null|undefined;
    try { storedAtSubmit = localStorage.getItem(draftKey); }
    catch {}
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const result = await action(data);
      baseline.current = submitted;
      try {
        if (storedAtSubmit !== undefined && localStorage.getItem(draftKey)===storedAtSubmit) {
          localStorage.removeItem(draftKey);
        }
      } catch {}
      if (ref.current===form) {
        setStatus("已保存");
        onSaved?.(result);
      }
    } catch {
      setError("保存失败，草稿仍保留在编辑区，请重试。");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return {formProps:{ref,onChange:capture,onSubmit,inert:pending,"aria-busy":pending},pending,status,error,content,replaceContent};
}
