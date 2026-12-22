import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {Exchange} from '../demo/reciprocity.js';
const root=new URL('../demo/资产/模型/v020e/',import.meta.url);
assert.ok(existsSync(new URL('opening.mjs',root)),'缺少慢放开场');
const {opening}=await import(new URL('opening.mjs',root));
const el={};
const doc={getElementById(id){
 if(el[id])return el[id];
 const node=new EventTarget();
 node.click=()=>node.dispatchEvent(new Event('click'));
 node.setAttribute=(k,v)=>{node[k]=v};
 return el[id]=node;
}};
const replay=opening(doc);
let pauses=0;
const x=new Exchange();
el.restart.addEventListener('click',()=>x.reset());
el.pause.addEventListener('click',()=>pauses++);
assert.equal(replay(.03,x,false),.03);
x.advance(.23,true);
el.opening.click();
assert.equal(x.time,0);
assert.equal(el.auto.checked,true);
const full=new Exchange();
for(let f=0;f<1000&&pauses===0;f++){
 const dt=replay(1/30,x,false);
 assert(dt>=0&&dt<=.012);
 x.advance(dt,true);
 full.advance(dt,true);
}
assert.equal(pauses,1);
assert(Math.abs(x.time-5.6)<.009);
assert.equal(x.E,full.E);
assert.equal(replay(.03,x,false),.03);
el.opening.click();el.restart.click();
assert.equal(replay(.03,x,false),.03);
el.opening.click();el.auto.checked=false;
assert.equal(replay(.03,x,false),.03);
replay(.04,x,true);
assert(el.opening.disabled);
console.log('开场回放、手动接管、重置与生机积累通过');

const willowURL=new URL('willow.png',root);
assert(existsSync(willowURL),'未烘焙网页巨树的柳树皮数据');
const {readFileSync}=await import('node:fs');
const {inflateSync}=await import('node:zlib');
const file=readFileSync(willowURL);
assert(file.length<4200000&&file.readUInt32BE(0)===0x89504e47);
assert.equal(file.readUInt32BE(16),2944);
assert.equal(file.readUInt32BE(20),1152);
const raw=inflateSync(file.subarray(41,41+file.readUInt32BE(33)));
let pixels=0,dark=0,silver=0;
for(let y=0;y<1152;y++){
 const off=y*(1+3*2944);
 assert.equal(raw[off],0);
 for(let i=off+1;i<off+1+3*2944;i+=3){
  if(!raw[i+2])continue;
  pixels++;
  if(raw[i]<90)dark++;
  if(raw[i]>170)silver++;
 }
}
assert(pixels>450000&&pixels<1800000,'巨树投影覆盖异常');
assert(dark>pixels*.023&&silver>pixels*.023,'失去树皮凹槽或亮脊层次');
console.log('巨树材质像素',pixels,'阴影',dark,'亮脊',silver);

const cliffURL=new URL('strata.mjs',root);
assert(existsSync(cliffURL),'缺少断崖层理与迎光岩台');
const {escarpment}=await import(cliffURL);
const p=[],faces=[],p2=[],f2=[];
escarpment.append(p,faces);escarpment.append(p2,f2);
assert.deepEqual(p,p2);assert.deepEqual(faces,f2);
assert(p.every(Number.isFinite)&&p.length%3===0&&faces.length%3===0);
assert(faces.length>300&&faces.length<60000&&faces.every(i=>i<p.length/3));
let left=0,right=0;
for(let i=0;i<p.length;i+=3){
 const z=4.8-p[i+2],u=.5+.683333*p[i]/z,h=.591107-1.220712*(p[i+1]-1.07)/z;
 assert(z>72&&z<225,'断崖需在巨树之后');
 if(u<.42&&h<.5)left++;
 if(u>.63&&h<.47)right++;
 assert(!(u>.53&&u<.636&&h<.42),'阻挡树后透光口');
}
assert(left>100&&right>100);
console.log('远崖岩台',faces.length/3,'面，左右高处顶点',left,right);

