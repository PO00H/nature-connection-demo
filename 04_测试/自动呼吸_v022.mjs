import assert from 'node:assert/strict';
import {Session} from '../demo/资产/模型/v022/score.mjs';

function balance(x){
 const sum=x.E+x.B+x.toBody+x.toRock+x.spent;
 assert.ok(Math.abs(sum-.2-x.supplied)<1e-7,'储量守恒 '+sum);
 assert.ok(Math.abs(x.field.stored.reduce((a,b)=>a+b,0)-x.E)<1e-7);
 assert.ok(x.flights.length<=48 && x.E>=-1e-8 && x.B>=-1e-8);
}
function run(hz,seconds,bpm=72,settle=60){
 const x=new Session();
 x.settle=settle;
 const rows=[];
 let last=0,prevLung=x.lung,prevDuration;
 for(let i=0;i<hz*seconds;i++){
  x.heart={bpm,phase:((x.time*bpm/60)+.29)%1,source:'sim'};
  x.advance(1/hz,true);
  if(x.serial!==last){
   last=x.serial;
   if(x.phase==='out')rows.push([x.time-x.elapsed,x.period,x.beats,x.heart.phase]);
   prevDuration=x.duration;
  }
  assert.equal(x.duration,prevDuration);
  assert.ok(Math.abs(x.lung-prevLung)<1.15/hz,'换气突变');
  prevLung=x.lung;
  balance(x);
 }
 return {x,rows};
}
const standard=run(60,195,72,120);
const rows=standard.rows;
assert.ok(rows[0][1]>=4&&rows[0][1]<5.6);
assert.ok(rows[1][1]>rows[0][1]&&rows[2][1]<rows[1][1],'开场有轻微快慢起伏');
assert.ok(rows.at(-1)[1]>7.5&&rows.at(-1)[1]<9.1);
assert.ok(Math.abs(rows.at(-1)[1]-60*10/72)<.045);
assert.ok(rows.slice(-3).every(r=>Math.min(r[3],1-r[3])<.07),'呼气逐步对齐估算心搏');
for(const bpm of [35,49,60,72,86,110,146,210]){
 for(const settle of [30,60,120]){
  const {rows:r}=run(30,settle+81,bpm,settle);
  const [,t,n]=r.at(-1);
  assert.equal(n,Math.round(bpm*8/60));
  assert.ok(Math.abs(t-60*n/bpm)<.08,[bpm,settle,t,n]);
  for(let i=1;i<r.length;i++)assert.ok(Math.abs(r[i][1]-r[i-1][1])<=1.16,'避免整口气跳速');
 }
}
for(const hz of [24,30,60,120]){
 const {x}=run(hz,95);
 assert.ok(Math.abs(x.time-95)<.001);
 balance(x);
}
const x=new Session();
assert.equal(x.settle,120);
x.heart={bpm:72,phase:0,source:'ble'};
x.advance(1,true);const duration=x.duration;
x.heart={bpm:150,phase:.9,source:'ble'};
x.advance(.9,true);
assert.equal(duration,x.duration);
const energy=x.supplied;
x.heart={bpm:null,phase:null,source:'lost'};
x.advance(140,true);
assert.ok(Math.abs(x.period-8)<.001 && !x.beats && x.supplied>energy);
x.begin('rest');x.begin('in');x.advance(2,false);
assert.equal(x.duration,3.52);
assert.ok(x.toBody>0);
x.begin('out');x.advance(.2,false);
assert.equal(x.duration,4.48);
assert.ok(x.toBody>0&&x.toRock>0);
balance(x);
x.reset();
assert.ok(!x.time&&!x.autoTime&&!x.E&&!x.flights.length&&x.phase==='rest');
x.advance(.1,true);
assert.equal(x.phase,'out');
console.log('渐缓、整拍、换向、守恒与失联均通过',rows.map(a=>+a[1].toFixed(2)));
