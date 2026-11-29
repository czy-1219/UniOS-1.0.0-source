import { createHash } from "node:crypto";
import { existsSync,readFileSync,writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { sourceFiles } from "./source-files.mjs";
import { ensurePortAvailable,runNode,startWorkspace,workspaceSettings } from "./launch-runtime.mjs";

const root = fileURLToPath(new URL("../",import.meta.url));
const [major,minor] = process.versions.node.split(".").map(Number);

async function main() {
  if (major<22 || (major===22 && minor<2)) throw new Error("需要 Node.js 22.2 或更新版本，推荐 Node.js 24。");
  const {values} = parseArgs({options:{port:{type:"string"},"open-browser":{type:"boolean"}}});
  const settings = workspaceSettings(root,values.port);
  const {port,env} = settings;
  Object.assign(env,{UNIOS_NEXT_DIR:".next",UNIOS_PORTABLE:"0",UNIOS_PORTABLE_BUILD:"0"});
  await ensurePortAvailable(port);

  const npmCli = process.env.npm_execpath;
  if (!npmCli) throw new Error("请通过 npm run personal 启动。");
  const nextCli = path.join(root,"node_modules","next","dist","bin","next");
  const digest = input=>createHash("sha256").update(input).digest("hex");
  const lock = digest(readFileSync(path.join(root,"package-lock.json")));
  const installMarker = path.join(root,"node_modules",".unios-lock");
  if (!existsSync(nextCli) || !existsSync(installMarker) || readFileSync(installMarker,"utf8")!==lock) {
    console.log("正在安装依赖，首次启动需要联网。");
    await runNode(root,npmCli,["ci","--include=dev"],env);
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
    await runNode(root,nextCli,["build"],env);
    writeFileSync(buildMarker,buildKey);
  }

  await startWorkspace({cwd:root,entry:nextCli,args:["start","--hostname","127.0.0.1","--port",String(port)],settings,openBrowser:!!values["open-browser"]});
}

main().catch(error=>{
  console.error(error.message);
  process.exitCode=1;
});
