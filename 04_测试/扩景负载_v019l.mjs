import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const base=new URL('../demo/资产/模型/',import.meta.url);
const text=await readFile(new URL('v019/stress-l.js',base),'utf8');
const code=text.replace("'three'",JSON.stringify(new URL('v009/lib/three.module.js',base).href));
const {createStress}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
globalThis.document={createElement:()=>({}),querySelector:()=>({append(){}})};
const before={},x=Object.freeze({time:2,E:.45});
let target=before;
for(const [mode,draws] of Object.entries({plants:3,tree:2,spirit:1,all:6})){
 let passes=0,items;
 const gl={
  setRenderTarget(t){target=t},getRenderTarget(){return target},
  render(scene){
   assert.notEqual(target,before);
   assert.equal(scene.children.length,draws);
   if(!items)items=[...scene.children];
   scene.children.forEach((item,i)=>{
    assert.equal(item,items[i]);
    if(item.isPoints){
     const p=item.geometry.attributes.position;
     assert.equal(p.count,800);assert(p.array.every(Number.isFinite));
    }
   });passes++;
  }
 };
 const step=createStress(gl,mode);
 for(let i=0;i<60;i++){step(x);assert.equal(target,before)}
 assert.equal(passes,60);
 console.log(mode,draws,'批次，离屏目标还原及几何复用通过');
}
assert.equal(createStress({},'none'),null);
