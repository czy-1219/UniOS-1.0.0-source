import ReactMarkdown from "react-markdown";
import gfm from "remark-gfm";
import math from "remark-math";
import katex from "rehype-katex";
import highlight from "rehype-highlight";

export function Markdown({content}: {content:string}) {
  return <div className="markdown"><ReactMarkdown remarkPlugins={[gfm,math]} rehypePlugins={[katex,highlight]} components={{table:({node: _node,...props}) => <div className="table-wrap"><table {...props}/></div>}}>{content}</ReactMarkdown></div>;
}
