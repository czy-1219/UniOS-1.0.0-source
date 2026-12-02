import path from "node:path";
import { workspaceSettings } from "./launch-runtime.mjs";
const settings = workspaceSettings(process.env.UNIOS_DESKTOP_WORKSPACE,process.env.UNIOS_DESKTOP_PORT);
Object.assign(process.env,settings.env,{HOSTNAME:"127.0.0.1",PORT:String(settings.port),NODE_ENV:"production",UNIOS_PORTABLE:"1"});
process.chdir(path.resolve("app"));
await import("./app/server.js");
