import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const base=new URL('../demo/资产/模型/',import.meta.url);
const three=new URL('v009/lib/three.module.js',base).href;
const source=await readFile(new URL('v020b/slope/plants.js',base),'utf8');
const {planting}=await import('data:text/javascript;base64,'+
 Buffer.from(source.replace("'three'",JSON.stringify(three))).toString('base64'));
async function floats(path){
 const data=await readFile(new URL('v020b/'+path,base));
 return new Float32Array(Uint8Array.from(data).buffer);
}
const rows=await floats('slope/roots.bin'),counts=[0,0,0,0,0];
assert.equal(rows.length%7,0);
for(let i=0;i<rows.length;i+=7){
 const [x,y,z,h,a,start,kind]=rows.subarray(i,i+7);
 assert.ok(x>-5.18&&x< -1.23&&y>=-.323&&z> -15.45&&z< -10.32);
 assert.ok(!i||z>=rows[i-5]);
 assert.ok(h>0&&a>=0&&a<=2*Math.PI&&start>0&&start<.56);
 counts[kind]++;
}
assert.deepEqual(counts,[3275,3,2,3,23]);
const mesh=planting(rows,await floats('foreground/blades.bin'),{});
const g=mesh.geometry,pts=g.attributes.position,t=g.attributes.growth;
assert.ok(pts.data.array.every(Number.isFinite));
assert.ok(g.index.array.every(i=>i<pts.count));
assert.equal(mesh.material.depthWrite,false);
for(let i=0;i<t.count;i++){
 assert.ok(t.getX(i)>=0&&t.getX(i)<=1&&t.getZ(i)>0);
 assert.ok(t.getY(i)>0&&t.getY(i)+t.getZ(i)<=1);
}
console.log('左岸样坡',counts,pts.count,'顶点',g.index.count/3,'三角形');

const extra=await floats('slope/edge.bin'),added=Array(6).fill(0);
for(let i=0;i<extra.length;i+=7){
 const [x,y,z,h,a,start,kind]=extra.subarray(i,i+7);
 assert.ok(x>-2.07&&x<-.28&&y>=-.323&&z> -14.45&&z< -10.5&&h>0);
 added[kind]++;
}
assert.deepEqual(added,[640,0,0,0,14,5]);
const combined=new Float32Array(rows.length+extra.length);
combined.set(rows);combined.set(extra,rows.length);
const both=planting(combined,await floats('foreground/blades.bin'),{}).geometry;
const pos=both.attributes.position,life=both.attributes.growth;
assert.deepEqual(pos.data.array.subarray(0,pts.data.array.length),pts.data.array);
assert.ok(pos.data.array.every(Number.isFinite));
let prev=-Infinity;
for(const i of both.index.array){
 assert.ok(i<pos.count);
 assert.ok(life.getY(i)+life.getZ(i)<=1);
 // Only grass has one common root for every vertex. Branches attach at varying depths.
 if(life.getZ(i)>.30){assert.ok(pos.getZ(i)>=prev);prev=pos.getZ(i)}
}
console.log('含浅滩',pos.count,'顶点',both.index.count/3,'三角形');

const rim=await floats('slope/right.bin'),kinds=Array(6).fill(0);
const meta=JSON.parse(await readFile(new URL('v014/scene.json',base),'utf8'));
for(let i=0;i<rim.length;i+=7){
 const [x,y,z,h,a,start,kind]=rim.subarray(i,i+7);
 const screenX=1472*(1+meta.projection[0][0]*x/(4.8-z));
 assert.ok(screenX>=2165&&screenX<=2700&&y>=-.319&&z< -7.6&&z> -13.7);
 assert.ok(h>0&&start>0&&start<.56&&(!i||z>=rim[i-5]));
 kinds[kind]++;
}
assert.deepEqual(kinds,[2163,2,0,1,15,5]);
const banks=new Float32Array(combined.length+rim.length);
banks.set(combined);banks.set(rim,combined.length);
const all=planting(banks,await floats('foreground/blades.bin'),{}).geometry;
const points=all.attributes.position;
assert.deepEqual(points.data.array.subarray(0,pos.data.array.length),pos.data.array);
assert.ok(points.data.array.every(Number.isFinite));
assert.ok(all.index.array.every(i=>i<points.count));
for(let i=pos.count;i<points.count;i++){
 const t=all.attributes.growth;
 assert.ok(t.getY(i)>0&&t.getY(i)+t.getZ(i)<=1);
}
console.log('含右岸石缘',points.count,'顶点',all.index.count/3,'三角形');

const rest=await floats('slope/middle.bin'),species=Array(6).fill(0);
const sectors=new Set();
assert.equal(rest.length%7,0);
for(let i=0;i<rest.length;i+=7){
 const [x,y,z,h,a,start,kind]=rest.subarray(i,i+7);
 const sx=1472*(1+meta.projection[0][0]*x/(4.8-z));
 const sy=824*(1+meta.projection[1][2]+meta.projection[1][1]*(1.07-y)/(4.8-z));
 assert.ok(sx>0&&sx<2944&&sy>808&&sy<1251);
 assert.ok(y>=-.319&&z< -4&&z> -28&&h>0&&start>0&&start<.6);
 assert.ok(!i||z>=rest[i-5]);
 assert.ok(!(sx>1910&&sx<2210&&sy>965&&sy<1150));
 if(sx>1410&&sx<1540)assert.ok(kind===0||kind===4);
 sectors.add(Math.floor(sx/500));species[kind]++;
}
assert.equal(sectors.size,6);
assert.deepEqual(species,[19952,13,9,5,69,34]);
const shore=new Float32Array(banks.length+rest.length);
shore.set(banks);shore.set(rest,banks.length);
const finalMesh=planting(shore,await floats('foreground/blades.bin'),{},banks.length);
const whole=finalMesh.geometry,root=whole.attributes.position,age=whole.attributes.growth;
assert.deepEqual(root.data.array.subarray(0,points.data.array.length),points.data.array);
assert.ok(root.data.array.every(Number.isFinite));
assert.ok(whole.index.array.every(i=>i<root.count));
assert.equal(whole.groups.length,0);
assert.equal(finalMesh.material.transparent,false);
for(let i=points.count;i<root.count;i++){
 assert.ok(age.getX(i)>=0&&age.getX(i)<=1&&age.getZ(i)>0);
 assert.ok(age.getY(i)>0&&age.getY(i)+age.getZ(i)<=1);
}
console.log('中景环岸',root.count,'顶点',whole.index.count/3,'三角形',
 (root.data.array.byteLength+whole.index.array.byteLength)/1e6,'MB');

