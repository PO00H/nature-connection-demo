import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const base=new URL('../demo/资产/模型/v019/',import.meta.url);
const three=new URL('../v009/lib/three.module.js',base).href;
const code=(await readFile(new URL('rig.js',base),'utf8')).replace("'three'",JSON.stringify(three)).replaceAll('import.meta.url',JSON.stringify(base.href));
globalThis.fetch=async url=>new Response(await readFile(url));
const uri=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const next=(await readFile(new URL('rig-j.js',base),'utf8')).replace("'three'",JSON.stringify(three)).replaceAll("'./rig.js'",JSON.stringify(uri(code)));
const f=(await readFile(new URL('rig-f.js',base),'utf8')).replaceAll("'./rig-e.js'",JSON.stringify(uri(next)));
const E=await import(uri(next)),F=await import(uri(f));
const source=(await readFile(new URL('center-j.js',base),'utf8')).replaceAll("'./rig-f.js?rev=1'",JSON.stringify(uri(f))).replace("'./rig.js'",JSON.stringify(uri(code)));
const {solve}=await import(uri(source));
function frame(x,w=.4,tilt=0,turn=0){
 const p=[],m=(x,y,z=0)=>({x,y,z,visibility:1});
 p[0]=m(x,.2);p[2]=m(x+.05,.17+tilt/4);p[5]=m(x-.05,.17-tilt/4);
 p[11]=m(x+w/2,.48+tilt);p[12]=m(x-w/2,.48-tilt,turn);
 return p;
}
for(const sign of [-1,1]){
 const cal={};let now=0;
 function hold(p,n=40){let pose;while(n--)pose=solve(p,640,480,cal,now+=50);return pose}
 function straight(p){for(const k of ['lean','roll','turn','tilt','yaw','forward','pitch'])assert(Math.abs(p[k])<.005,k+' '+p[k])}
 const crooked=frame(.5+.1*sign,.35,.045*sign,.12*sign);
 assert(Math.abs(hold(crooked).tilt)>.12&&!cal.aligned);
 straight(hold(frame(.5)));assert(cal.aligned);
 assert(Math.abs(hold(crooked,120).lean)>.13);
 straight(hold(frame(.5)));
 assert(Math.abs(hold(frame(.5+.1*sign),6).lean)>.10);
 straight(hold(frame(.5+.1*sign)));
 assert(hold(frame(.5+.1*sign,.50),100).forward>.14);
 straight(hold(frame(.5)));
 const hips=frame(.5+.1*sign);hips[23]={x:.56,y:.92,visibility:1};hips[24]={x:.44,y:.92,visibility:1};
 assert(Math.abs(hold(hips,100).lean)>.13);
 now+=2000;straight(hold(frame(.45,.33)));
 console.log(sign,'歪坐启动、持续倾斜、移座、前倾、髋部偏移、重新入镜通过');
}
