import {fileHash,type Material} from "./experience";

function paragraphs(text:string) {
  const lines=text.replaceAll("\r\n","\n").split("\n");
  const blocks:Material["blocks"]=[];
  for(let i=0;i<lines.length;i+=20){
    const value=lines.slice(i,i+20).join("\n").trim();
    if(value) blocks.push({location:"第 "+(i+1)+"–"+Math.min(i+20,lines.length)+" 行",text:value});
  }
  return blocks;
}
export async function extractMaterial(file:File):Promise<Material> {
  if(file.size>12*1024*1024) throw new Error("单个文件上限为 12 MB");
  const bytes=await file.arrayBuffer();
  let blocks:Material["blocks"]=[];
  if(/\.pdf$/i.test(file.name)){
    const pdfjs=await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc=new URL("pdfjs-dist/build/pdf.worker.min.mjs",import.meta.url).toString();
    const doc=await pdfjs.getDocument({data:new Uint8Array(bytes.slice(0)),isEvalSupported:false,useSystemFonts:true}).promise;
    try {
      for(let i=1;i<=doc.numPages;i++){
        const page=await doc.getPage(i);
        const content=await page.getTextContent();
        const text=content.items.flatMap(item=>"str" in item ? [item.str+(item.hasEOL?"\n":" ")] : []).join("").trim();
        if(text) blocks.push({location:"第 "+i+" 页",text});
        page.cleanup();
      }
    }finally{await doc.destroy();}
  }else if(/\.(docx|pptx)$/i.test(file.name)){
    const {default:JSZip}=await import("jszip");
    const zip=await JSZip.loadAsync(bytes);
    const slides=/\.pptx$/i.test(file.name);
    const entries=slides ? Object.keys(zip.files).filter(name=>/^ppt\/slides\/slide\d+\.xml$/.test(name)).sort((a,b)=>a.localeCompare(b,"en",{numeric:true})) : ["word/document.xml"];
    for(const [index,name] of entries.entries()){
      const xml=await zip.file(name)?.async("string");
      if(!xml) continue;
      const document=new DOMParser().parseFromString(xml,"application/xml");
      const text=Array.from(document.getElementsByTagNameNS("*","p"),p=>Array.from(p.getElementsByTagNameNS("*","t"),t=>t.textContent).join("")).join("\n").trim();
      if(text) blocks.push(...(slides ? [{location:"幻灯片 "+(index+1),text}] : paragraphs(text)));
    }
  }else blocks=paragraphs(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
  if(!blocks.length) throw new Error("没有可提取的正文（扫描件需先做 OCR）");
  return {path:file.webkitRelativePath.split("/").slice(1).join("/") || file.name,hash:await fileHash(bytes),blocks};
}
