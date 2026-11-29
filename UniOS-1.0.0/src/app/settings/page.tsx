import { Archive, CheckCircle2, GitBranch, Sparkles } from "lucide-react";
import { aiEnabled } from "@/lib/ai";
import { Heading, PanelHeading } from "@/components/workbench";
import { RestorePanel } from "@/components/restore-panel";
import { ExportButton } from "@/components/export-button";
import { restoredWorkspaces } from "@/lib/restore";
import { storageRoot } from "@/db";
import { workspaceTimeZone } from "@/lib/utils";

export default async function Settings() {
  const directories = await restoredWorkspaces();
  const portable = process.env.UNIOS_PORTABLE==="1";
  const integrations = [{title:"GitHub",Icon:GitBranch,ready:!!process.env.GITHUB_TOKEN?.trim(),fallback:"公开仓库可用",description:"公开仓库可直接同步。私有仓库需要配置有读取权限的 GITHUB_TOKEN。"},
    {title:"AI 服务",Icon:Sparkles,ready:aiEnabled(),fallback:"待配置",description:"配置 LLM_API_KEY 和 LLM_MODEL。使用兼容服务时填写 LLM_BASE_URL。"}];
  return <>
    <Heading title="设置" description="检查服务配置和导出本地数据。"/>
    <section className="card flow"><PanelHeading title="本机工作区"/>
      <dl className="flow">
        <div><dt className="subtle">数据目录</dt><dd className="break-all">{storageRoot}</dd></div>
        <div><dt className="subtle">日历与复盘时区</dt><dd>{workspaceTimeZone}</dd></div>
      </dl>
    </section>
    <section className="card flow"><PanelHeading title="集成配置" description={portable ? "在数据目录的 .env.local 中填写配置并重启应用。" : "在项目根目录的 .env.local 中填写配置并重启应用。"}/>
      {integrations.map(({title,Icon,ready,fallback,description})=><div className="record-row" key={title}><span className="tile-icon blue"><Icon size={18}/></span><div><strong>{title}</strong><small>{description}</small></div><span className={"badge "+(ready ? "green" : "")}>{ready && <CheckCircle2 size={13}/>} {ready ? "已配置" : fallback}</span></div>)}
    </section>
    <section className="card flow"><PanelHeading title="数据导出" description="将项目、笔记、复盘与附件打包为可恢复的 ZIP。"/><div className="record-row"><span className="tile-icon purple"><Archive size={18}/></span><div><strong>UniOS 工作空间</strong><small>JSON、Markdown 和本地附件</small></div></div><ExportButton/></section>
    <section className="card flow"><PanelHeading title="备份恢复" description="先核对备份内容，再恢复到独立目录。当前工作区可继续使用。"/><RestorePanel directories={directories} portable={portable}/></section>
  </>;
}
