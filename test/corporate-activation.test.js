import test from "node:test";
import assert from "node:assert/strict";
import { corporateEnabled, corporateDue, corporateCollectionDays } from "../server/corporate-permissions.js";
import { CORPORATE_COMPANIES, collectCorporate } from "../server/scrapers/corporate.js";
test("nine validated sources default on; denied source excluded",()=>{
 assert.deepEqual(CORPORATE_COMPANIES.filter(c=>corporateEnabled(c,{})).map(c=>c.id),["netcompany","renesas","tsmg","motodynamics","cosmos-sport","plaisio","irida-renesas","althom","noesis"]);
 assert.equal(CORPORATE_COMPANIES.filter(c=>corporateEnabled(c,{CORPORATE_CAREERS_ENABLED:"false"})).length,0);
 assert.equal(corporateEnabled({id:"untested",provider:"html"},{}),false);
 assert.equal(corporateEnabled(CORPORATE_COMPANIES.find(c=>c.id==="advisable"),{HTML_APPROVED_COMPANIES:"advisable"}),false);
});
test("empty Actions variables do not disable validated sources",()=>{
 const env={CORPORATE_CAREERS_ENABLED:"",LEVER_REUSE_AUTHORIZED:"",SMARTRECRUITERS_ENABLED:"",WORKABLE_APPROVED_COMPANIES:"",HTML_APPROVED_COMPANIES:""};
 assert.equal(CORPORATE_COMPANIES.filter(c=>corporateEnabled(c,env)).length,9);
});

test("twice-weekly evening collection for all providers, stable within the week",()=>{
 const c=CORPORATE_COMPANIES.find(c=>c.id==="netcompany");
 assert.equal(corporateEnabled(c,{SMARTRECRUITERS_ENABLED:"false"}),false);
 const morning={GITHUB_EVENT_NAME:"schedule",KARIERA_CRON:"0 6 * * *"};
 const evening={GITHUB_EVENT_NAME:"schedule",KARIERA_CRON:"0 18 * * *"};
 const start=Date.UTC(2026,0,5,18);
 const dayMs=86400000;
 const selected=[];
 const patterns=new Set();
 for(let week=0;week<104;week++){
  const monday=new Date(start+week*7*dayMs);
  const days=corporateCollectionDays(monday);
  patterns.add(days.join(","));
  assert.ok(["1,4","2,5"].includes(days.join(",")));
  let count=0;
  for(let day=0;day<7;day++){
   const date=new Date(start+(week*7+day)*dayMs);
   assert.deepEqual(corporateCollectionDays(date),days);
   const due=days.includes(date.getUTCDay());
   for(const company of CORPORATE_COMPANIES){
    assert.equal(corporateDue(company,morning,date),false);
    assert.equal(corporateDue(company,evening,date),due);
    assert.equal(corporateDue(company,{GITHUB_EVENT_NAME:"workflow_dispatch"},date),true);
   }
   if(due){count++;selected.push(date.getTime());}
  }
  assert.equal(count,2);
 }
 assert.equal(patterns.size,2);
 for(let i=1;i<selected.length;i++){
  const gap=(selected[i]-selected[i-1])/dayMs;
  assert.ok(gap>=3&&gap<=5);
 }
});

test("scheduled skip retains records without requests or new verification",async()=>{
 const company=CORPORATE_COMPANIES.find(c=>c.id==="netcompany");
 const old={source:"corporate",sourceKey:"corporate:netcompany",company:"Netcompany",title:"Example",corporateStatus:"verified",lastVerifiedAt:"2026-11-23T18:00:00Z"};
 const result=await collectCorporate([old],{companies:[company],enabled:()=>true,due:()=>false,fetchImpl:()=>assert.fail("unexpected network request")});
 assert.deepEqual(result.jobs,[old]);assert.equal(result.sourceStats["corporate:netcompany"].status,"scheduled_skip");
});
