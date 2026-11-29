import type { artifacts, knowledgeNotes } from "@/db/schema";
import { savePaper } from "@/actions/mutations";
import { webUrl } from "@/lib/utils";
import { ExternalLink } from "lucide-react";
import { Markdown } from "./markdown";
import { Field, PanelHeading } from "./workbench";
import { Upload } from "./upload";

type Paper = typeof knowledgeNotes.$inferSelect;

type Pdf = Pick<typeof artifacts.$inferSelect,"id"|"title"|"filePath">;
function PaperForm({projectId,paper,pdfs}: {projectId:string;paper?:Paper;pdfs:Pdf[]}) {
  return <form className="flow" action={savePaper.bind(null,projectId,paper?.id ?? null)}>
    <div className="fields">
      <Field label="文献标题"><input name="title" required maxLength={240} defaultValue={paper?.title}/></Field>
      <Field label="来源链接"><input name="url" type="url" defaultValue={paper?.sourceUrl ?? ""} placeholder="https://doi.org/…"/></Field>
      <Field label="关联项目中的 PDF" full><select name="pdf" defaultValue={paper?.pdfArtifactId ?? ""}><option value="">无</option>{pdfs.map(pdf => <option key={pdf.id} value={pdf.id}>{pdf.title}</option>)}</select></Field>
      <Field label="核心方法与启发（Markdown）" full><textarea name="content" rows={7} defaultValue={paper?.contentMd ?? "## 核心方法\n\n\n## 启发\n"}/></Field>
    </div>
    <div><button className="button default">保存文献</button></div>
  </form>;
}

export function LiteraturePanel({projectId,papers,pdfs}: {projectId:string;papers:Paper[];pdfs:Pdf[]}) {
  return <section className="flow">
    <PanelHeading title="文献卡片"/>
    <details className="card"><summary>新建文献</summary><PaperForm projectId={projectId} pdfs={pdfs}/></details>
    {papers.map(paper => {
      const source = webUrl(paper.sourceUrl);
      const pdf = pdfs.find(item => item.id === paper.pdfArtifactId);
      const file = pdf?.filePath ? "/api/artifacts/"+pdf.filePath.split("/").map(encodeURIComponent).join("/") : null;
      return <article className="card flow" key={paper.id}>
        <div className="inline between"><h3>{paper.title}</h3>{source && <a className="text-link" target="_blank" rel="noreferrer" href={source}>来源链接 <ExternalLink size={14}/></a>}</div>
        {paper.contentMd && <Markdown content={paper.contentMd}/>}
        {file && <div className="inline"><span className="badge">PDF · {pdf?.title}</span><a className="text-link" href={file} target="_blank" rel="noreferrer">打开 PDF <ExternalLink size={14}/></a><a className="text-link" href={file+"?download=1"}>下载 PDF</a></div>}
        <Upload projectId={projectId} paperId={paper.id}/>
        <details><summary>编辑文献</summary><PaperForm key={paper.updatedAt} projectId={projectId} paper={paper} pdfs={pdfs}/></details>
      </article>;
    })}
    {!papers.length && <div className="card empty">暂无文献。</div>}
  </section>;
}
