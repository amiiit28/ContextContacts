import{nudgeSelectionFilter}from"../src/jobs/nudge";
describe("nudge selection",()=>{it("finds overdue pending items never nudged",()=>{const now=new Date("2026-01-01T00:00:00Z");expect(nudgeSelectionFilter(now)).toEqual({status:"pending",nudgedAt:{$exists:false},dueAt:{$lte:now}})})});
