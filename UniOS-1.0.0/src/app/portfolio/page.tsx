import { eq } from "drizzle-orm";
import { db } from "@/db";
import { projects, experiences, artifacts, skillMilestones } from "@/db/schema";
import { Heading } from "@/components/workbench";
import { dateKey, sortStamp } from "@/lib/utils";
import Portfolio from "./portfolio";

const day = (stamp:string) => dateKey(new Date(sortStamp(stamp)));

export default function PortfolioPage() {
  const names = new Map(db.select({id:projects.id,title:projects.title}).from(projects).all().map(p=>[p.id,p.title]));
  const rows = [
    ...db.select({id:experiences.id,projectId:experiences.projectId,title:experiences.title,date:experiences.date,
      role:experiences.role,summary:experiences.summary}).from(experiences).all().map(e=>({
        ...e,kind:"项目经历",tab:"timeline#experience-"+encodeURIComponent(e.id),
        detail:[e.summary,e.role && "个人贡献："+e.role].filter(Boolean).join("\n"),
    })),
    ...db.select().from(skillMilestones).where(eq(skillMilestones.status,"achieved")).all().map(m=>({
      id:m.id,projectId:m.projectId,title:m.title,kind:"技能达成",tab:"milestones#milestone-"+encodeURIComponent(m.id),
      date:day(m.achievedAt??m.updatedAt),detail:m.criteria??"",
    })),
    ...db.select().from(artifacts).all().map(a=>({
      id:a.id,projectId:a.projectId,title:a.title,kind:"归档成果",tab:"artifacts#artifact-"+encodeURIComponent(a.id),
      date:day(a.createdAt),detail:a.summary??"",
    })),
  ].map(({id,projectId,title,kind,date,tab,detail})=>({
    key:kind+id,projectId,project:names.get(projectId)??"",title,kind,date,detail,href:"/projects/"+projectId+"?tab="+tab,
  })).sort((a,b)=>b.date.localeCompare(a.date));
  return <>
    <Heading title="成果中心" description="从项目经历、技能里程碑和归档成果中挑选简历素材。"/>
    <Portfolio rows={rows}/>
  </>;
}
