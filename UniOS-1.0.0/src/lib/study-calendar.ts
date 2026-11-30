export type StudyPlan = {start:string;years:number};
export type CalendarView = "month" | "term" | "year" | "career";

export function validPlan(start:unknown,years:number):start is string {
  return typeof start==="string" && /^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/.test(start)
    && start>="1901-01" && Number(start.slice(0,4))+years<=9998 && Number.isInteger(years) && years>=1 && years<=8;
}

export function addMonths(month:string,amount:number) {
  const [year,number] = month.split("-").map(Number);
  const index = year*12+number-1+amount;
  return Math.floor(index/12)+"-"+String(index%12+1).padStart(2,"0");
}

export function defaultPlan(today:string):StudyPlan {
  const year = Number(today.slice(0,4))-(today.slice(5,7)<"09" ? 1 : 0);
  return {start:year+"-09",years:4};
}

export function studyPeriod(plan:StudyPlan,month:string) {
  const [year,number] = month.split("-").map(Number);
  const offset = (year-Number(plan.start.slice(0,4)))*12+number-Number(plan.start.slice(5));
  const index = Math.max(0,Math.min(plan.years*12-1,offset));
  const yearIndex = Math.floor(index/12);
  const termIndex = Math.floor(index/6);
  return {yearIndex,termIndex,yearStart:addMonths(plan.start,yearIndex*12),termStart:addMonths(plan.start,termIndex*6)};
}
