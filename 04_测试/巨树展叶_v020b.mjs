import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sprout,window09,progress} from '../demo/资产/模型/v020b/slope/buds.mjs';
const {anchors}=JSON.parse(readFileSync(new URL('../demo/资产/模型/v014/scene.json',import.meta.url)));
const key=a=>a.slice(0,3).map(v=>v.toFixed(6)).join(',');
const points=new Map(Object.entries(anchors).filter(([k])=>k.startsWith('ANC_02_Bud.'))
 .map(([k,m])=>[key(m.map(row=>row[3])),k]));
const {stems,leaves}=sprout(anchors);
assert.deepEqual(sprout(anchors),{stems,leaves});
const peak=progress(0,.8,2);
assert(peak>.5&&peak<.8);
assert.equal(progress(peak,.4,0),peak);
assert(progress(peak,.4,1)>peak-.03);
assert.equal(progress(peak,0,0),0);
assert.equal(progress(peak,.6,-10),0);
const roots=new Set(),nodes=new Map();
const [left,bottom,width,height]=window09;
assert(bottom>=1256);
function inside([x,y,z],r){
 const d=4.8-z,u=1472+2011.73*x/d,v=974.14+2011.73*(1.07-y)/d;
 const my=153.6+.342*(974.14-v)+1952/d;
 assert(u-r>left&&u+r<left+width&&1648-v-r>bottom&&1648-v+r<bottom+height,[u,v,r]);
 assert(my-.35*r>160&&my+.35*r<550);
}
for(const s of stems){
 if(points.has(key(s.a))){
  roots.add(points.get(key(s.a)));assert.equal(s.wa,0);
 }else{
  const parent=nodes.get(key(s.a));
  assert(parent&&parent.end<=s.start&&parent.wb===s.wa);
 }
 assert(s.start>=.1&&s.end>s.start&&s.end<1);
 inside(s.b,5);
 nodes.set(key(s.b),s);
}
assert(roots.size>=4&&roots.size<=15);
let lit=0,shade=0;
for(const l of leaves){
 const parent=nodes.get(key(l.base));
 assert(parent&&l.start>=parent.end&&l.flex===parent.wb);
 assert(l.end>l.start&&l.end<1);
 assert(Math.abs(Math.hypot(...l.dir)-1)<1e-5);
 assert(l.length>.1&&l.length<.77);
 inside(l.base,6);
 inside(l.base.map((v,i)=>v+l.dir[i]*l.length),8);
 if(l.light>.63)lit++;
 if(l.light<.42)shade++;
}
assert(lit>leaves.length*.05&&shade>leaves.length*.1);
console.log({buds:roots.size,stems:stems.length,leaves:leaves.length,lit,shade});
