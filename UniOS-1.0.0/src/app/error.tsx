"use client";
import Link from "next/link";
export default function ErrorPage({reset}: {reset:()=>void}) {
  return <div className="card flow"><h2>操作未完成</h2><p className="subtle">请检查输入后重试。</p><div className="inline"><button className="button default" onClick={reset}>重试</button><Link className="text-link" href="/">返回工作台</Link></div></div>;
}
