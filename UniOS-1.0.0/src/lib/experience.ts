import {z} from "zod";
import {validDate} from "./utils";

export const textBudget=60000;
export const supported=/\.(md|markdown|txt|csv|tsv|log|js|jsx|ts|tsx|py|rs|go|java|c|cpp|h|sql|pdf|docx|pptx)$/i;
export function eligibleFile(path:string) {
  return supported.test(path) && !path.split("/").some(part=>part.startsWith(".") || ["node_modules","dist","storage","build","vendor"].includes(part));
}
export const materialSchema=z.object({
  path:z.string().min(1).max(700),hash:z.string().regex(/^[a-f0-9]{64}$/),
  blocks:z.array(z.object({location:z.string().max(100),text:z.string().min(1).max(textBudget)})).min(1).max(500),
});
export type Material=z.infer<typeof materialSchema>;
export const analysisSchema=z.object({
  projectId:z.string().min(1).max(160),materials:z.array(materialSchema).min(1).max(40),
}).refine(data=>data.materials.reduce((sum,file)=>sum+file.blocks.reduce((n,b)=>n+b.text.length,0),0)<=textBudget);
export const proposalSchema=z.object({
  date:z.string().refine(day=>day==="" || validDate(day)),title:z.string().trim().min(1).max(160),
  summary:z.string().trim().min(1).max(3000),
  refs:z.array(z.object({file:z.number().int().nonnegative(),block:z.number().int().nonnegative(),quote:z.string().trim().min(1).max(600)})).min(1).max(12),
});
export type Proposal=z.infer<typeof proposalSchema>;
export const evidenceSchema=z.object({path:z.string().min(1).max(700),hash:materialSchema.shape.hash,location:z.string().max(100),quote:z.string().min(1).max(600)});
export type Evidence=z.infer<typeof evidenceSchema>;
export function evidenceFor(proposal:Proposal,materials:Material[]):Evidence[] {
  return proposal.refs.map(ref=>{
    const file=materials[ref.file],block=file?.blocks[ref.block];
    if(!block || !block.text.includes(ref.quote)) throw new Error("来源引文与所选原文不符，请重新生成。");
    return {path:file.path,hash:file.hash,location:block.location,quote:ref.quote};
  });
}
export function evidencedDate(proposal:Proposal,materials:Material[]) {
  if(!validDate(proposal.date)) return "";
  const [year,month,day]=proposal.date.split("-").map(Number);
  const pattern=new RegExp("(?<![0-9])"+year+"(?:[-/.年])0?"+month+"(?:[-/.月])0?"+day+"(?![0-9])");
  return proposal.refs.some(ref=>pattern.test(materials[ref.file]?.blocks[ref.block]?.text ?? "")) ? proposal.date : "";
}
export const confirmedSchema=z.object({
  id:z.string().min(1).max(160),date:z.string().refine(validDate),title:proposalSchema.shape.title,summary:proposalSchema.shape.summary,
  role:z.string().max(1000),career:z.boolean(),evidence:z.array(evidenceSchema).min(1).max(24),
  previous:z.string().max(100).optional(),
});
export type Confirmed=z.infer<typeof confirmedSchema>;
export type StoredEvent=Confirmed & {previous:string};
export async function fileHash(data:ArrayBuffer) {
  const hash=await crypto.subtle.digest("SHA-256",data);
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("");
}
