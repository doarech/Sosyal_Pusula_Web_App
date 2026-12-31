import assert from 'node:assert/strict';
import { AiModelRouter, AiDailyQuotaError, isDailyQuotaError, pacificDay } from '../server/aiRouter.mjs';
import { AiBusyError } from '../server/aiGate.mjs';
const H='gemini-4-hydrogen', F='gemini-3.5-flash-lite';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const config=(now,extra={})=>({
  now,
  primary:{model:H,rpd:20,gate:{rpm:4,windowMs:60,concurrency:2,queueLimit:2,waitMs:100,cooldownMs:50},...extra.primary},
  fallback:{model:F,rpd:500,gate:{rpm:12,windowMs:60,concurrency:3,queueLimit:16,waitMs:100,cooldownMs:50},...extra.fallback},
});
// Count every call, prefer primary until daily budget runs out.
const router=new AiModelRouter(config(()=>Date.now()));
const calls=[];
for(let i=0;i<300;i++) {
  const model=await router.run(async(model)=>{calls.push(model);return model;});
  assert.equal(model,i<20?H:F);
}
assert.equal(calls.filter(m=>m===H).length,20);
assert.equal(calls.filter(m=>m===F).length,280);
console.log('300 staged calls: Hydrogen 20, Flash-Lite 280');
// Provider daily quota may be consumed by another caller before our cap.
const daily=new AiModelRouter(config(()=>Date.now()));
let firstCount=0, backupCount=0;
async function provider(model) {
  if(model===H){firstCount++;throw Object.assign(new Error('429 GenerateRequestsPerDayPerProjectPerModel-FreeTier'),{status:429});}
  backupCount++;return 'fallback';
}
for(let i=0;i<5;i++) assert.equal(await daily.run(provider),'fallback');
assert.equal(firstCount,1);assert.equal(backupCount,5);
console.log('Provider daily-quota response: fallback without repeated Hydrogen calls');
// Minute quota gets temporary cooldown, then primary is preferred again.
const minute=new AiModelRouter(config(()=>Date.now()));
assert.equal(await minute.run(async(model)=>{
  if(model===H)throw Object.assign(new Error('RESOURCE_EXHAUSTED per minute'),{status:429});
  return model;
}),F);
assert.equal(await minute.run(async(model)=>model),F);
await sleep(70);
assert.equal(await minute.run(async(model)=>model),H);
console.log('Temporary cooldown: primary resumes');
// Authentication errors cannot be masked by fallback.
const auth=new AiModelRouter(config(()=>Date.now()));
let authCalls=0;
await assert.rejects(auth.run(async()=>{authCalls++;throw Object.assign(new Error('401 Unauthorized'),{status:401});}),/401/);
assert.equal(authCalls,1);
console.log('Authentication failure: no fallback');
// Both daily quotas depleted = a controlled error, no more provider calls.
const both=new AiModelRouter(config(()=>Date.now(),{primary:{rpd:1},fallback:{rpd:1}}));
assert.equal(await both.run(async(m)=>m),H);
assert.equal(await both.run(async(m)=>m),F);
await assert.rejects(both.run(async()=>{throw new Error('unexpected');}),AiDailyQuotaError);
console.log('Both models exhausted: controlled daily error');
// Pacific day changes over midnight rather than user's local midnight.
let offset=0;const fixed=Date.UTC(2026,11,31,7,59,50);
const started=Date.now();
const reset=new AiModelRouter(config(()=>fixed+offset+Date.now()-started,{primary:{rpd:1},fallback:{rpd:1}}));
assert.notEqual(pacificDay(fixed),pacificDay(fixed+120000));
assert.equal(await reset.run(async(m)=>m),H);
assert.equal(await reset.run(async(m)=>m),F);
offset+=120000;
assert.equal(await reset.run(async(m)=>m),H);
console.log('Pacific midnight resets local daily budgets');
// Burst traffic never sends uncontrolled calls. Two separate start schedules.
const burst=new AiModelRouter(config(()=>Date.now()));
let n=0;
const results=await Promise.allSettled(Array.from({length:150},(_,id)=>burst.run(async(model)=>{n++;await sleep(8);return {id,model};})));
for(let id=0;id<results.length;id++){
  const r=results[id];if(r.status==='fulfilled')assert.equal(r.value.id,id);else assert.ok(r.reason instanceof AiBusyError);
}
assert.ok(n<150);
assert.ok(results.some(r=>r.status==='fulfilled'&&r.value.model===F));
console.log('150 simultaneous synthetic requests: '+n+' admitted; remainder controlled backpressure');
assert.equal(isDailyQuotaError({message:'429 GenerateRequestsPerDayPerProjectPerModel-FreeTier'}),true);
assert.equal(isDailyQuotaError({message:'429 requests per minute'}),false);
