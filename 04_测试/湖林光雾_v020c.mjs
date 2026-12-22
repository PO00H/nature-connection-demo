import assert from 'node:assert/strict';
import {Exchange} from '../demo/reciprocity.js';
import {existsSync} from 'node:fs';
const file=new URL('../demo/资产/模型/v020c/climate.mjs',import.meta.url);
assert(existsSync(file),'缺少独立的光雾响应');
const {Climate}=await import(file);
const x=new Exchange(),a=new Climate();
const states=[];
function step(dt=1/30,auto=true){
 x.advance(dt,auto);
 const old=[x.E,x.B,x.time,x.phase,x.flights.length];
 a.update(x,0,false);
 assert.deepEqual([x.E,x.B,x.time,x.phase,x.flights.length],old);
 for(const f of ['bank','wood','sky','draw','give'])assert(a[f]>=0&&a[f]<=1,f);
}
let last=0,pull=0,send=0;
for(let i=1;i<=960;i++){
 step();
 if(i%120===0)states.push([a.bank,a.wood,a.sky].map(v=>+v.toFixed(3)));
 assert(Math.abs(a.sky-last)<.025);
 last=a.sky;pull=Math.max(pull,a.draw);send=Math.max(send,a.give);
}
assert(states[0][0]>states[0][2]&&states[1][0]>states[1][1]);
assert(a.bank>.8&&a.wood>.78&&a.sky>.7&&pull>.7&&send>.7);
const snap={...a};
a.update(x,0,false);assert.deepEqual({...a},snap);
x.begin('in');step(.52,false);x.begin('out');step(.3,false);
assert(a.draw>0&&a.give>0);
const before=a.sky;
x.begin('rest');step(2,false);assert(a.sky>before-.15);
a.update(x,0,true);assert.equal(a.sky,0);
x.reset();a.update(x,1,false);assert.equal(a.bank+a.sky+a.wood+a.draw+a.give,0);
console.log('每 4 秒，近岸、枝干、天光',states);
