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
const source=(await readFile(new URL('center-g.js',base),'utf8')).replaceAll("'./rig-f.js?rev=1'",JSON.stringify(uri(f)));
const G=await import(uri(source));
function frame(x=.5,w=.4,z=0){
 const p=[],m=(x,y,z=0)=>({x,y,z,visibility:1});
 p[0]=m(x,.2);p[2]=m(x+.05,.17);p[5]=m(x-.05,.17);
 p[11]=m(x+w/2,.48);p[12]=m(x-w/2,.48,z);
 return p;
}
for(const api of [F,G]){
 const cal={};let pose;
 for(let i=0;i<45;i++)pose=api.solve(i<3?frame(.44,.35,.09):frame(),640,480,cal,i*50);
 console.log(api===F?'旧版':'新版','侧倾、前倾、转肩角度 °',...[pose.lean,pose.forward,pose.turn].map(v=>(v*180/Math.PI).toFixed(2)));
 if(api===F)continue;
 for(const k of ['lean','forward','turn','roll','yaw','tilt','pitch'])assert(Math.abs(pose[k])<.001);
 for(let i=45;i<65;i++)pose=api.solve(frame(.58,.5,.13),640,480,cal,i*50);
 assert(pose.lean<-.1&&pose.forward>.12&&pose.turn<-.2);
 for(let i=65;i<95;i++)pose=api.solve(frame(),640,480,cal,i*50);
 assert(!pose.lean&&!pose.forward&&!pose.turn);
 const reset={};
 for(let i=0;i<20;i++)pose=api.solve(frame(.43),640,480,reset,i*50);
 assert(!pose.lean);
}
