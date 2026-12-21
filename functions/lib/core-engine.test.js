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
