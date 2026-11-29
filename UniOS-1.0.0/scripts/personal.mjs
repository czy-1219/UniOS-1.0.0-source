import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync,readFileSync,writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { createServer } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv,parseArgs } from "node:util";
import { sourceFiles } from "./source-files.mjs";

const root = fileURLToPath(new URL("../",import.meta.url));
const [major,minor] = process.versions.node.split(".").map(Number);
const windows = process.platform==="win32";

function storageDirectory() {
  const existing = path.join(root,"storage","unios.db");
  if (existsSync(existing)) return path.dirname(existing);
  if (windows) return path.join(process.env.LOCALAPPDATA || path.join(homedir(),"AppData","Local"),"UniOS");
  if (process.platform==="darwin") return path.join(homedir(),"Library","Application Support","UniOS");
  return path.join(process.env.XDG_DATA_HOME || path.join(homedir(),".local","share"),"unios");
}

function run(cli,args,env) {
  return new Promise((resolve,reject)=>{
    const child = spawn(process.execPath,[cli,...args],{cwd:root,env,stdio:"inherit"});
    child.once("error",reject);
    child.once("exit",(code,signal)=>{
      if (code===0 || signal==="SIGINT") resolve();
      else reject(new Error("命令失败："+args.join(" ")+"（"+(signal ?? code)+"）"));
    });
  });
}

function openBrowser(url) {
  const [exe,args] = windows ? ["rundll32.exe",["url.dll,FileProtocolHandler",url]]
    : process.platform==="darwin" ? ["open",[url]] : ["xdg-open",[url]];
  spawn(exe,args,{stdio:"ignore"}).on("error",()=>{});
}

function ensurePortAvailable(port) {
  return new Promise((resolve,reject)=>{
    const probe = createServer();
    probe.once("error",error=>reject(error.code==="EADDRINUSE"
      ? new Error("端口 "+port+" 已占用。可打开已有的 UniOS，或通过 --port 指定其他端口。")
      : error));
    probe.listen(port,"127.0.0.1",()=>probe.close(error=>error ? reject(error) : resolve()));
  });
}

async function openWhenReady(url,signal) {
  while (!signal.aborted) {
    try {
      const response = await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(1500)])});
      if (response.ok) { openBrowser(url); return; }
    } catch {}
    await new Promise(resolve=>setTimeout(resolve,400));
  }
}

async function main() {
  if (major<22 || (major===22 && minor<2)) throw new Error("需要 Node.js 22.2 或更新版本，推荐 Node.js 24。");
  const {values} = parseArgs({options:{port:{type:"string"},"open-browser":{type:"boolean"}}});
  const local = path.join(root,".env.local");
  const config = existsSync(local) ? parseEnv(readFileSync(local,"utf8")) : {};
  const port = Number(values.port ?? process.env.UNIOS_PORT ?? config.UNIOS_PORT ?? 3000);
  if (!Number.isInteger(port) || port<1024 || port>65535) throw new Error("端口必须是 1024 至 65535 的整数。");
  await ensurePortAvailable(port);
  const data = path.resolve(root,process.env.UNIOS_STORAGE_DIR || config.UNIOS_STORAGE_DIR || storageDirectory());
  const env = {
    ...process.env, UNIOS_STORAGE_DIR:data,
    UNIOS_TIME_ZONE:process.env.UNIOS_TIME_ZONE || config.UNIOS_TIME_ZONE || Intl.DateTimeFormat().resolvedOptions().timeZone,
    UNIOS_NEXT_DIR:".next", NEXT_TELEMETRY_DISABLED:"1",
  };
  try { new Intl.DateTimeFormat("en",{timeZone:env.UNIOS_TIME_ZONE}); }
  catch { throw new Error("UNIOS_TIME_ZONE 无效，请填写如 Asia/Shanghai 或 America/New_York。"); }

  const npmCli = process.env.npm_execpath;
  if (!npmCli) throw new Error("请通过 npm run personal 启动。");
  const nextCli = path.join(root,"node_modules","next","dist","bin","next");
  const digest = input=>createHash("sha256").update(input).digest("hex");
  const lock = digest(readFileSync(path.join(root,"package-lock.json")));
  const installMarker = path.join(root,"node_modules",".unios-lock");
  if (!existsSync(nextCli) || !existsSync(installMarker) || readFileSync(installMarker,"utf8")!==lock) {
    console.log("正在安装依赖，首次启动需要联网。");
    await run(npmCli,["ci","--include=dev"],env);
    writeFileSync(installMarker,lock);
  }

  const hash = createHash("sha256");
  for (const file of sourceFiles(root).filter(file=>file.startsWith("src/") || file.startsWith("drizzle/") || ["next.config.ts","postcss.config.mjs","tsconfig.json","package-lock.json"].includes(file))) {
    hash.update(file+"\0").update(file==="tsconfig.json" ? JSON.stringify(JSON.parse(readFileSync(path.join(root,file),"utf8"))) : readFileSync(path.join(root,file)));
  }
  const buildKey = hash.digest("hex");
  const output = path.join(root,".next");
  const buildMarker = path.join(output,"unios-build");
  if (!existsSync(path.join(output,"BUILD_ID")) || !existsSync(buildMarker) || readFileSync(buildMarker,"utf8")!==buildKey) {
    console.log("正在构建 UniOS。");
    await run(nextCli,["build"],env);
    writeFileSync(buildMarker,buildKey);
  }

  const address = "http://127.0.0.1:"+port;
  await ensurePortAvailable(port);
  console.log("打开 "+address+" 使用 UniOS。");
  console.log("数据目录："+data);
  const controller = new AbortController();
  if (values["open-browser"]) {
    // Wait for the app to respond before opening the browser.
    void openWhenReady(address,controller.signal);
  }
  try { await run(nextCli,["start","--hostname","127.0.0.1","--port",String(port)],env); }
  finally { controller.abort(); }
}

main().catch(error=>{
  console.error(error.message);
  process.exitCode=1;
});
