import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const base=new URL('../demo/资产/模型/v019/',import.meta.url);
const three=new URL('../v009/lib/three.module.js',base).href;
const code=(await readFile(new URL('rig.js',base),'utf8')).replace("'three'",JSON.stringify(three)).replaceAll('import.meta.url',JSON.stringify(base.href));
globalThis.fetch=async url=>new Response(await readFile(url));
const uri=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const next=(await readFile(new URL('rig-e.js',base),'utf8')).replace("'three'",JSON.stringify(three)).replaceAll("'./rig.js'",JSON.stringify(uri(code)));
const f=(await readFile(new URL('rig-f.js',base),'utf8')).replaceAll("'./rig-e.js'",JSON.stringify(uri(next)));
const E=await import(uri(next)),F=await import(uri(f));
async function run(api){
 const {body}=await api.loadSeated(),rig=api.createRig(body),cal={};
 const head=()=>body.skeleton.getBoneByName('Head').getWorldPosition(body.position.clone());
 const start=head(),samples=[];
 for(let i=0;i<110;i++){
  const s=i<10||i>=85?.36:.46+.009*Math.sin(i*1.9)+(i===55?.1:0);
  const p=[],mark=(x,y,z=0)=>({x,y,z,visibility:1});
  p[0]=mark(.5,.42-s*.58);p[11]=mark(.5+s/2,.42);p[12]=mark(.5-s/2,.42);
  rig.drive(api.solve(p,640,480,cal,i*50),.05);
  samples.push(head().distanceTo(start)*1000);
 }
 const hold=samples.slice(30,85);
 assert(samples[20]>15&&samples[109]<1);
 return {range:Math.max(...hold)-Math.min(...hold),reach:samples[20]};
}
const e=await run(E),fResult=await run(F);
console.log('模拟前倾，头部位移极差与前倾约半秒位移 mm',e,fResult);
assert(fResult.range<e.range*.5&&Math.abs(fResult.reach-e.reach)<4);
