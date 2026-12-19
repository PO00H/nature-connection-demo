import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const base=new URL('../demo/资产/模型/v019/',import.meta.url);
const three=new URL('../v009/lib/three.module.js',base).href;
const code=(await readFile(new URL('rig.js',base),'utf8')).replace("'three'",JSON.stringify(three)).replaceAll('import.meta.url',JSON.stringify(base.href));
globalThis.fetch=async url=>new Response(await readFile(url));
const uri=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const next=(await readFile(new URL('rig-e.js',base),'utf8')).replace("'three'",JSON.stringify(three)).replaceAll("'./rig.js'",JSON.stringify(uri(code)));
const {loadSeated,createRig,solve}=await import(uri(process.argv.includes('--baseline')?code:next));
const {body,legs}=await loadSeated(),rig=createRig(body);
const bone=n=>body.skeleton.getBoneByName(n);
const at=n=>bone(n).getWorldPosition(body.position.clone());
const refs=['LeftHand','RightHand','Head','Hips'].map(at);
const mark=(x,y,z=0)=>({x,y,z,visibility:1});
const p=[],cal={};
p[0]=mark(.5,.22);p[2]=mark(.55,.18);p[5]=mark(.45,.18);
p[11]=mark(.68,.42);p[12]=mark(.32,.42);p[15]=mark(.74,.89);p[16]=mark(.26,.89);
p[13]=mark(.77,.65);p[14]=mark(.23,.65);
let now=0;
function tick(ms=50){now+=ms;rig.drive(solve(p,640,480,cal,now),ms/1000)}
function repeat(n){while(n--)tick()}
repeat(8);
p[15]=mark(.55,.48);p[16]=mark(.45,.48);repeat(24);
const left=()=>at('LeftHand'),right=()=>at('RightHand');
const L=left(),R=right();
assert(L.y>refs[0].y+.24&&R.y>refs[1].y+.24);
p[15].visibility=.2;repeat(3);
const drop=L.distanceTo(left()),other=R.distanceTo(right());
console.log('150ms 单手遮挡，左腕位移 mm',drop*1000,'右腕',other*1000);
if(!process.argv.includes('--baseline'))assert(drop<.001&&other<.001);
if(!process.argv.includes('--baseline')){
 p[15].visibility=1;repeat(5);
 [p[15],p[16]]=[p[16],p[15]];tick();
 assert(left().distanceTo(L)<.002&&right().distanceTo(R)<.002);
 [p[15],p[16]]=[p[16],p[15]];
 p[15]=mark(.91,.95);tick();assert(left().distanceTo(L)<.002);
 p[15]=mark(.55,.48);repeat(4);
 p[15].visibility=p[16].visibility=0;repeat(4);
 assert(left().distanceTo(L)<.002&&right().distanceTo(R)<.002);
 let last=left(),peak=0;
 for(let i=0;i<30;i++){tick();const v=left();peak=Math.max(peak,v.distanceTo(last));last=v}
 assert(peak<.035&&left().distanceTo(refs[0])<.002&&right().distanceTo(refs[1])<.002);
 p[15].visibility=p[16].visibility=1;repeat(25);
 assert(left().distanceTo(L)<.002&&right().distanceTo(R)<.002);
 console.log('换手、单帧跳点、双腕遮挡、回膝与恢复通过。回膝最大单步 mm',peak*1000);
}

if(!process.argv.includes('--baseline')){
 rig.reset();
 for(const k of Object.keys(cal))delete cal[k];
 p[15]=p[16]=null;repeat(10);
 const shoulder=at('RightArm');
 p[12].z=.018;repeat(12);
 const drift=shoulder.distanceTo(at('RightArm'));
 p[12].z=0;repeat(12);
 function pair(dx){p[15]=mark(.5+dx,.48);p[16]=mark(.5-dx,.48)}
 for(let i=12;i>=0;i--){pair(i*.01);tick()}
 repeat(12);
 console.log('静肩漂移、合腕横距 mm',drift*1000,Math.abs(left().x-right().x)*1000);
 assert(Math.abs(left().x-right().x)<.005&&drift<.001);
 for(let i=1;i<=8;i++){pair(-i*.01);tick()}
 repeat(12);
 assert(left().x>right().x+.11);
 pair(.08);repeat(15);
 assert(right().x>left().x+.11);
 p[12].z=.11;repeat(15);
 assert(Math.abs(at('RightArm').z-shoulder.z)>.025);
 console.log('持续交叉、反向分开与主动转肩通过');
}
