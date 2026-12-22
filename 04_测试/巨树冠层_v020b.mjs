import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {crown10} from '../demo/资产/模型/v020b/slope/crown10.mjs';
const {anchors}=JSON.parse(readFileSync(new URL('../demo/资产/模型/v014/scene.json',import.meta.url)));
const {stems,leaves}=crown10(anchors);
const key=a=>a.slice(0,3).map(v=>v.toFixed(6)).join(',');
const roots=new Set(Object.entries(anchors).filter(([k])=>k.startsWith('ANC_02_Bud.')).map(([,v])=>key(v.map(t=>t[3]))));
const seen=new Set(),nodes=new Map(),zones=new Set();
const project=([x,y,z])=>[1472+2011.73*x/(4.8-z),974.14+(1.07-y)*2011.73/(4.8-z)];
let bends=0,lit=0,shade=0;
for(const s of stems){
 if(roots.has(key(s.a))){
  seen.add(key(s.a));assert.equal(s.wa,0);
 }else{
  const p=nodes.get(key(s.a));
  assert(p&&p.end<=s.start&&s.wa===p.wb);
  if(s.width>.02&&p.width>.02){
   const d=q=>q.b.map((v,i)=>v-q.a[i]),a=d(p),b=d(s);
   if(a.reduce((v,f,i)=>v+f*b[i],0)<.96*Math.hypot(...a)*Math.hypot(...b))bends++;
  }
 }
 assert(s.start>=.1&&s.start<s.end&&s.end<1&&project(s.b)[1]<387);
 nodes.set(key(s.b),s);
}
for(const l of leaves){
 const p=nodes.get(key(l.base));
 assert(p&&p.end<=l.start&&p.wb===l.flex);
 assert(l.end>l.start&&l.end<1);
 const [u,v]=project(l.base);
 assert(v+2012*l.length*1.6/(4.8-l.base[2])<392);
 if(u>0&&u<2944&&v>0&&v<360)zones.add(Math.floor(u/736));
 if(l.light>.63)lit++;
 if(l.light<.42)shade++;
}
assert.equal(zones.size,4,'四个区段都应有树冠');
assert(seen.size>35&&seen.size<120&&bends>250);
assert(lit>leaves.length*.05&&shade>leaves.length*.1);
assert(stems.length*6+leaves.length*12<330000);
assert.deepEqual(crown10(anchors).leaves.slice(0,5),leaves.slice(0,5));
console.log({buds:seen.size,stems:stems.length,leaves:leaves.length,lit,shade,bends});
// Validate the fine connections against the exported Twigs mesh, including
// the little twigs that disappear at the native pixel size.
const glb=readFileSync(new URL('../demo/资产/模型/v014/lake.glb',import.meta.url));
const end=20+glb.readUInt32LE(12);
const doc=JSON.parse(glb.subarray(20,end));
const prim=doc.meshes[doc.nodes.find(n=>n.name==='Twigs').mesh].primitives[0];
function values(i){
 const a=doc.accessors[i],v=doc.bufferViews[a.bufferView];
 const Type={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
 return new Type(glb.buffer,glb.byteOffset+end+8+(v.byteOffset||0)+(a.byteOffset||0),a.count*(a.type==='VEC3'?3:1));
}
const {supports}=await import('../demo/资产/模型/v020b/slope/crown10.mjs');
assert.equal(typeof supports,'function','需要从现有末枝连续连接至芽点');
const ties=supports(values(prim.attributes.POSITION),values(prim.indices),stems);
assert.equal(ties.filter(t=>seen.has(key(t.b))).length,seen.size);
assert(ties.every(t=>t.wa===0&&t.wb===0&&t.width>.016&&t.end<=.13));
console.log('枝尖连接段',ties.length);
