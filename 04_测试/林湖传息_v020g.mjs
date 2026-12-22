import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {Exchange as F} from '../demo/资产/模型/v020f/regions.mjs';
const source=new URL('../demo/资产/模型/v020g/flow.mjs',import.meta.url);
assert(existsSync(source),'缺少 V020g 风、雾、水和植被共用的传递时序');
const {Exchange,STEPS}=await import(source);
function power(x,s,dir){
 const k=Math.round(STEPS*s)*4+(dir==='in'?2:0),m=x.wind.samples;
 return (m[k]+m[k+1])*.5;
}
const close=(a,b)=>assert(Math.abs(a-b)<1e-9,a+' vs '+b);
const layers=[0,.12,.26,.39,.53,.68,.84,1];
function match(x,f){
 for(const key of ['E','B','toBody','toRock','received','landed','supplied','spent','amount','time','serial'])assert.equal(x[key],f[key],key);
 assert.deepEqual(x.field.stored,f.field.stored);
 assert.equal(x.flights.length,f.flights.length);
 assert.equal(x.field.focus,f.field.focus);
}
{
 const x=new Exchange(),f=new F(),samples=x.wind.samples;
 assert(samples instanceof Float32Array&&samples.length===4*(STEPS+1));
 let last=samples.slice(),delta=0;
 for(let i=0;i<5;i++){
  const peaks=layers.map(()=>[0,0]),phase=i%2?'in':'out';
  x.begin(phase);f.begin(phase);
  let next=0;
  for(let k=0;k<Math.floor(x.duration*120);k++){
   x.advance(1/120);f.advance(1/120);
   if(k%4===0)match(x,f);
   assert.strictEqual(samples,x.wind.samples);
   for(let j=0;j<samples.length;j++){
    assert(samples[j]>=0&&samples[j]<=1.001);
    delta=Math.max(delta,Math.abs(samples[j]-last[j]));
   }
   last.set(samples);
   for(let j=0;j<layers.length;j++){
    const v=power(x,layers[j],phase);
    if(v>peaks[j][0])peaks[j]=[v,x.elapsed];
   }
   if(k===56)next=power(x,phase==='in'?1:0,phase==='in'?'out':'in');
  }
  assert(next<.19,'上一口的主光不能压住新的起点');
  if(phase==='in')peaks.reverse();
  assert(peaks.every(([v,t],j)=>v>.46&&(!j||t-peaks[j-1][1]>.17)));
  assert(peaks[0][1]<.74&&peaks.at(-1)[1]>x.duration*.75&&peaks.at(-1)[1]<x.duration-.23);
  console.log(phase,peaks.map(v=>+v[1].toFixed(2)).join(' '));
 }
 assert(delta<.052,'每个子步响应突跳 '+delta);
 x.reset();assert(samples.every(v=>v===0));
 x.begin('in');x.advance(2);
 assert(samples.every(v=>v===0),'空吸不产生完整回流');
}
{
 const x=new Exchange(),f=new F();
 const run=(p,t)=>{x.begin(p);f.begin(p);x.advance(t);f.advance(t);match(x,f)};
 run('out',4.48);run('in',2);
 const wave=x.wind.samples.slice();
 x.connected=false;x.advance(3);assert.deepEqual(x.wind.samples,wave);
 x.connected=true;run('out',1.03);
 assert(power(x,0,'in')>.45,'短吸后仍要有余波抵达手心');
 assert(power(x,.20,'out')>.33,'新一口的风同时向外传递');
 for(let i=0;i<180;i++)run(i%2?'out':'in',.07+.047*(i%12));
 run('rest',6);
 assert(x.wind.samples.every(v=>v<.001),'停下后余波要自行消散');
 const slow=new Exchange(),fast=new Exchange();
 for(let i=0;i<14400;i++){
  slow.advance(1/30,true);
  fast.advance(1/60,true);fast.advance(1/60,true);
  if(i%40===0)assert.deepEqual(slow.wind.samples,fast.wind.samples);
 }
 close(fast.E,slow.E);
 assert(slow.wind.samples.every(v=>v<=1&&v>=0));
 console.log('七区储量、短吸与换向、空吸、暂停重置和 8 分钟同刻对照通过');
}

{
 // A short reversal can place two full crests on the same patch of water.
 // They must cross without either an exposure spike or an erased direction.
 let crossings=0;
 for(const span of [2,.75,.38,.19,1.08]){
  const x=new Exchange(),f=new F();x.advance(40,true);f.advance(40,true);
  let peak=0;
  for(let i=0;i<Math.floor(24/span);i++){
   const phase=i%2?'out':'in';
   x.begin(phase);f.begin(phase);
   for(let j=0;j<span*120;j++){
    x.advance(1/120);f.advance(1/120);
    const m=x.wind.samples;
    for(let k=0;k<m.length;k+=4){
     for(let side=0;side<2;side++){
      const out=m[k+side],take=m[k+side+2];
      peak=Math.max(peak,out+take);
      if(out>.23&&take>.23)crossings++;
     }
    }
   }
   match(x,f);
  }
  assert(peak<=1.000001,'换向处的光强叠加 '+span+'s '+peak);
 }
 assert(crossings>0);
 console.log('五种短换向重放均保留双向余波，单侧总强度有界');
}
