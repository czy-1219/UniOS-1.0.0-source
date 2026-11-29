import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { startWorkspace,workspaceSettings } from "./launch-runtime.mjs";

async function main() {
  const root = fileURLToPath(new URL("./",import.meta.url));
  const {values} = parseArgs({options:{port:{type:"string"},"no-browser":{type:"boolean"}}});
  const settings = workspaceSettings(root,values.port);
  Object.assign(settings.env,{HOSTNAME:"127.0.0.1",PORT:String(settings.port),UNIOS_PORTABLE:"1",NODE_ENV:"production"});
  const app = path.join(root,"app");
  await startWorkspace({cwd:app,entry:path.join(app,"server.js"),settings,openBrowser:!values["no-browser"]});
}

main().catch(error=>{
  console.error(error.message);
  process.exitCode=1;
});