// 05 keeps the 04 mesh prefix and adds a separate shallow-water root class.
const fill=await floats('slope/infill.bin'),margin=await floats('slope/margin.bin');
const {bankLight,contactMap}=await import('data:text/javascript;base64,'+
 (await readFile(new URL('v020b/slope/meadow.js',base))).toString('base64'));
const detail=new Float32Array(shore.length+fill.length+margin.length);
detail.set(shore);detail.set(fill,shore.length);detail.set(margin,shore.length+fill.length);
let inside=0,under=0;
for(const batch of [fill,margin]){
 assert.equal(batch.length%7,0);
 for(let i=0;i<batch.length;i+=7){
  const [x,y,z,h,a,start,kind]=batch.subarray(i,i+7);
  const sx=1472+2011.73*x/(4.8-z),sy=974.14+2011.73*(1.07-y)/(4.8-z);
  assert.ok(!i||z>=batch[i-5]);
  assert.ok(h>0&&start>0&&start<.5);
  if(batch===fill){
   assert.ok((kind===0||kind===6)&&y>=-.319);
   if(((sx-2645)/270)**2+((sy-1122)/132)**2<1)inside++;
  }else{
   assert.ok(kind===7&&y>-.58&&y<-.255&&!(sx>1910&&sx<2205));
   if(y<-.35)under++;
  }
 }
}
assert.ok(inside>7000&&under>500&&under<margin.length/7);
const coverage=contactMap(detail);
assert.equal(coverage.length,1024*1024);
assert.ok(coverage.some(v=>v===255)&&coverage.some(v=>v===0));
const enhanced=planting(detail,await floats('foreground/blades.bin'),{},banks.length,bankLight);
const final=enhanced.geometry,positions=final.attributes.position,times=final.attributes.growth;
assert.deepEqual(positions.data.array.subarray(0,root.data.array.length),root.data.array);
assert.ok(positions.data.array.every(Number.isFinite)&&final.index.array.every(i=>i<positions.count));
for(let i=root.count;i<positions.count;i++)assert.ok(times.getY(i)>0&&times.getY(i)+times.getZ(i)<=1);
assert.equal(enhanced.material.defines.MIST,true);
assert.equal(finalMesh.material.defines.MIST,false);
console.log('苔岸',inside,'圈内补点',under,'水下根',positions.count,'顶点',final.index.count/3,'三角形');

// 06. Measure the projected size of full-grown blades at the fixed camera.
const focus=await floats('slope/focus.bin');
assert.equal(focus.length%7,0);
const meadow=new Float32Array(detail.length+focus.length);
meadow.set(detail);meadow.set(focus,detail.length);
const rich=planting(meadow,await floats('foreground/blades.bin'),{},banks.length,bankLight,true);
assert.ok(rich.material.defines.GLADE&&!enhanced.material.defines.GLADE);
const m=rich.geometry,attr=m.attributes;
assert.ok(attr.position.data.array.every(Number.isFinite));
assert.ok(m.index.array.every(i=>i<attr.position.count));
const heights=[];
let onAxis=0;
for(let i=0;i<focus.length;i+=7){
 const [x,y,z,h,a,start,kind]=focus.subarray(i,i+7);
 const sx=1472+2011.73*x/(4.8-z);
 assert.ok(kind===8&&y>=-.319&&h>0&&start>0&&start+.32<1);
 assert.ok(sx>740&&sx<1910.01);
 if(sx>1400&&sx<1544)onAxis++;
 heights.push(h*2011.73/(4.8-z));
}
heights.sort((a,b)=>a-b);
assert.ok(onAxis>800&&heights[Math.floor(heights.length/2)]>10);
let full=0;
for(let i=0;i<attr.position.count;i++){
 const t=attr.growth;
 assert.ok(t.getY(i)>0&&t.getY(i)+t.getZ(i)<=1);
 if(Math.abs(t.getZ(i)-.32)<1e-5&&Math.abs(t.getX(i)-.5)<1e-5){
  const ratio=Math.abs(attr.position.getX(i)/(4.8-attr.position.getZ(i)));
  if(ratio<.31){
   // Full V007 blades have samples on both sides of the midpoint, unlike three-row strips.
   assert.ok(t.getX(i-2)>0&&t.getX(i+2)<1);
   full++;
  }
 }
}
assert.ok(full>10000);
console.log('林下草坡',focus.length/7,'新增草叶',onAxis,'中轴叶片',heights[Math.floor(heights.length/2)].toFixed(1),'px 高度中位估算',attr.position.count,'顶点',m.index.count/3,'三角形');
