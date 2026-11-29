import { createHash } from "node:crypto";
import { mkdir,readFile,writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";
import { sourceFiles } from "./source-files.mjs";

const root = fileURLToPath(new URL("../",import.meta.url));
const manifest = JSON.parse(await readFile(path.join(root,"package.json"),"utf8"));
const name = "UniOS-"+manifest.version;
const output = path.join(root,"dist");
const zip = new JSZip();
for (const file of sourceFiles(root)) {
  zip.file(name+"/"+file,await readFile(path.join(root,file)));
}
await mkdir(output,{recursive:true});
const archive = name+"-source.zip";
const bytes = await zip.generateAsync({type:"nodebuffer",compression:"DEFLATE"});
await writeFile(path.join(output,archive),bytes);
await writeFile(path.join(output,archive+".sha256"),createHash("sha256").update(bytes).digest("hex")+"  "+archive+"\n");
console.log(path.join(output,archive));
