import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {Exchange as Reference, MAX_FLIGHTS} from '../demo/reciprocity.js';
const file=new URL('../demo/资产/模型/v020f/regions.mjs',import.meta.url);
assert.ok(existsSync(file),'V020f 尚未接入全场景分区调度');
const {Exchange,zones,Quality}=await import(file);
const close=(a,b,info='守恒')=>assert.ok(Math.abs(a-b)<1e-9,info+' '+a+' '+b);
const sum=a=>a.reduce((p,q)=>p+q,0);
assert.equal(zones.length,7);
assert.equal(new Set(zones.map(z=>z.id)).size,zones.length);
close(sum(zones.map(z=>z.capacity)),1);
const states=['E','B','spent','supplied','toRock','toBody','time','amount','serial','progress','received','landed'];
function check(x,ref){
 for(const name of states)assert.equal(x[name],ref[name],name+' 不应受区域与显示影响');
 assert.equal(x.flights.length,ref.flights.length);
 const a=x.field;
 const outbound=new Float64Array(zones.length);
 for(let i=0;i<x.flights.length;i++){
  const f=x.flights[i],node=a.packet(f);
  assert.equal(f.life,ref.flights[i].life);
  assert.equal(node.id,f.id);
  close(sum(node.shares),f.qty);
  for(let j=0;j<zones.length;j++){
   assert(node.shares[j]>=-1e-11);
   if(!f.incoming)outbound[j]+=node.shares[j];
  }
 }
 close(sum(a.stored),x.E);close(sum(a.pending),x.toRock);
 for(let j=0;j<zones.length;j++){
  close(outbound[j],a.pending[j]);
  assert(a.stored[j]>=-1e-10&&a.stored[j]+a.pending[j]<=zones[j].capacity+1e-10);
 }
 close(x.E+x.B+x.toRock+x.toBody+x.spent,.2+x.supplied);
 assert(x.flights.length<=MAX_FLIGHTS);
 assert(a.activeCount<=a.capacity&&a.capacity<=60);
 assert(a.activeCount<=x.flights.length);
}
const many=new Set();let peak=0,peakF=0,low=0;
for(const fps of [30,60]){
 const x=new Exchange(),ref=new Reference(),a=x.field;
 const refs=a.slots.slice(),stamp=new Map();
 let previous=-1;
 for(let i=0;i<fps*144;i++){
  if(i===fps*48)a.tier=2;
  if(i===fps*94)a.tier=0;
  x.advance(1/fps,true);ref.advance(1/fps,true);
  check(x,ref);
  if(previous!==x.serial){
   previous=x.serial;
   if(x.phase==='out')many.add(a.focus);
  }
  for(const f of x.flights){
   const p=a.packet(f),key=[p.zone,p.left,p.shown,p.serial].join(',');
   if(stamp.has(f.id))assert.equal(stamp.get(f.id),key,'途中换源或改变已发出的可见名额');
   else stamp.set(f.id,key);
  }
  if(i>fps*50&&i<fps*94)low=Math.max(low,a.activeCount);
  peak=Math.max(peak,a.activeCount);peakF=Math.max(peakF,x.flights.length);
 }
 assert(a.stored.every(v=>v>0),'所有区都应参与');
 assert(a.slots.every((s,i)=>s===refs[i]),'分配槽位被替换');
 assert(a.activeCount>0);
 x.reset();check(x,new Reference());
 assert.equal(x.field.activeCount,0);
}
assert(many.size>=4,'持续呼吸应轮换环境重心');
assert(peak<peakF&&low<peak&&peak>=8);
console.log('自动循环与原账本逐帧一致，重心', [...many], '峰值 在途/抽样/降级',peakF,peak,low);
{
 const a=new Exchange(),b=new Reference();
 const run=(phase,t)=>{
  a.begin(phase);b.begin(phase);
  a.advance(t);b.advance(t);
  check(a,b);
 };
 run('in',2);assert.equal(a.flights.length,0);
 run('out',2);
 const started=a.flights.map(f=>[f.id,f.qty]);
 assert(started.length>0);
 run('in',.16);
 for(const f of a.flights.filter(f=>!f.incoming)){
  assert.equal(f.qty,started.find(s=>s[0]===f.id)[1]);
 }
 run('in',1.84);run('out',.2);
 const frozen=JSON.stringify(a.field.stored),time=a.time;
 a.connected=b.connected=false;a.advance(3,true);b.advance(3,true);
 assert.equal(a.time,time);assert.equal(JSON.stringify(a.field.stored),frozen);
 a.connected=b.connected=true;
 for(let i=0;i<100;i++)run(i%2?'in':'out',.055+.014*(i%7));
 run('rest',3.9);assert.equal(a.flights.length,0);assert.equal(a.field.activeCount,0);
 assert(a.field.near.every(x=>Math.abs(x)<.05),'停下时环境风应松开');
 console.log('空吸、两秒急转、失联冻结、100 次换向与余光抵达通过');
}
{
 const x=new Exchange(),a=x.field;
 x.begin('out');x.advance(.44);
 assert(a.near[1]>.18&&a.far[1]<.04,'呼气由双手先开始');
 x.advance(3.15);assert(a.far[1]>.23,'深呼吸抵达树冠');
 x.advance(1.2);x.begin('in');x.advance(.5);
 assert(a.far[0]>a.near[0]+.06,'吸气由树冠回流');
 x.advance(1.27);assert(a.near[0]>.25);
 x.reset();assert([...x.field.near,...x.field.far].every(x=>x===0));
 console.log('吸气归掌、呼气及远与清零通过');
}
{
 const q=new Quality();
 for(let i=0;i<120;i++)q.update(1/30);
 assert.equal(q.tier,0);
 q.update(.299);assert.equal(q.tier,0);
 for(let i=0;i<100;i++)q.update(.062);
 assert.equal(q.tier,2);
 for(let i=0;i<48;i++)q.update(1/30);
 assert(q.tier>0);
 for(let i=0;i<420;i++)q.update(1/30);
 assert.equal(q.tier,0);
 console.log('持续负载分级退让与滞后恢复通过');
}

