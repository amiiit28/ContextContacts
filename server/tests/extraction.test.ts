import{extractContextRules}from"../src/services/extraction";
describe("context extraction",()=>{
 it("extracts meetup promise and tags",()=>{const r=extractContextRules("Met Rohan at a tech meetup. Promised to share the GitHub repo.");expect(r.metAt).toContain("tech meetup");expect(r.promises.join(" ").toLowerCase()).toContain("share the github repo");expect(r.tags).toEqual(expect.arrayContaining(["meetup","tech"]));expect(r.followUpDate).toBeNull()});
 it("does not invent a follow-up date when none was spoken",()=>{expect(extractContextRules("Anything",new Date("2026-12-20T12:00:00Z")).followUpDate).toBeNull()});
 it("parses spoken relative and calendar dates",()=>{
  const now=new Date("2026-12-20T12:00:00Z");
  expect(extractContextRules("Let's catch up tomorrow",now).followUpDate).toMatch(/^2026-12-21/);
  expect(extractContextRules("Follow up on December 23, 2026",now).followUpDate).toMatch(/^2026-12-23/);
  expect(extractContextRules("Meet on 24 December 2026",now).followUpDate).toMatch(/^2026-12-24/);
  expect(extractContextRules("Meeting on 25th",now).followUpDate).toMatch(/^2026-12-25/);
 });
});
