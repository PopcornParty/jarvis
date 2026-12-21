// JARVIS Independent Core Engine.
// Deterministic capabilities that run without a hosted AI model or API key.
// This bounded reasoning layer is not a replacement for a trained language model.
const numberPattern=/^(?:\d+(?:\.\d*)?|\.\d+)$/;
function tokenizeExpression(source){
 const tokens=String(source||"").replace(/,/g,"").match(/\d+(?:\.\d*)?|\.\d+|[()+*/%^-]/g)||[];
 const compact=String(source||"").replace(/\s+/g,"");
 if(!compact||tokens.join("")!==compact)throw new Error("Only numbers, parentheses and + - * / % ^ operators are supported.");
 return tokens;
}
export function evaluateExpression(source){
 const tokens=tokenizeExpression(source);let index=0;
 const peek=()=>tokens[index],take=()=>tokens[index++];
 function primary(){
  if(peek()==="("){take();const value=additive();if(take()!==")")throw new Error("Missing closing parenthesis.");return value;}
  const token=take();if(!numberPattern.test(token||""))throw new Error("Expected a number.");
  const value=Number(token);if(!Number.isFinite(value))throw new Error("Number is outside the supported range.");return value;
 }
 function power(){let left=primary();if(peek()==="^"){take();left=Math.pow(left,unary());}return left;}
 function unary(){if(peek()==="+"){take();return unary();}if(peek()==="-"){take();return -unary();}return power();}
 function multiplicative(){let left=unary();while(["*","/","%"].includes(peek())){const op=take(),right=unary();if((op==="/"||op==="%")&&right===0)throw new Error("Division by zero is undefined.");left=op==="*"?left*right:op==="/"?left/right:left%right;}return left;}
 function additive(){let left=multiplicative();while(peek()==="+"||peek()==="-"){const op=take(),right=multiplicative();left=op==="+"?left+right:left-right;}return left;}
 const result=additive();if(index!==tokens.length)throw new Error("The expression contains an unexpected value.");
 if(!Number.isFinite(result))throw new Error("The result is outside the supported range.");
 return Number(result.toPrecision(12));
}
function extractExpression(message){
 const text=String(message||"").trim();
 const explicit=text.match(/(?:what is|calculate|work out|solve|evaluate)\s+(.+?)\??$/i);
 const candidate=(explicit?.[1]||text).replace(/[?=]$/,"").trim();
 if(!/[+*/%^]/.test(candidate)&&!/^\s*\d+(?:\.\d+)?\s*[-+]\s*\d/.test(candidate))return null;
 return candidate;
}
function identifyGoal(text){
 const value=String(text||"").trim().replace(/[?.!]+$/,"");
 const patterns=[
  [/^(?:make|create|write|build)\s+(?:a\s+)?(?:plan|steps?)\s+(?:for|to)\s+(.+)$/i,1],
  [/^(?:plan|help me plan)\s+(.+)$/i,1],
  [/^(?:how do i|how can i)\s+(.+)$/i,1],
  [/^(?:break down|break)\s+(.+?)(?:\s+into steps)?$/i,1]
 ];
 for(const [pattern] of patterns){const match=value.match(pattern);if(match?.[1])return match[1].trim();}
 return value;
}
function inferPlanType(goal){
 const value=String(goal||"").toLowerCase();
 if(/\b(test|testing|qa|quality|bug|debug)\b/.test(value))return {name:"testing",steps:["Write down the main user journeys and expected results.","Run the simplest happy-path journey first.","Test invalid inputs, empty states and boundary cases.","Recheck each bug after fixing it and watch for regressions.","Record reproducible failures and the test results."]};
 if(/\b(build|building|create|creating|develop|developing|make|making|code|app|website|software|project)\b/.test(value))return {name:"building",steps:["Define the exact outcome and the smallest useful first version.","List the required features and constraints before changing anything.","Build one feature at a time, keeping working parts intact.","Run checks and test the main user journey after each change.","Fix failures, document what changed and verify the finished result."]};
 if(/\b(research|investigate|find out|compare|learn about)\b/.test(value))return {name:"research",steps:["Turn the topic into a specific question to answer.","List the facts or evidence needed to answer it.","Gather information from reliable, relevant sources.","Compare evidence and flag gaps or conflicting claims.","Summarise findings with sources and clearly state uncertainty."]};
 if(/\b(video|youtube|shorts|trailer|edit)\b/.test(value))return {name:"video",steps:["Choose the viewer, topic and one clear takeaway.","Write a short hook and a simple beginning, middle and ending.","Collect only footage and assets you have permission to use.","Edit for clear pacing, readable captions and clean audio.","Watch the export through once and check format, sound and factual claims."]};
 if(/\b(study|studying|revise|revision|revise|exam|homework)\b/.test(value))return {name:"study",steps:["Identify the exact topic and what you need to understand.","Split it into small sections and start with the weakest one.","Learn one section, then recall it without looking at notes.","Check mistakes and revisit only the parts not yet understood.","Finish with a short mixed review to check retention."]};
 return {name:"general",steps:["Define what a successful result looks like and note your constraints.","Break the goal into small actions in the order they depend on each other.","Start with the smallest action that removes the biggest uncertainty.","Check progress against the result you defined and adjust if needed.","Verify the outcome and record anything that should be improved."]};
}
function makePlan(goal){
 const subject=String(goal||"the task").replace(/^(?:please\s+)?(?:make|create|give me|build)\s+(?:a\s+)?(?:plan|steps?)\s*(?:for|to)?\s*/i,"").trim()||"the task";
 return [
  "Define the finished result and constraints for "+subject+".",
  "Break the work into small steps and identify dependencies.",
  "Complete the highest-priority step and check its result.",
  "Test the complete result against the original requirements.",
  "Fix anything that fails, then record what worked and what should improve."
 ];
}
function evaluateNaturalCalculation(text){
 const value=String(text||"").trim();
 let match=value.match(/^(?:what is|calculate|work out)?\s*(?:add|sum)\s+(-?\d+(?:\.\d+)?)\s+(?:and|to)\s+(-?\d+(?:\.\d+)?)\??$/i);
 if(match)return {expression:match[1]+" + "+match[2],result:Number(match[1])+Number(match[2]),kind:"calculation"};
 match=value.match(/^(?:what is|calculate|work out)?\s*subtract\s+(-?\d+(?:\.\d+)?)\s+from\s+(-?\d+(?:\.\d+)?)\??$/i);
 if(match)return {expression:match[2]+" - "+match[1],result:Number(match[2])-Number(match[1]),kind:"calculation"};
 match=value.match(/^(?:what is|calculate|work out)?\s*(?:multiply|times)\s+(-?\d+(?:\.\d+)?)\s+(?:by|and)\s+(-?\d+(?:\.\d+)?)\??$/i);
 if(match)return {expression:match[1]+" × "+match[2],result:Number(match[1])*Number(match[2]),kind:"calculation"};
 match=value.match(/^(?:what is|calculate|work out)?\s*divide\s+(-?\d+(?:\.\d+)?)\s+by\s+(-?\d+(?:\.\d+)?)\??$/i);
 if(match){if(Number(match[2])===0)throw Error("Division by zero is undefined.");return {expression:match[1]+" ÷ "+match[2],result:Number(match[1])/Number(match[2]),kind:"calculation"};}
 match=value.match(/^(?:what is the )?(?:average|mean) of\s+([\d.,\s-]+)\??$/i);
 if(match){const values=match[1].trim().split(/[\s,;]+/).filter(Boolean).map(Number);if(values.length<2||values.some(n=>!Number.isFinite(n)))throw Error("Provide at least two valid numbers separated by spaces.");return {expression:"Average of "+values.join(", "),result:values.reduce((a,b)=>a+b,0)/values.length,kind:"average"};}
 match=value.match(/^(?:what is the )?median of\s+([\d.,\s-]+)\??$/i);
 if(match){const values=match[1].trim().split(/[\s,;]+/).filter(Boolean).map(Number);if(values.length<2||values.some(n=>!Number.isFinite(n)))throw Error("Provide at least two valid numbers separated by spaces.");values.sort((a,b)=>a-b);const mid=Math.floor(values.length/2);return {expression:"Median of "+values.join(", "),result:values.length%2?values[mid]:(values[mid-1]+values[mid])/2,kind:"median"};}
 match=value.match(/(?:what is|calculate|work out)?\s*(-?\d+(?:\.\d+)?)\s*%\s*(?:of)\s*(-?\d+(?:\.\d+)?)/i);
 if(match)return {expression:match[1]+"% of "+match[2],result:Number(match[1])*Number(match[2])/100,kind:"percentage"};
 match=value.match(/(?:what is|calculate|work out)?\s*(?:the )?(?:square root of|sqrt\s*\(?)\s*(-?\d+(?:\.\d+)?)(?:\)?)\??$/i);
 if(match){const n=Number(match[1]);if(n<0)throw Error("A real square root cannot be calculated for a negative number.");return {expression:"√"+n,result:Math.sqrt(n),kind:"square-root"};}
 return null;
}
function continuePlan(message,history=[]){
 const prior=[...(Array.isArray(history)?history:[])].reverse().find(item=>item?.role==="assistant"&&typeof item.content==="string"&&/Here's a .+ plan for .+:\n1\./i.test(item.content));
 if(!prior)return null;
 const steps=[...prior.content.matchAll(/^\d+\.\s+(.+)$/gm)].map(match=>match[1]);
 if(!steps.length)return null;
 const input=String(message||"").trim();
 const match=input.match(/^(?:step\s*)?([1-5])\s+(done|complete|completed|finished|failed|stuck|blocked)(?:\b.*)?$/i)||input.match(/^(done|completed|finished|failed|stuck|blocked)\s+(?:on\s+)?(?:step\s*)?([1-5])(?:\b.*)?$/i);
 if(!match)return null;
 const number=Number(match[1])||Number(match[2]);
 const outcome=(/^(done|completed|finished|failed|stuck|blocked)$/i.test(match[1])?match[1]:match[2]).toLowerCase();
 const completed=/done|complete|finished/.test(outcome);
 const title=prior.content.match(/^Here's a (.+?) plan for (.+?):/i);
 const kind=title?.[1]||"task";
 const goal=title?.[2]||"your task";
 if(completed){
  const next=steps[number]||null;
  return {reply:next?"Good progress — step "+number+" is marked complete.\n\nNext, step "+(number+1)+": "+next+"\n\nWhen you've tried it, tell me whether it is done or blocked.":"All "+steps.length+" steps are marked complete. Check the final result against your original goal: "+goal+".",intent:"planning-progress",confidence:0.9,planType:kind,completedStep:number};
 }
 const current=steps[number-1];
 return {reply:"Step "+number+" is marked as blocked: "+current+"\n\nLet's avoid repeating the same attempt. First, identify the exact point that failed and the message or result you saw. Then split this step into a smaller check, fix that specific blocker, and retry only this step. The other plan steps stay unchanged.",intent:"planning-recovery",confidence:0.86,planType:kind,blockedStep:number};
}
export function runCoreEngine(message,{history=[]}={}){
 const text=String(message||"").trim();
 const continued=continuePlan(text,history);
 if(continued)return continued;
 if(!text)return {reply:"Send me a message and I'll help with the capabilities available in my independent core.",intent:"empty",confidence:1};
 if(/^(hi|hello|hey|hiya|good morning|good afternoon|good evening)[!. ]*$/i.test(text))
  return {reply:"Hello! I'm JARVIS. My independent core is online. I can handle basic calculations, structured task planning and core system checks without an external AI model.",intent:"greeting",confidence:1};
 if(/\b(what can you do|your capabilities|help menu)\b/i.test(text)||/^help me[!. ]*$/i.test(text))
  return {reply:"My independent core currently supports:\n• Arithmetic with brackets and standard operators.\n• Structured five-step task plans.\n• Basic intent detection and input validation.\n• Persistent knowledge and saved lessons through JARVIS's existing database.\n\nOpen-ended conversation, live research and advanced code generation still require a language model. I won't pretend otherwise.",intent:"capabilities",confidence:1};
 let natural;
 try { natural=evaluateNaturalCalculation(text); }
 catch(error) { return {reply:"I recognised a calculation, but couldn't safely evaluate it: "+error.message,intent:"calculation",confidence:0.9}; }
 if(natural){
  if(!Number.isFinite(natural.result))return {reply:"The result is outside the supported range.",intent:"calculation",confidence:0.9};
  return {reply:natural.expression+" = "+Number(natural.result.toPrecision(12)),intent:natural.kind,confidence:0.99};
 }
 const expression=extractExpression(text);
 if(expression){try{return {reply:expression+" = "+evaluateExpression(expression),intent:"calculation",confidence:0.99};}catch(error){return {reply:"I recognised a calculation, but couldn't safely evaluate it: "+error.message,intent:"calculation",confidence:0.9};}}
 if(/\b(plan|break down|steps to|how do i|how can i|help me plan)\b/i.test(text)||/^(?:make|create)\s+(?:a\s+)?plan\b/i.test(text)){
  const goal=identifyGoal(text);
  const plan=inferPlanType(goal);
  return {reply:"Here's a "+plan.name+" plan for "+goal+":\n"+plan.steps.map((step,index)=>(index+1)+". "+step).join("\n")+"\n\nCheck each step against your actual requirements; this is a deterministic template, not model-generated research.",intent:"planning",confidence:0.82,planType:plan.name};
 }
 return {reply:"My independent core is running, but this request needs language-model reasoning that isn't built into the deterministic engine yet. I haven't sent it to Cloudflare or used an AI API. I can currently calculate expressions and create basic task plans; broader reasoning, research and code generation are still being developed.",intent:"unsupported",confidence:0.35};
}
