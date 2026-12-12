"use client";

import { Suspense,useEffect,useRef,useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Search, Award, Activity, Archive, ArrowUpRight, Blocks, BookOpen, CalendarDays, Command, FolderKanban, Inbox, LayoutGrid, ListTodo, Moon, Plus, Settings, Sun, X } from "lucide-react";
import { saveInbox } from "@/actions/mutations";
import { RequestButton } from "@/components/request-button";
import { ProjectTree,type ProjectTreeItem } from "@/components/project-tree";
import { CategoryTree } from "@/components/category-tree";
import { noteTypes,skillCategories } from "@/lib/utils";

const navigation = [
  ["/", "成长首页", LayoutGrid], ["/search","全局搜索",Search], ["/projects", "项目", FolderKanban], ["/tasks", "待办", ListTodo], ["/skills", "技能", Blocks], ["/knowledge", "知识库", BookOpen],
  ["/inbox", "收件箱", Inbox], ["/calendar", "日历", CalendarDays], ["/portfolio", "成果中心", Award], ["/review", "周复盘", Archive], ["/settings", "设置", Settings],
] as const;

export function Shell({ children, inboxCount, projects }: {children:React.ReactNode;inboxCount:number;projects:ProjectTreeItem[]}) {
  const pathname = usePathname();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [theme, setTheme] = useState("light");
  const [draft, setDraft] = useState("");
  const [suggestion, setSuggestion] = useState<{text:string; projectId?:string}>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  useEffect(() => {
    setTheme(document.documentElement.dataset.theme || "light");
    const listener = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!dialog.current?.open) dialog.current?.showModal();
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("unios-theme", next);
    setTheme(next);
  }
  const activeName = navigation.find(([href]) => href === "/" ? pathname === href : pathname.startsWith(href))?.[1];
  return <div className="app-shell">
    <aside className="sidebar liquid-glass">
      <Link href="/" className="brand"><span className="brand-icon"><Activity size={23}/></span><span>UniOS<small>个人成长空间</small></span></Link>
      <nav className="main-nav" aria-label="主导航">
        {navigation.map(([href, label, Icon]) => {
          const active = href === "/" ? pathname === href : pathname.startsWith(href);
          if (href === "/projects") return <Suspense key={href} fallback={<Link href={href} className="nav-item"><Icon size={18}/>{label}</Link>}><ProjectTree items={projects}/></Suspense>;
          if (href === "/skills" || href === "/knowledge") return <Suspense key={href} fallback={<Link href={href} className="nav-item"><Icon size={18}/>{label}</Link>}>
            <CategoryTree href={href} label={label} icon={<Icon size={18}/>} parameter={href==="/skills" ? "category" : "type"} categories={href==="/skills" ? skillCategories : noteTypes}/>
          </Suspense>;
          return <Link key={href} href={href} className={active ? "nav-item selected" : "nav-item"} aria-current={active ? "page" : undefined}><Icon size={18}/><span>{label}</span>{href === "/inbox" && inboxCount > 0 && <small>{inboxCount}</small>}</Link>;
        })}
      </nav>
      <div className="sidebar-foot"><span className="local-icon"><Archive size={16}/></span><span>本地工作空间<small>SQLite · 本机存储</small></span></div>
    </aside>
    <div className="workspace">
      <header className="topbar"><div className="breadcrumbs"><span>工作空间</span><span> / </span><strong>{activeName}</strong></div>
        <div className="toolstrip liquid-glass"><button className="quick" onClick={() => dialog.current?.showModal()} aria-label="打开速记"><Command size={16}/> <span>快速记录</span><kbd>⌘ / Ctrl K</kbd></button><button className="theme" onClick={toggleTheme} aria-label="切换深浅色">{theme === "light" ? <Moon size={17}/> : <Sun size={17}/>}</button></div>
      </header>
      <main>{children}</main>
    </div>
    <dialog className="capture liquid-glass" aria-labelledby="capture-title" ref={dialog} onClick={event => { if (event.target === dialog.current) dialog.current?.close(); }}>
      <form className="flow" onSubmit={async event => {
        event.preventDefault();
        if (!draft.trim()) return;
        setPending(true); setError("");
        try { await saveInbox(draft,projects.find(project=>pathname==="/projects/"+project.id)?.id ?? suggestion?.projectId); setDraft(""); setSuggestion(undefined); dialog.current?.close(); router.refresh(); }
        catch { setError("保存失败，请重试。"); }
        finally { setPending(false); }
      }}>
        <div className="section-head"><div><h2 id="capture-title">快速记录</h2><p>保存到碎片收件箱</p></div><button className="icon-button" type="button" aria-label="关闭" onClick={() => dialog.current?.close()}><X size={18}/></button></div>
        <textarea aria-label="速记内容" autoFocus placeholder="记录一个想法、链接或待办…" rows={5} value={draft} onChange={e => {setDraft(e.target.value); setSuggestion(undefined);}} required maxLength={20000}/>
        {suggestion && <p role="status">{suggestion.text}</p>}{error && <p role="alert">{error}</p>}
        <div className="inline"><RequestButton key={draft} label="AI 解析" endpoint="/api/ai/capture" data={{text:draft}} disabled={!draft.trim()} onResult={result => {
          if (dialog.current?.querySelector("textarea")?.value !== draft) return;
          const kinds: Record<string,string> = {task:"任务",log:"项目日志",note:"知识笔记"};
          setSuggestion({text:[result.title,kinds[result.kind],result.projectTitle].filter(Boolean).join(" · "),projectId:result.projectId || undefined});
        }}/><button className="button default" disabled={pending || !draft.trim()}><Plus size={16}/> 存入收件箱</button><Link className="text-link" href="/inbox" onClick={() => dialog.current?.close()}>收件箱 <ArrowUpRight size={14}/></Link></div>
      </form>
    </dialog>
  </div>;
}
