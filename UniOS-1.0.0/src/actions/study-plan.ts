"use server";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {db} from "@/db";
import {studyPlans} from "@/db/schema";
import {validPlan} from "@/lib/study-calendar";

export async function saveStudyPlan(form:FormData) {
  const start=form.get("start");
  const years=Number(form.get("years"));
  if (!validPlan(start,years)) throw new Error("请填写有效的入学年月和 1 至 8 年的学制。");
  db.insert(studyPlans).values({id:1,start,years}).onConflictDoUpdate({target:studyPlans.id,set:{start,years}}).run();
  revalidatePath("/calendar");
  redirect("/calendar?view=career&month="+start);
}
