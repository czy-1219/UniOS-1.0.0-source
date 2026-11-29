import { createHash } from "node:crypto";
import { mkdir,readFile,readdir,writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";
import { runNode } from "./launch-runtime.mjs";

const root = fileURLToPath(new URL("../",import.meta.url));
const manifest = JSON.parse(await readFile(path.join(root,"package.json"),"utf8"));
const name = "UniOS-"+manifest.version+"-windows-x64";
const output = path.join(root,"dist");
const buildFolder = ".next-portable";
const release = "node-v24.22.3-win-x64";
const nodeHash = "e612af99f626ab415ea225af6bce5c971feb448cb5cae250bb1c3fa50c5f7d9f";
const hash = bytes=>createHash("sha256").update(bytes).digest("hex");

async function runtime() {
  const cache = path.join(output,".cache",release+".zip");
  let bytes = await readFile(cache).catch(error=>{
    if (error.code==="ENOENT") return null;
    throw error;
  });
  if (!bytes || hash(bytes)!==nodeHash) {
    console.log("正在下载官方 Node.js Windows x64 运行环境。");
    const url = "https://nodejs.org/dist/v24.22.3/"+release+".zip";
    const response = await fetch(url,{signal:AbortSignal.timeout(120000)});
    if (!response.ok) throw new Error("Node.js 下载失败（HTTP "+response.status+"）。");
    bytes = Buffer.from(await response.arrayBuffer());
    if (hash(bytes)!==nodeHash) throw new Error("Node.js 官方压缩包校验失败。");
    await mkdir(path.dirname(cache),{recursive:true});
    await writeFile(cache,bytes);
  }
  return JSZip.loadAsync(bytes);
}

async function listFiles(directory,prefix="") {
  const items = await readdir(directory,{withFileTypes:true});
  const files = [];
  for(const item of items.sort((a,b)=>a.name.localeCompare(b.name))) {
    if (/^(?:\.env(?:\.|$)|\.git$|\.cache$|\.bin$)/i.test(item.name)) continue;
    const name = prefix+item.name;
    if (item.isDirectory()) files.push(...await listFiles(path.join(directory,item.name),name+"/"));
    else if (item.isFile()) files.push(name);
  }
  return files;
}

async function main() {
  if (process.platform!=="win32" || process.arch!=="x64") throw new Error("请使用 Windows x64 Node.js 构建便携包，以打包正确架构的 SQLite 原生模块。");
  if (!process.versions.node.startsWith("24.")) throw new Error("请使用 Node.js 24 构建 Windows 便携包。");
  const next = path.join(root,"node_modules","next","dist","bin","next");
  await runNode(root,next,["build"],{...process.env,UNIOS_NEXT_DIR:buildFolder,UNIOS_PORTABLE_BUILD:"1",NEXT_TELEMETRY_DISABLED:"1"});
  const standalone = path.join(root,buildFolder,"standalone");
  const zip = new JSZip();
  const add = (name,bytes)=>zip.file(name,bytes,{createFolders:false});
  const copy = async (from,to)=>add(to,await readFile(from));
  const appendDirectory = async (from,to,files) => {
    for(const file of files ?? await listFiles(from)) await copy(path.join(from,file),to+"/"+file);
  };

  await copy(path.join(standalone,"server.js"),"app/server.js");
  await copy(path.join(standalone,"package.json"),"app/package.json");
  const deps = path.join(standalone,"node_modules");
  const native = "better-sqlite3/prebuilds/win32-x64.node";
  const modules = (await listFiles(deps)).filter(file=>!file.startsWith("better-sqlite3/prebuilds/") || file===native);
  if (!modules.includes(native)) throw new Error("构建产物缺少 Windows x64 SQLite 原生模块。");
  await appendDirectory(deps,"app/node_modules",modules);
  // Keep the notices of dependencies included by Next.js output tracing.
  for (const module of modules.filter(file=>file.endsWith("/package.json"))) {
    const directory = path.dirname(module);
    const originals = path.join(root,"node_modules",directory);
    for (const item of await readdir(originals,{withFileTypes:true}).catch(()=>[])) {
      if (item.isFile() && /^(?:LICENSE|LICENCE|COPYING|NOTICE|COPYRIGHT)(?:[._-].*)?$/i.test(item.name)) {
        await copy(path.join(originals,item.name),"app/node_modules/"+directory+"/"+item.name);
      }
    }
  }
  await appendDirectory(path.join(standalone,buildFolder),"app/"+buildFolder);
  await appendDirectory(path.join(root,buildFolder,"static"),"app/"+buildFolder+"/static");
  await appendDirectory(path.join(root,"drizzle"),"app/drizzle");
  for(const file of ["Start-UniOS.cmd","README.md","launch.mjs"]) await copy(path.join(root,"scripts","portable",file),file);
  for(const file of ["LICENSE",".env.example"]) await copy(path.join(root,file),file);
  await copy(path.join(root,"scripts","launch-runtime.mjs"),"launch-runtime.mjs");

  const node = await runtime();
  for(const file of ["node.exe","LICENSE"]) {
    const entry = node.file(release+"/"+file);
    if (!entry) throw new Error("已校验的 Node.js 压缩包中缺少 "+file);
    add("runtime/"+file,await entry.async("nodebuffer"));
  }
  add("runtime/VERSION.txt","Node.js 24.22.3 (Windows x64)\n");
  await mkdir(output,{recursive:true});
  const archive = name+".zip";
  const bytes = await zip.generateAsync({type:"nodebuffer",compression:"DEFLATE"});
  await writeFile(path.join(output,archive),bytes);
  await writeFile(path.join(output,archive+".sha256"),hash(bytes)+"  "+archive+"\n");
  console.log(path.join(output,archive));
}

main().catch(error=>{
  console.error(error.message);
  process.exitCode=1;
});
