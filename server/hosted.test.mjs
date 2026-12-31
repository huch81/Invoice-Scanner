import test from "node:test";
import assert from "node:assert/strict";
import { createHostedHandler } from "./hosted.mjs";
import { VALIDATE } from "./validation.mjs";
const env={APP_ORIGIN:"https://preview.example.test",APP_ACCESS_TOKEN:"synthetic_test_token_00000000000000",GEMINI_API_KEY:"synthetic-do-not-deploy"};
const auth="Basic "+Buffer.from("app:"+env.APP_ACCESS_TOKEN).toString("base64");
const path=env.APP_ORIGIN+"/api/test";
const valid={"base64Data":"data:image/png;base64,AA=="};
const post=(body=valid,options={})=>new Request(path,{method:"POST",headers:{"Content-Type":"application/json",Authorization:auth,Origin:env.APP_ORIGIN,...options},body:JSON.stringify(body)});
test("hosted API rejects missing configuration, without calling provider",async()=>{
 const handler=createHostedHandler({env:{},validate:VALIDATE,byteLimit:1000,invoke:()=>assert.fail()});
 assert.equal((await handler(post())).status,503);
});
test("hosted API blocks anonymous, wrong origin, invalid media and invalid input",async()=>{
 const handler=createHostedHandler({env,validate:VALIDATE,byteLimit:1000,invoke:()=>assert.fail()});
 assert.equal((await handler(post(valid,{Authorization:""}))).status,401);
 assert.equal((await handler(post(valid,{Origin:"https://other.example.test"}))).status,403);
 assert.equal((await handler(post(valid,{"Content-Type":"text/plain"}))).status,415);
 assert.equal((await handler(post({unexpected:true}))).status,400);
 assert.equal((await handler(post({x:"a".repeat(2000)}))).status,413);
 assert.equal((await handler(new Request(path,{headers:{Authorization:auth}}))).status,200);
});
test("hosted API calls mock only for authorized requests, limits usage and hides provider errors",async()=>{
 let calls=0;
 const handler=createHostedHandler({env,validate:VALIDATE,byteLimit:1000,invoke:async(key,body)=>{assert.equal(key,env.GEMINI_API_KEY);assert.deepEqual(body,valid);++calls;return {mock:true};}});
 for(let i=0;i<12;i++)assert.deepEqual(await (await handler(post())).json(),{mock:true});
 assert.equal((await handler(post())).status,429);assert.equal(calls,12);
 const failing=createHostedHandler({env,validate:VALIDATE,byteLimit:1000,invoke:()=>{throw new Error(env.GEMINI_API_KEY);}});
 const result=await failing(post());assert.equal(result.status,502);assert.ok(!(await result.text()).includes(env.GEMINI_API_KEY));
});
test("deployed adapter loads and fails closed when no secrets configured",async()=>{
 delete process.env.GEMINI_API_KEY;delete process.env.APP_ACCESS_TOKEN;delete process.env.APP_ORIGIN;
 const endpoint = (await import("../netlify/functions/analyze-invoice.mjs")).default;
 assert.equal((await endpoint(post())).status,503);
});
