import assert from 'node:assert/strict';
import { AiGate, AiBusyError, isQuotaError } from '../server/aiGate.mjs';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
// Deliberately accelerated minute (60ms) for local synthetic tests only.
const createProvider = () => {
  const begins=[]; let active=0, peak=0, refused=0, calls=0;
  return {
    stats: () => ({calls, peak, refused}),
    invoke: async (id) => {
      calls++;
      const now=Date.now();
      while (begins.length && begins[0] <= now-60) begins.shift();
      if(begins.length>=10){refused++;throw new Error('429 RESOURCE_EXHAUSTED');}
      begins.push(now);active++;peak=Math.max(peak,active);
      await sleep(8);active--;return id;
    }
  };
};
for (const count of [10,50,150]) {
  const before=createProvider();
  const original=await Promise.allSettled(Array.from({length:count},(_,id)=>before.invoke(id)));
  const after=createProvider();
  const gate=new AiGate({rpm:10, concurrency:3, queueLimit:16, waitMs:25, windowMs:60, cooldownMs:60});
  const settled=await Promise.allSettled(Array.from({length:count},(_,id)=>gate.run(()=>after.invoke(id))));
  const ok=settled.filter(r=>r.status==='fulfilled').length;
  settled.forEach((r,id)=>r.status==='fulfilled'?assert.equal(r.value,id):assert.ok(r.reason instanceof AiBusyError));
  assert.equal(after.stats().refused,0);
  assert.ok(after.stats().peak<=3);
  console.log(JSON.stringify({count, baseline:before.stats(), baselineCompleted:original.filter(r=>r.status==='fulfilled').length, fixed:after.stats(), fixedCompleted:ok, controlledBusy:count-ok}));
}
// A single upstream quota failure must pause the entire process.
const gate=new AiGate({rpm:10, concurrency:3, queueLimit:16, waitMs:100, windowMs:60, cooldownMs:40});
let calls=0;
const quota=await Promise.allSettled(Array.from({length:150},()=>gate.run(async()=>{
  calls++;gate.pause();throw new Error('429 RESOURCE_EXHAUSTED');
})));
assert.equal(calls,1);assert.ok(quota.every(r=>r.status==='rejected'));
await sleep(45);assert.equal(await gate.run(async()=>123),123);
assert.equal(isQuotaError({status:429}),true);
assert.equal(isQuotaError(new Error('RESOURCE_EXHAUSTED')),true);
assert.equal(isQuotaError(new Error('401 unauthorized')),false);
console.log('Quota cooldown and recovery: passed');
// 150 independent simulated users, two AI stages each. A deliberately
// paced cohort (one new request per scheduled slot) models staggered testing.
// A small wave of two at a time stays under the gate's wait budget.
const paced=new AiGate({rpm:10, concurrency:3, queueLimit:16, waitMs:100, windowMs:60, cooldownMs:60});
const provider=createProvider();
let done=0;
for(let first=0;first<150;first+=2) {
  const ids=[first,first+1];
  const questions=await Promise.all(ids.map(id=>paced.run(()=>provider.invoke('q'+id))));
  assert.deepEqual(questions,ids.map(id=>'q'+id));
  const plans=await Promise.all(ids.map(id=>paced.run(()=>provider.invoke('p'+id))));
  assert.deepEqual(plans,ids.map(id=>'p'+id));
  done+=ids.length;
}
assert.equal(done,150);assert.equal(provider.stats().calls,300);assert.equal(provider.stats().refused,0);
console.log(JSON.stringify({pacedUsers:done, ...provider.stats()}));
