import test from "node:test";
import assert from "node:assert/strict";
import {onRequestPost as chatPost} from "./chat.js";
import {onRequestGet as researchGet} from "./research.js";
import {onRequestGet as memoryGet,onRequestPost as memoryPost,onRequestDelete as memoryDelete} from "./memory.js";
import {onRequestPost as feedbackPost} from "./agent-feedback.js";
import {onRequestGet as settingsGet,onRequestPost as settingsPost} from "./agent-settings.js";
import {onRequestGet as progressGet} from "./agent-progress.js";
import {onRequestPost as agentsPost} from "./agents.js";
import {onRequestGet as cycleGet,onRequestPost as cyclePost} from "./improvement-cycle.js";
import {onRequestPost as runtimeEventPost} from "./runtime-events.js";

const request=(method="GET",url="https://jarvis.test/api/test")=>new Request(url,{method,headers:{"Content-Type":"application/json"},...(method==="POST"||method==="DELETE"?{body:"{}"}:{})});
const env={};
const cases=[
 ["chat POST",chatPost,"POST"],
 ["research GET",researchGet,"GET"],
 ["memory GET",memoryGet,"GET"],
 ["memory POST",memoryPost,"POST"],
 ["memory DELETE",memoryDelete,"DELETE"],
 ["feedback POST",feedbackPost,"POST"],
 ["agent settings GET",settingsGet,"GET"],
 ["agent settings POST",settingsPost,"POST"],
 ["agent progress GET",progressGet,"GET"],
 ["agents POST",agentsPost,"POST"],
 ["improvement cycle GET",cycleGet,"GET"],
 ["improvement cycle POST",cyclePost,"POST"],
 ["runtime event POST",runtimeEventPost,"POST"]
];
for(const [name,handler,method] of cases){
 test(name+" rejects unauthenticated requests before touching data",async()=>{
  const response=await handler({request:request(method),env});
  assert.equal(response.status,401);
  const body=await response.json();
  assert.equal(typeof body.error,"string");
 });
}
