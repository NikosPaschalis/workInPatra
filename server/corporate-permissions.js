import { createHash } from "node:crypto";

// Validated public metadata sources default on. Explicit false stops the collector.
const defaults={workable:["motodynamics","cosmos-sport","plaisio"],html:["irida-renesas","althom","noesis"],lever:["tsmg"]};
function selected(value,ids,id){
 const list=String(value||"").trim();
 return (list?list.split(",").map(x=>x.trim()):ids).includes(id);
}
export function corporateEnabled(company,env=process.env){
 if(company.blocked||env.CORPORATE_CAREERS_ENABLED==="false")return false;
 if(company.provider==="lever")return env.LEVER_REUSE_AUTHORIZED!=="false"&&defaults.lever.includes(company.id);
 if(company.provider==="html")return selected(env.HTML_APPROVED_COMPANIES,defaults.html,company.id);
 if(company.provider==="workable")return selected(env.WORKABLE_APPROVED_COMPANIES,defaults.workable,company.id);
 // Owner-directed public metadata collection; not a statement of provider approval.
 if(!company.provider||company.provider==="smartrecruiters")return env.SMARTRECRUITERS_ENABLED!=="false"&&["netcompany","renesas"].includes(company.id);
 return false;
}

// Pick one stable pair of UTC weekdays per week to distribute collection load.
// Monday/Thursday or Tuesday/Friday keeps scheduled collections 3–5 days apart.
export function corporateCollectionDays(now = new Date()){
 const monday=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()));
 monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7);
 const week=monday.toISOString().slice(0,10);
 const offset=createHash("sha256").update("corporate-week:"+week).digest()[0]%2;
 return [1+offset,4+offset];
}

// Scheduled collections use only the evening slot. Deliberate manual runs remain available.
export function corporateDue(company,env=process.env,now=new Date()){
 if(env.GITHUB_EVENT_NAME!=="schedule")return true;
 return env.KARIERA_CRON==="0 18 * * *"&&corporateCollectionDays(now).includes(now.getUTCDay());
}
