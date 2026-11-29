import { spawn } from "node:child_process";
import { existsSync,readFileSync } from "node:fs";
import { createServer } from "node:net";
import { homedir } from "node:os";
import path from "node:path";
import { parseEnv } from "node:util";

const windows = process.platform==="win32";

function defaultDataDirectory(root) {
  const existing = path.join(root,"storage","unios.db");
  if (existsSync(existing)) return path.dirname(existing);
  if (windows) return path.join(process.env.LOCALAPPDATA || path.join(homedir(),"AppData","Local"),"UniOS");
  if (process.platform==="darwin") return path.join(homedir(),"Library","Application Support","UniOS");
  return path.join(process.env.XDG_DATA_HOME || path.join(homedir(),".local","share"),"unios");
}

function readConfig(root) {
  const local = path.join(root,".env.local");
  return existsSync(local) ? parseEnv(readFileSync(local,"utf8")) : {};
}

export function workspaceSettings(root,requestedPort) {
  const local = readConfig(root);
  const data = path.resolve(root,process.env.UNIOS_STORAGE_DIR || local.UNIOS_STORAGE_DIR || defaultDataDirectory(root));
  const config = {...readConfig(data),...local,...process.env};
  const port = Number(requestedPort ?? config.UNIOS_PORT ?? 3000);
  if (!Number.isInteger(port) || port<1024 || port>65535) throw new Error("端口必须是 1024 至 65535 的整数。");
  const timeZone = config.UNIOS_TIME_ZONE || Intl.DateTimeFormat().resolvedOptions().timeZone;
  try { new Intl.DateTimeFormat("en",{timeZone}); }
  catch { throw new Error("UNIOS_TIME_ZONE 无效，请填写如 Asia/Shanghai 或 America/New_York。"); }
  const env = {...process.env,UNIOS_STORAGE_DIR:data,UNIOS_TIME_ZONE:timeZone,NEXT_TELEMETRY_DISABLED:"1"};
  for (const key of ["GITHUB_TOKEN","LLM_BASE_URL","LLM_API_KEY","LLM_MODEL"]) {
    if (config[key]!==undefined) env[key]=config[key];
  }
  return {port,data,env};
}

export function runNode(cwd,cli,args,env) {
  return new Promise((resolve,reject)=>{
    const child = spawn(process.execPath,[cli,...args],{cwd,env,stdio:"inherit"});
    child.once("error",reject);
    child.once("exit",(code,signal)=>{
      if (code===0 || signal==="SIGINT") resolve();
      else reject(new Error("命令失败："+path.basename(cli)+" "+args.join(" ")+"（"+(signal ?? code)+"）"));
    });
  });
}

export function ensurePortAvailable(port) {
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
      if (response.ok) {
        const [exe,args] = windows ? ["rundll32.exe",["url.dll,FileProtocolHandler",url]]
          : process.platform==="darwin" ? ["open",[url]] : ["xdg-open",[url]];
        spawn(exe,args,{stdio:"ignore"}).on("error",()=>{});
        return;
      }
    } catch {}
    await new Promise(resolve=>setTimeout(resolve,400));
  }
}

export async function startWorkspace({cwd,entry,args=[],settings,openBrowser}) {
  const address = "http://127.0.0.1:"+settings.port;
  await ensurePortAvailable(settings.port);
  console.log("打开 "+address+" 使用 UniOS。");
  console.log("数据目录："+settings.data);
  const controller = new AbortController();
  if (openBrowser) void openWhenReady(address,controller.signal);
  try { await runNode(cwd,entry,args,settings.env); }
  finally { controller.abort(); }
}
