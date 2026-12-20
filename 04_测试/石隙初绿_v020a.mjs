import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../demo/资产/模型/v009/lib/three.module.js';
import {BankState} from '../demo/资产/模型/v016/growth.js';
const base=new URL('../demo/资产/模型/',import.meta.url);
const source=new URL('v020a/plants.js',base);
const js=(await readFile(source,'utf8')).replace("'three'",JSON.stringify(new URL('v009/lib/three.module.js',base).href))
 .replaceAll('import.meta.url',JSON.stringify(source.href));
globalThis.fetch=async url=>({json:async()=>JSON.parse(await readFile(new URL(url),'utf8'))});
T.TextureLoader.prototype.loadAsync=async url=>{
 const png=await readFile(new URL(url));
 assert.equal(png.toString('ascii',1,4),'PNG');
 return new T.Texture();
};
const {plantBank}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
function sample(){
 const scene=new T.Scene();
 const update=plantBank(scene,new T.Mesh(),(x,y)=>{
  assert.ok(x>1830&&x<2440&&y>742&&y<1172);
  return {p:new T.Vector3(x,y,0),scale:1};
 });
 const [,grass,fern]=scene.children;
 assert.deepEqual([grass.count,fern.count],[35,3]);
 for(const {geometry:g,count} of [grass,fern]){
  assert.equal(g.attributes.timing.count,count);
  assert.ok(g.attributes.position.data.array.every(Number.isFinite));
  assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
 }
 return {update,uniforms:grass.material.uniforms,matrices:[grass,fern].map(m=>m.instanceMatrix.array)};
}
const a=sample(),b=sample(),state=new BankState();
const step=(time,E,phase='out',rev=1)=>{
 state.step(Object.freeze({time,E,active:true,phase,progress:.5}),rev);
 a.update(state);
 return a.uniforms.life.value;
};
assert.equal(step(0,0),0);
const peak=step(5,.3);
assert.ok(peak>.9);
assert.ok(step(6,0,'in')<peak && state.life>.8 && a.uniforms.wind.value>.8);
assert.equal(step(0,0,'out',2),0);
assert.equal(a.uniforms.wind.value,0);
assert.deepEqual(a.matrices,b.matrices);
console.log('V020a 资产、固定布点、复苏、微风、回落和重置通过');
