import assert from 'node:assert/strict';
import {Cadence} from '../demo/资产/模型/v021/cadence.mjs';
for(const hz of [60,75,90,120,144,165,240]){
 for(const target of [30,60,0]){
  const clock=new Cadence(target);
  let count=0,prev=-1;
  for(let i=0;i<hz*20;i++){
   const ms=i*1000/hz;
   if(!clock.due(ms))continue;
   if(prev>=0)assert.ok(ms>prev);
   prev=ms;count++;
  }
  assert.ok(Math.abs(count-20*(target||hz))<=1,[hz,target,count]);
 }
}
const c=new Cadence(30);
assert.ok(c.due(0));assert.ok(!c.due(16));
assert.ok(c.due(12345));assert.ok(!c.due(12350));
c.reset();assert.ok(c.due(12351));
console.log('cadence: OK');
import {PatchClock} from '../demo/资产/模型/v021/cadence.mjs';
const patch=new PatchClock();
assert.equal(patch.refresh(0,1,.065),true);
assert.equal(patch.refresh(.033,1,.065),false);
assert.equal(patch.refresh(.066,1,.065),true);
assert.equal(patch.refresh(.095,1,.065),false);
assert.equal(patch.refresh(.095,1,.065),true,'pause settles the last skipped frame');
assert.equal(patch.refresh(.095,1,.065),false,'no work while paused');
assert.equal(patch.refresh(.095,2,.065),true,'revision');
assert.equal(patch.refresh(.005,2,.065),true,'restart');
patch.invalidate();
assert.equal(patch.refresh(.005,2,.065),true,'visible again');
console.log('patch: OK');
