import assert from "node:assert/strict";
import {mkdtempSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {test} from "node:test";

test("31 commits are paginated; a failed page preserves the cursor and supports retry", async (t)=>{
  process.env.UNIOS_STORAGE_DIR=mkdtempSync(path.join(tmpdir(),"unios-github-test-"));
  const {sqlite} = await import("../src/db");
  const {syncProject} = await import("../src/lib/github");
  t.after(()=>sqlite.close());

  const cursor = "2026-01-01T00:00:00.000Z";
  sqlite.prepare("INSERT INTO projects (id,title) VALUES (?,?)").run("project","Test project");
  sqlite.prepare("INSERT INTO github_repos (id,project_id,owner,repo,last_synced_at) VALUES (?,?,?,?,?)").run("repo","project","fixture","repository",cursor);
  const state = sqlite.prepare("SELECT last_synced_at FROM github_repos WHERE id='repo'");
  const count = sqlite.prepare("SELECT count(*) AS total FROM github_commits");
  const commits = Array.from({length:31},(_,index)=>({
    sha:String(index).padStart(40,"0"), html_url:"https://github.com/fixture/repository/commit/"+index,
    commit:{message:"commit "+index,committer:{date:"2026-02-01T00:00:00.000Z"}},
  }));
  const oldFetch = globalThis.fetch;
  t.after(()=>{ globalThis.fetch=oldFetch; });
  let failPage = true;
  let detailRequests = 0;
  let firstQuery = true;
  let fullHistory = false;
  const pages:number[] = [];
  globalThis.fetch = async (request) => {
    const url = new URL(String(request));
    const endpoint = url.pathname.replace("/repos/fixture/repository","");
    if (endpoint==="") return Response.json({size:1,default_branch:"main"});
    if (endpoint==="/languages") return Response.json({TypeScript:100});
    if (endpoint==="/commits") {
      if (firstQuery) assert.equal(url.searchParams.get("since"),cursor);
      if (fullHistory) assert.equal(url.searchParams.get("since"),null);
      assert.ok(url.searchParams.has("until"));
      const page = Number(url.searchParams.get("page"));
      pages.push(page);
      if (page===2 && failPage) return Response.json({}, {status:503});
      if (page===1) return Response.json(commits.slice(0,30),{headers:{link:'<https://api.github.com/example?page=2>; rel="next"'}});
      return Response.json(commits.slice(30));
    }
    detailRequests++;
    return Response.json({files:[{filename:"example.ts"}]});
  };

  await assert.rejects(syncProject("project",undefined,false),/503/);
  assert.deepEqual(state.get(),{last_synced_at:cursor});
  assert.deepEqual(count.get(),{total:30});
  failPage = false;
  assert.equal(await syncProject("project",undefined,false),1);
  assert.deepEqual(pages,[1,2,1,2]);
  assert.deepEqual(count.get(),{total:31});
  assert.equal(detailRequests,31);
  assert.notDeepEqual(state.get(),{last_synced_at:cursor});

  firstQuery = false;
  assert.equal(await syncProject("project",undefined,false),0);
  assert.equal(detailRequests,31);
  sqlite.prepare("DELETE FROM github_commits WHERE hash=?").run(commits[30].sha);
  fullHistory = true;
  assert.equal(await syncProject("project",undefined,false,true),1);
  assert.deepEqual(count.get(),{total:31});
});
