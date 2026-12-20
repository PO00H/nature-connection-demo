import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../demo/资产/模型/v009/lib/three.module.js';
const base=new URL('../demo/资产/模型/',import.meta.url);
const source=new URL('v020b/shore.js',base);
const three=JSON.stringify(new URL('v009/lib/three.module.js',base).href);
const moduleURL=js=>'data:text/javascript;base64,'+Buffer.from(js).toString('base64');
const nursery=moduleURL((await readFile(new URL('v020b/nursery.js',base),'utf8')).replace("'three'",three));
const js=(await readFile(source,'utf8'))
 .replace("'three'",JSON.stringify(new URL('v009/lib/three.module.js',base).href))
 .replace("'../v016/growth.js'",JSON.stringify(new URL('v016/growth.js',base).href))
 .replace(/'\.\/nursery\.js[^']*'/,JSON.stringify(nursery))
 .replaceAll('import.meta.url',JSON.stringify(source.href));
globalThis.fetch=async url=>({
 json:async()=>JSON.parse(await readFile(new URL(url),'utf8')),
 arrayBuffer:async()=>Uint8Array.from(await readFile(new URL(url))).buffer
});
T.TextureLoader.prototype.loadAsync=async()=>new T.Texture();
const {createShore}=await import(moduleURL(js));
const water=await readFile(new URL('v020b/water.js',base),'utf8');
assert.doesNotMatch(water,/revive\(|flora\.png|moss\.png/);
const terrain=new T.Scene();
for(const name of ['Rocks','Ground']){
 const mesh=new T.Mesh();mesh.name=name;terrain.add(mesh);
}
const full=new T.Vector4(0,0,2944,1648),clip=new T.Vector4(1830,476,610,430);
let vp=full.clone(),sc=clip.clone(),test=true,target;
const draws=[];
const renderer={
 setRenderTarget(t){target=t},copyFramebufferToTexture(){},
 getViewport:v=>v.copy(vp),getScissor:v=>v.copy(sc),getScissorTest:()=>test,
 setViewport:(...a)=>vp=a.length===1?a[0].clone():new T.Vector4(...a),
 setScissor:(...a)=>sc=a.length===1?a[0].clone():new T.Vector4(...a),
 setScissorTest:v=>test=v,
 render(obj){
  draws.push(target.width);
  if(obj.isScene){
   const plants=obj.children.filter(m=>m.isInstancedMesh);
   assert.deepEqual(plants.map(m=>m.count),[669,103,11557,97,166,59,26,10,12]);
   for(const m of plants){
    assert.ok(m.instanceMatrix.array.every(Number.isFinite));
    assert.equal(m.geometry.attributes.onset.count,m.count);
    if(m.geometry.attributes.phase){
     assert.equal(m.geometry.attributes.anchor.count,m.geometry.attributes.position.count);
     assert.equal(m.material.transparent,false);
    }
   }
  }
 }
};
const step=createShore(renderer,{width:2944,height:1648},{},{width:2048,height:1024},{},terrain);
for(const [time,empty,expected] of [[0,false,0],[2,false,4],[2.04,false,2],[2.3,false,4],[2.4,true,2],[2.5,true,0],[2.6,false,4],[0,false,2]]){
 draws.length=0;
 const life=step(Object.freeze({time,E:.4,active:false}),1,empty);
 assert.equal(draws.length,expected);
 if(!time||empty)assert.equal(life,0);
 assert.deepEqual(vp,full);assert.deepEqual(sc,clip);assert.equal(test,true);assert.equal(target,null);
}
console.log('地表生长几何、实例数、倒影节流、视口恢复和重置通过');

const input=(time,E)=>Object.freeze({time,E,active:false});
assert.equal(step(input(8,0),2,false),0);
const high=step(input(12,.15),2,false);
assert.ok(high>.7);
assert.equal(step(input(12,0),2,false),high);
const low=step(input(20,0),2,false);
assert.ok(low>0&&low<high);
assert.equal(step(input(0,0),3,false),0);