const motionURL=new URL('drift.mjs',root);
assert(existsSync(motionURL),'缺少风叶与微尘轨迹');
const {createField,streamSize}=await import(motionURL);
assert.equal(streamSize,12);
const field=createField(),copy=createField(),{blades,motes}=field;
const initial={time:0,reserve:0,draw:0,give:0,drift:0};
function screen(v,i){
 const d=4.8-v[i+2];
 return [.5+.683333*v[i]/d,.591107-1.220712*(v[i+1]-1.07)/d];
}
const alpha=(v,i)=>v[i+3];
const count=(v,min)=>{let n=0;for(let j=0;j<v.length;j+=streamSize)n+=alpha(v,j)>min;return n};
assert(blades.length<=72*12&&motes.length<=260*12);
field.sample(initial);
assert.equal(count(blades,.001),0);
const still={...initial,time:32,drift:3.7,reserve:.83};
field.sample(still);copy.sample(still);
assert.deepEqual(blades,copy.blades);assert.deepEqual(motes,copy.motes);
const atRest=blades.slice();
field.sample({...still,draw:1});
const inhale=blades.slice();
field.sample({...still,give:1});
let inward=0,lift=0,total=0;
for(let j=0;j<blades.length;j+=streamSize){
 if(Math.min(blades[j+3],inhale[j+3],atRest[j+3])<.12)continue;
 const a=screen(atRest,j),b=screen(inhale,j),c=screen(blades,j);
 if(Math.abs(a[0]-.5)<.08)continue;
 total++;
 if(Math.abs(b[0]-.5)<Math.abs(a[0]-.5))inward++;
 if(c[1]<a[1])lift++;
}
assert(total>=8&&inward>=total*.85&&lift>=total*.85,'吸气内收，呼气轻托');
const last=blades.slice(),lastDust=motes.slice();
let maxStep=0,maxAlpha=0,lo=100,hi=0;
for(let frame=0;frame<30*150;frame++){
 const time=frame/30;
 field.sample({time,reserve:Math.min(.93,time/26),draw:Math.max(0,Math.sin(.785*time)),
  give:Math.max(0,-Math.sin(.785*time)),drift:.119*time});
 assert(blades===field.blades&&motes===field.motes,'固定缓存不能随呼吸增长');
 if(frame%100===0)assert(blades.every(Number.isFinite)&&motes.every(Number.isFinite));
 let visible=count(blades,.18);
 if(time>30){lo=Math.min(lo,visible);hi=Math.max(hi,visible)}
 for(const [v,old] of [[blades,last],[motes,lastDust]]){
  for(let i=0;i<v.length;i+=streamSize){
   assert(v[i+3]>=0&&v[i+3]<=1);
   if(frame)maxAlpha=Math.max(maxAlpha,Math.abs(old[i+3]-v[i+3]));
   if(v[i+3]<=.004)continue;
   const [u,h]=screen(v,i);
   assert(!(Math.abs(u-.5)<.089&&h>.58),'人物胸口与双手区域必须留白');
   assert(h<.777&&4.8-v[i+2]>1.5);
   if(frame&&old[i+3]>.004){
    const [a,b]=screen(old,i);
    maxStep=Math.max(maxStep,Math.hypot(a-u,b-h));
   }
  }
  old.set(v);
 }
}
assert(maxStep<.012&&maxAlpha<.19,'叶片或微尘瞬移/骤显');
assert(lo>=9&&hi<=50&&hi-lo>=5,'避免均匀满屏');
assert(count(motes,.045)>=12);
field.sample(initial);field.sample(still);
assert.deepEqual(blades,atRest,'复看同一时刻不得重新随机');
console.log('150 秒叶片范围、最大步长、透明度变化',lo,hi,maxStep,maxAlpha);
