import {existsSync,readdirSync} from "node:fs";
import path from "node:path";

function filesIn(root, directory) {
  return readdirSync(path.join(root,directory),{withFileTypes:true})
    .filter(entry=>!entry.name.startsWith("."))
    .flatMap(entry=>{
      const name = directory+"/"+entry.name;
      if (entry.isDirectory()) return filesIn(root,name);
      return entry.isFile() ? [name] : [];
    });
}

export function sourceFiles(root) {
  const files = [
    ".env.example",".gitignore","README.md","SPEC.md","drizzle.config.ts","next.config.ts",
    "package.json","package-lock.json","postcss.config.mjs","tsconfig.json","Start-UniOS.cmd",
    ...["src","drizzle","scripts","tests"].flatMap(directory=>filesIn(root,directory)),
  ];
  for (const name of ["LICENSE","LICENSE.md","LICENSE.txt"]) {
    if (existsSync(path.join(root,name))) files.push(name);
  }
  return files.sort();
}
