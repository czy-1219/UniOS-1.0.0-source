import { eq } from "drizzle-orm";
import { db, sqlite } from "@/db";
import { githubCommits, githubRepos } from "@/db/schema";
import { refreshActivity } from "./pulse";

type Commit = {sha:string;html_url:string;commit:{message:string;author?:{name:string};committer:{date:string}}};
type CommitDetail = {files?:{filename:string}[]};
const activeSyncs = new Map<string,Promise<number>>();

async function github<T>(path:string, token:string|undefined, params?:Record<string,string>) {
  const url = new URL("https://api.github.com"+path);
  url.search = new URLSearchParams(params).toString();
  const response = await fetch(url,{
    cache:"no-store",signal:AbortSignal.timeout(15000),
    headers:{Accept:"application/vnd.github+json","User-Agent":"UniOS",...(token ? {Authorization:"Bearer "+token} : {})},
  });
  if (response.status === 404) throw new Error(token ? "仓库不存在，或 Token 无权读取。" : "仓库不存在或为私有仓库。私有仓库需要配置 GitHub Token。");
  if (response.status === 401) throw new Error("GitHub Token 无效或已过期。");
  if (response.status === 429 || (response.status === 403 && (response.headers.get("x-ratelimit-remaining") === "0" || response.headers.has("retry-after")))) {
    throw new Error(token ? "已达到 GitHub 请求限额，请稍后重试。" : "已达到 GitHub 匿名请求限额，请稍后重试或配置 GitHub Token。");
  }
  if (!response.ok) throw new Error("GitHub 返回 HTTP "+response.status+"。");
  return {data:await response.json() as T, next:response.headers.get("link")?.includes('rel="next"') ?? false};
}
async function pull(projectId:string, token:string|undefined, automatic:boolean) {
  const started = new Date().toISOString();
  const repos = db.select().from(githubRepos).where(eq(githubRepos.projectId,projectId)).all();
  let inserted = 0;
  const errors:string[] = [];
  for (const repo of repos) {
    if (automatic && repo.lastSyncedAt && Date.now()-Date.parse(repo.lastSyncedAt)<1800000) continue;
    const prefix = "/repos/"+encodeURIComponent(repo.owner)+"/"+encodeURIComponent(repo.repo);
    try {
      const [{data:info},{data:languages}] = await Promise.all([github<{default_branch:string;size:number}>(prefix,token), github<Record<string,number>>(prefix+"/languages",token)]);
      const options = {sha:info.default_branch,per_page:"30",...(repo.lastSyncedAt ? {since:repo.lastSyncedAt} : {})};
      const commits = info.size === 0 ? [] : (await github<Commit[]>(prefix+"/commits",token,options)).data.slice(0,30);
      const known = new Set(db.select({hash:githubCommits.hash}).from(githubCommits).where(eq(githubCommits.repoId,repo.id)).all().map(commit => commit.hash));
      const pending: (typeof githubCommits.$inferInsert)[] = [];
      const fresh = commits.filter(commit => !known.has(commit.sha));
      for (let offset=0;offset<fresh.length;offset+=5) {
        pending.push(...await Promise.all(fresh.slice(offset,offset+5).map(async commit => {
          const files:string[] = [];
          const detail = prefix+"/commits/"+encodeURIComponent(commit.sha);
          for (let page=1;page<=30;page++) {
            const result = await github<CommitDetail>(detail,token,{per_page:"100",page:String(page)});
            files.push(...(result.data.files ?? []).map(file => file.filename));
            if (!result.next) break;
          }
          return {sha:repo.id+":"+commit.sha,hash:commit.sha,repoId:repo.id,projectId,message:commit.commit.message,authorName:commit.commit.author?.name,committedAt:commit.commit.committer.date,filesChangedJson:JSON.stringify(files),url:commit.html_url};
        })));
      }
      inserted += sqlite.transaction(() => {
        let count = 0;
        for (const commit of pending) count += db.insert(githubCommits).values(commit).onConflictDoNothing().run().changes;
        db.update(githubRepos).set({defaultBranch:info.default_branch,languagesJson:JSON.stringify(languages),lastSyncedAt:started}).where(eq(githubRepos.id,repo.id)).run();
        refreshActivity(projectId);
        return count;
      })();
    } catch(error) {
      errors.push(repo.owner+"/"+repo.repo+"："+(error instanceof Error ? error.message : "请求失败"));
    }
  }
  if (errors.length) throw new Error([inserted ? "已同步 "+inserted+" 条提交" : "",...errors].filter(Boolean).join(" · "));
  return inserted;
}
export function syncProject(projectId:string,token:string|undefined,automatic:boolean) {
  const running = activeSyncs.get(projectId);
  if (running) return running;
  const job = pull(projectId,token,automatic).finally(() => activeSyncs.delete(projectId));
  activeSyncs.set(projectId,job);
  return job;
}
