import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {Exchange} from '../demo/reciprocity.js';
import {Climate} from '../demo/资产/模型/v020c/climate.mjs';
const src=new URL('../demo/资产/模型/v020d/habitat.mjs',import.meta.url);
assert(existsSync(src),'未建立近岸与浮叶几何');
const {garden,stride,kind}=await import(src);
const glb=readFileSync(new URL('../demo/资产/模型/v014/lake.glb',import.meta.url));
const end=20+glb.readUInt32LE(12);
const doc=JSON.parse(glb.subarray(20,end));
const n=doc.nodes.find(o=>o.name==='Twigs');
const attr=doc.accessors[doc.meshes[n.mesh].primitives[0].attributes.POSITION];
const data=doc.bufferViews[attr.bufferView];
const twigs=new Float32Array(glb.buffer,glb.byteOffset+end+8+(data.byteOffset||0)+(attr.byteOffset||0),attr.count*3);
const [beds,again]=[garden(twigs),garden(twigs)];
assert(Number.isInteger(kind.trailing),'缺少原垂须上的细叶');
const anchors=new Set();
for(let i=36510*3;i<twigs.length;i+=3)anchors.add(twigs.subarray(i,i+3).join());
let attached=0;
assert.equal(stride,18);
const stats={};
let triangles=0;
for(const key of ['lake','bush','fern']){
 const {vertices:v,indices:i}=beds[key];
 assert.deepEqual(again[key].vertices,v,'同机位与重播使用固定种子');
 assert(v.length>600&&i.length%3===0&&v.length%stride===0);
 assert(v.every(Number.isFinite)&&i.every(n=>n<v.length/stride));
 triangles+=i.length/3;
 let left=0,right=0,top=[1,1],inner=[0,0],stages=new Set(),parts=new Set();
 for(let j=0;j<v.length;j+=stride){
  const [x,y,z]=v.subarray(j,j+3),[birth,duration,type]=v.subarray(j+11,j+14);
  assert(birth>=0&&duration>0&&birth+duration<=1.001,'所有芽点能完全展开');
  stages.add(Math.floor(birth*10));parts.add(type);
  const u=.5+.683333*x/(4.8-z),t=.591107-1.220712*(y-1.07)/(4.8-z);
  if(type===kind.trailing){
   assert(anchors.has(v.subarray(j+3,j+6).join()),'叶柄必须生在垂须表面');
   assert(t<.51&&birth>.32);
   attached++;
   continue;
  }
  const side=u<.5?0:1;
  if(side)right++;else left++;
  top[side]=Math.min(t,top[side]);inner[side]=Math.max(inner[side],Math.min(u,1-u));
  assert(Math.abs(u-.5)>(key==='lake'?.090:.19),'侵入中央人物和双手留白 '+key+' '+u);
  if(key==='lake'&&type===kind.pad)assert(y>=-.351&&y<-.04,'浮叶漂离水面');
 }
 assert(left>0&&right>0&&left!==right&&stages.size>=3);
 if(key==='bush')assert(top[0]<.44&&top[1]<.52&&Math.abs(top[0]-top[1])>.045,'两侧探枝要有高度差');
 if(key==='lake')assert(parts.has(kind.pad)&&parts.has(kind.petal)&&parts.has(kind.pollen));
 if(key==='fern')assert(parts.has(kind.pinna));
 stats[key]={faces:i.length/3,top:top.map(v=>+v.toFixed(3)),inner:inner.map(v=>+v.toFixed(3)),parts:[...parts]};
}
assert(attached>200,'保留少量下垂细叶');
assert(triangles<105000,'近岸新增网格超出预算');
const x=new Exchange(),c=new Climate();
function step(){x.advance(1/30,true);c.update(x,0,false)}
let previous=-1,counts=[];
for(let i=0;i<=1200;i++){
 if(i%120===0){
  let size=0;
  for(const {vertices:v} of Object.values(beds)){
   for(let j=11;j<v.length;j+=stride)size+=Math.min(1,Math.max(0,(c.reserve-v[j])/v[j+1]));
  }
  if(i===0)assert.equal(size,0);
  assert(size>=previous*.89,'连续呼吸时植被大面积收缩');previous=size;counts.push(Math.round(size));
 }
 step();
}
assert(counts[2]>0&&counts[4]>counts[2]&&counts.at(-1)>counts[4]);
const ruler=new URL('../demo/资产/模型/v020d/divider.mjs',import.meta.url);
assert(existsSync(ruler),'缺少同一画布的比较分界');
const {clipBoundary}=await import(ruler);
const frame={left:110,width:1040},detail={left:-410,width:2080};
assert.equal(clipBoundary(frame,frame,0),0);
assert.equal(clipBoundary(frame,frame,100),2944);
assert.equal(clipBoundary(frame,frame,50),1472);
assert.equal(clipBoundary(frame,detail,25),1104,'局部放大后的滑动位置要换算到原始画布');
assert.equal(clipBoundary(frame,detail,75),1840);
console.log(stats,triangles,counts);