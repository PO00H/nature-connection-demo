import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {Exchange,zones} from '../demo/资产/模型/v020f/regions.mjs';
const path=new URL('../demo/资产/模型/v020f/paths.mjs',import.meta.url);
assert(existsSync(path),'尚未实现贴水路径');
const {trace,capture}=await import(path);
const body={
 palms:[[1281,1288,.11],[1663,1288,.13]],
 arms:[[[1281,1288,.11],[1342,1260,.12],[1372,1171,.15],[1304,1278,.12]],
       [[1663,1288,.13],[1596,1267,.16],[1550,1172,.17],[1648,1274,.16]]],
 cx:1460,cy:1211
};
const pt=new Float64Array(4),prev=pt.slice();
let maxJump=0,lowest=0,highest=2000,arms=0;
for(const id of [0,1,2,3,4,5]){
 const p={zone:id,palm:new Float32Array(3)};
 for(const left of [true,false])for(const incoming of [true,false])for(let k=0;k<12;k++){
  const f={start:k,offset:Math.sin(k),travel:1.21,dwell:.15,arm:.5,seed:k*1.14,incoming,life:incoming?1.86:1.21};
  p.palm[0]=NaN;p.left=left;
  const hand=body.palms[left?0:1];
  capture(f,p,body);
  for(let i=0;i<=600;i++){
   const age=i/600*f.life;
   trace(pt,f,p,age,body);
   assert(pt.every(Number.isFinite),'路径无效');
   assert(pt[2]>=0&&pt[2]<=1);
   if(i)maxJump=Math.max(maxJump,Math.hypot(pt[0]-prev[0],pt[1]-prev[1]));
   prev.set(pt);
   if(age<f.travel){
    lowest=Math.max(lowest,pt[1]);highest=Math.min(highest,pt[1]);
    assert(pt[1]>980&&pt[1]<1385,'不得过头或飞出湖岸');
    if(age>.43*f.travel&&age<.65*f.travel)assert(pt[1]>1105,'贴水');
   }else if(incoming){arms++;assert(pt[1]>1140&&pt[2]>.9)}
  }
  if(incoming){
   assert(Math.hypot(pt[0]-body.cx,pt[1]-body.cy)<.01,'入胸');
   trace(pt,f,p,f.travel,body);
   assert(Math.hypot(pt[0]-hand[0],pt[1]-hand[1])<17,'掌心汇入');
  }else{
   const x=hand[0];hand[0]+=87;
   capture(f,p,body);
   trace(pt,f,p,0,body);
   assert(Math.abs(pt[0]-x)<.001&&Math.abs(pt[1]-hand[1])<9,'呼气离掌后不得追随手移动');
   hand[0]=x;
  }
 }
}
assert(arms>0&&maxJump<6,'轨迹不可抽动 '+maxJump);
const x=new Exchange();x.advance(30,true);
assert(x.flights.filter(f=>x.field.packet(f).shown).length>0);
console.log('6 个近水起讫点、左右手、双向和运动连续性通过',{maxJump,highest,lowest});
