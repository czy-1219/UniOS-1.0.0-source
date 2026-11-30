import assert from "node:assert/strict";
import {test} from "node:test";
import {addMonths,defaultPlan,studyPeriod,validPlan} from "../src/lib/study-calendar";

test("academic years and terms follow the admission month across calendar years",()=>{
  assert.deepEqual(defaultPlan("2027-01-12"),{start:"2026-09",years:4});
  const plan={start:"2024-09",years:4};
  assert.equal(studyPeriod(plan,"2025-02").termStart,"2024-09");
  assert.equal(studyPeriod(plan,"2025-03").termStart,"2025-03");
  assert.equal(studyPeriod(plan,"2027-09").yearIndex,3);
  assert.equal(studyPeriod(plan,"2031-09").termStart,"2028-03");
  assert.equal(studyPeriod(plan,"2020-01").termStart,"2024-09");
  assert.equal(addMonths("2027-11",5),"2028-04");
  assert.equal(validPlan("2026-02",5),true);
  assert.equal(validPlan("2026-13",4),false);
  assert.equal(validPlan("2026-09",0),false);
});
