import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../demo/资产/模型/v009/lib/three.module.js';
const models=new URL('../demo/资产/模型/',import.meta.url);
const source=new URL('v020b/foreground/grass.js',models);
const soil=new URL('soil/material.js',source);
const shader=(await readFile(soil,'utf8'))
 .replace("'three'",JSON.stringify(new URL('v009/lib/three.module.js',models).href))
 .replaceAll('import.meta.url',JSON.stringify(soil.href));
const js=(await readFile(source,'utf8'))
 .replace("'three'",JSON.stringify(new URL('v009/lib/three.module.js',models).href))
 .replace(/'\.\/soil\/material\.js[^']*'/,JSON.stringify('data:text/javascript;base64,'+Buffer.from(shader).toString('base64')))
 .replace("'../../v016/growth.js'",JSON.stringify(new URL('v016/growth.js',models).href))
 .replaceAll('import.meta.url',JSON.stringify(source.href));
globalThis.fetch=async url=>({ok:true,arrayBuffer:async()=>Uint8Array.from(await readFile(new URL(url))).buffer});
T.TextureLoader.prototype.loadAsync=async url=>{
 const bytes=await readFile(new URL(url));
 if(url.endsWith('.jpg'))assert.equal(bytes.readUInt16BE(),0xffd8);
 else assert.equal(bytes.toString('ascii',1,4),'PNG');
 return new T.Texture();
};
const {createForeground}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const terrain=new T.Scene(),ground=new T.Mesh();ground.name='Ground';terrain.add(ground);
let frames=0,life=0;
const renderer={
 getViewport(){},getScissor(){},getClearColor(){},getClearAlpha(){return 1},getScissorTest(){return true},
 setRenderTarget(){},setClearColor(){},clear(){},setScissorTest(){},setViewport(){},setScissor(){},
 render(o){
  if(!o.isScene)return;
  frames++;
  const plants=o.children.slice(1);
  assert.equal(plants.length,5);
  const flowers=o.getObjectByName('林间小花');
  assert.ok(flowers.geometry.attributes.flower.count>0);
  assert.equal(flowers.material.uniforms.life,plants[0].material.uniforms.life);
  const soilUniforms=o.children[0].material.uniforms;
  assert.equal(soilUniforms.life,plants[0].material.uniforms.life);
  for(const k of ['albedo','normalMap','arm','heightMap'])assert.ok(soilUniforms[k].value.isTexture);
  let fringe=false;
  for(const m of plants){
   const g=m.geometry,roots=g.attributes.position;
   assert.ok(roots.data.array.every(Number.isFinite));
   let left=false,right=false,lower=false;
   for(let i=0;i<roots.count;i++){
    const x=roots.getX(i),z=roots.getZ(i);
    assert.ok(Math.hypot(x/.42,z/.21)>.9999,'盘坐核心区不布草根');
    if(Math.hypot(x/.60,z/.43)<1)fringe=true;
    if(m===flowers)assert.ok(Math.hypot(x,z)>.85,'花丛应避开坐姿附近的细苔');
    assert.ok(z>=-1.52&&z<=1.81,'不得扩展到中后景');
    left||=x< -1;right||=x>1;lower||=z>1.15&&Math.abs(x)<.6;
   }
   assert.ok(left&&right);
   if(g.index){
    if(m!==flowers)assert.ok(lower);
    assert.ok(g.index.array.every(i=>i<roots.count));
   }
   assert.equal(m.material.transparent,false);
  }
  assert.ok(fringe,'原禁种区边缘应有矮草');
  life=plants[0].material.uniforms.life.value;
  assert.ok(plants[0].geometry.index.count>10000);
 }
};
const step=createForeground(renderer,terrain,{});
const input=(time,E)=>Object.freeze({time,E,active:false});
step(input(2,0),1,false);assert.equal(frames,0);
step(input(5,.12),1,false);assert.ok(life>.6);
const grown=life;step(input(10,0),1,false);assert.ok(life<grown&&life>0);
step(input(11,.1),1,true);step(input(0,0),2,false);assert.equal(frames,2);
console.log('V020b 前景两侧、矮草过渡、核心留白、土壤贴图、储量驱动、回落、净景和重置通过');