{
 const x=new Exchange(),f=x.field;
 assert(f.memory instanceof Float32Array&&f.memory.length===7,'区域应保留受赠后的局部生机');
 let last=0,peak=0;
 for(let i=0;i<150;i++){
  x.advance(1/30,true);
  if(!x.E)assert(f.memory.every(v=>v===0),'未抵达不能让植物先复苏');
  peak=Math.max(peak,Math.abs(f.memory[0]-last));last=f.memory[0];
 }
 assert(f.memory[0]>f.memory[1]+.12&&peak<.027);
 const moss=f.memory[0];
 x.begin('rest');x.advance(5);
 assert(f.memory[0]>=moss*.88,'停顿不清空');
 x.advance(475,true);
 assert(f.memory.every(z=>z<=1&&z>=0));
 close(sum(f.stored),x.E);
 assert(f.stored.every((s,i)=>s>=0&&s+f.pending[i]<=zones[i].capacity+1e-10));
 x.reset();assert(f.memory.every(v=>v===0));
 console.log('分区累积、先后顺序与 8 分钟容量检查通过',peak);
}

{
 // A displayed burst can empty over time, but a change in load must never
 // evict older samples. Holding and reversing also keeps the chosen bank.
 const x=new Exchange(),a=x.field;
 x.begin('out');x.advance(.76);
 const bank=a.focus,paths=x.flights.map(f=>[f.id,a.packet(f).zone,a.packet(f).shown]);
 x.begin('in');x.advance(.17);x.begin('out');x.advance(.06);
 assert.equal(a.focus,bank);
 for(const f of x.flights){
  const previous=paths.find(p=>p[0]===f.id);
  if(previous)assert.deepEqual([a.packet(f).zone,a.packet(f).shown],previous.slice(1));
 }
 assert.equal(a.capacity,17,'调度标示的全景上限应和最高画质相符');
 const q=new Quality();
 q.update(.3);assert.equal(q.tier,0,'一次停顿不降档');
 for(let i=0;i<14;i++)q.update(.3);
 assert.equal(q.tier,2,'持续极慢帧也要降档');
 console.log('短促换气、全景上限与极慢帧退让通过');
}

{
 // Repeated very short squeezes under a fluctuating frame rate, starting
 // from a mature lake. Keep the last packets when new samples are throttled.
 const x=new Exchange(),ref=new Reference(),q=new Quality();
 x.advance(480,true);ref.advance(480,true);check(x,ref);
 const handover=new Map(),bursts=[.21,.32,2,.13,.68,2.9,1.6,.07,.19,4.7,.92,.12];
 const intervals=[.031,.036,.048,.067,.08,.102,.221,.3,.043,.01];
 let acc=0,turn=0,maxVisible=0,peakError=0;
 for(let i=0;i<2200;i++){
  if(acc<=0){
   const p=turn%2?'out':'in';
   x.begin(p);ref.begin(p);acc=bursts[turn%bursts.length];turn++;
  }
  const dt=(i%750)<280?intervals[i%intervals.length]:1/30;
  x.field.tier=q.update(dt);x.advance(dt);ref.advance(dt);
  check(x,ref);acc-=dt;
  const current=new Set();
  for(const f of x.flights){
   current.add(f.id);
   const p=x.field.packet(f),snap=handover.get(f.id);
   if(snap){
    assert.equal(p.zone,snap.zone);assert.equal(p.shown,snap.shown);
    if(f.serial!==x.serial)assert.equal(f.qty,snap.qty);
   }
   handover.set(f.id,{zone:p.zone,shown:p.shown,qty:f.qty});
  }
  for(const k of handover.keys())if(!current.has(k))handover.delete(k);
  maxVisible=Math.max(maxVisible,x.field.activeCount);
  peakError=Math.max(peakError,Math.abs(sum(x.field.stored)-x.E));
 }
 x.begin('rest');ref.begin('rest');x.advance(6);ref.advance(6);check(x,ref);
 assert.equal(x.field.top,MAX_FLIGHTS);assert.equal(x.field.activeCount,0);
 assert.equal(new Set(x.field.free).size,MAX_FLIGHTS);
 console.log('繁茂后不规则连续换向与全部名额回收通过',{turn,maxVisible,peakError});
}
