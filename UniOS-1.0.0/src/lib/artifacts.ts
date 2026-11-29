import { lstat, realpath } from "node:fs/promises";
import path from "node:path";
import { artifactRoot } from "@/db";

export const artifactPathPattern = /^[a-z0-9-]+\/[a-f\d-]{36}\.[a-z\d]+$/i;

export async function artifactFile(relative: string) {
  if (!artifactPathPattern.test(relative)) throw new Error("Invalid artifact path");
  const base = await realpath(artifactRoot);
  const file = await realpath(path.resolve(base,...relative.split("/")));
  const relativePath = path.relative(base,file);
  if (path.isAbsolute(relativePath) || relativePath === ".." || relativePath.startsWith(".."+path.sep) || !(await lstat(file)).isFile()) throw new Error("Invalid artifact file");
  return file;
}

export const previewTypes:Record<string,string> = {png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",gif:"image/gif",webp:"image/webp",pdf:"application/pdf",txt:"text/plain; charset=utf-8",md:"text/plain; charset=utf-8",csv:"text/plain; charset=utf-8"};
