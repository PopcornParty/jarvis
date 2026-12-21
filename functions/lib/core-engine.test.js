import test from "node:test";
import assert from "node:assert/strict";
import {evaluateExpression,runCoreEngine} from "./core-engine.js";
test("independent core evaluates arithmetic with precedence and brackets",()=>{
 assert.equal(evaluateExpression("2 + 3 * 4"),14);
 assert.equal(evaluateExpression("(2 + 3) * 4"),20);
 assert.equal(evaluateExpression("-2^2"),-4);
 assert.equal(evaluateExpression("2^3^2"),512);
});
test("independent core rejects invalid expressions",()=>{
 assert.throws(()=>evaluateExpression("1/0"),/zero/);
 assert.throws(()=>evaluateExpression("process.exit()"),/Only numbers/);
 assert.throws(()=>evaluateExpression("2 + nope"),/Only numbers/);
});
test("independent core recognises greetings and capabilities",()=>{
 assert.equal(runCoreEngine("hello").intent,"greeting");
 assert.match(runCoreEngine("What can you do?").reply,/language model/);
});
test("independent core creates a bounded five-step plan",()=>{
 const result=runCoreEngine("Make a plan for testing my app");
 assert.equal(result.intent,"planning");
 assert.match(result.reply,/1\./);
 assert.match(result.reply,/5\./);
});
test("independent core is honest about unsupported requests",()=>{
 const result=runCoreEngine("Explain quantum field theory in detail");
 assert.equal(result.intent,"unsupported");
 assert.match(result.reply,/haven't sent it to Cloudflare/);
});

test("independent core handles natural percentage and square-root calculations",()=>{
 assert.equal(runCoreEngine("What is 20% of 80?").reply,"20% of 80 = 16");
 assert.equal(runCoreEngine("sqrt 144").reply,"√144 = 12");
 assert.match(runCoreEngine("square root of -9").reply,/negative number/);
});

test("independent core understands natural-language arithmetic",()=>{
 assert.equal(runCoreEngine("add 12 and 8").reply,"12 + 8 = 20");
 assert.equal(runCoreEngine("subtract 4 from 15").reply,"15 - 4 = 11");
 assert.equal(runCoreEngine("multiply 6 by 7").reply,"6 × 7 = 42");
 assert.equal(runCoreEngine("divide 18 by 3").reply,"18 ÷ 3 = 6");
 assert.match(runCoreEngine("divide 5 by 0").reply,/Division by zero/);
});

test("independent core calculates averages and medians",()=>{
 assert.equal(runCoreEngine("average of 10, 20, 30").reply,"Average of 10, 20, 30 = 20");
 assert.equal(runCoreEngine("median of 9 1 5").reply,"Median of 1, 5, 9 = 5");
 assert.equal(runCoreEngine("median of 2, 4, 8, 10").reply,"Median of 2, 4, 8, 10 = 6");
});

test("independent planner selects a useful testing workflow",()=>{
 const result=runCoreEngine("Make a plan for testing my app");
 assert.equal(result.intent,"planning");
 assert.match(result.reply,/testing plan/);
 assert.match(result.reply,/invalid inputs, empty states and boundary cases/);
 assert.match(result.reply,/regressions/);
});

test("independent planner selects a build workflow and extracts the goal",()=>{
 const result=runCoreEngine("Help me plan building a website");
 assert.equal(result.planType,"building");
 assert.match(result.reply,/building plan for building a website/);
 assert.match(result.reply,/Build one feature at a time/);
});

test("independent planner has specialised research and creator workflows",()=>{
 assert.equal(runCoreEngine("Plan research about renewable energy").planType,"research");
 assert.equal(runCoreEngine("Make a plan for a YouTube video").planType,"video");
 assert.equal(runCoreEngine("Help me plan revision for biology").planType,"study");
});

test("help me plan is not mistaken for the capabilities menu",()=>{
 const result=runCoreEngine("Help me plan building a website");
 assert.equal(result.intent,"planning");
 assert.equal(result.planType,"building");
});

test("independent planner advances when a step is completed",()=>{
 const plan=runCoreEngine("Make a plan for testing my app");
 const result=runCoreEngine("step 1 done",{history:[{role:"assistant",content:plan.reply}]});
 assert.equal(result.intent,"planning-progress");
 assert.equal(result.completedStep,1);
 assert.match(result.reply,/step 2:/);
 assert.match(result.reply,/Run the simplest happy-path journey/);
});

test("independent planner gives a recovery path when a step is blocked",()=>{
 const plan=runCoreEngine("Make a plan for testing my app");
 const result=runCoreEngine("step 3 failed",{history:[{role:"assistant",content:plan.reply}]});
 assert.equal(result.intent,"planning-recovery");
 assert.equal(result.blockedStep,3);
 assert.match(result.reply,/split this step into a smaller check/);
 assert.match(result.reply,/other plan steps stay unchanged/);
});

test("planner does not invent progress without a prior plan",()=>{
 const result=runCoreEngine("step 2 done");
 assert.equal(result.intent,"unsupported");
});
