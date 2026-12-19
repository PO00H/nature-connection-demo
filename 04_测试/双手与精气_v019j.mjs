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
const source=(await readFile(new URL('center-g.js',base),'utf8')).replaceAll("'./rig-f.js?rev=1'",JSON.stringify(uri(f)));
const G=await import(uri(source));
const {fingerRig,matchHands}=await import(uri((await readFile(new URL('fingers-j.js',base),'utf8')).replace("'three'",JSON.stringify(three))));
const T=await import(three);
const mark=(x,y,z=0)=>({x,y,z,visibility:1});
const {body}=await G.loadSeated(),rig=G.createRig(body),drive=fingerRig(body);
const sides=['Left','Right'];
const bone=n=>body.skeleton.getBoneByName(n);
const at=n=>bone(n).getWorldPosition(new T.Vector3());
const hand=j=>sides[j]+'Hand';
const paths=['Thumb','Index','Middle','Ring','Pinky'];
const local=j=>[new T.Vector3(),...paths.flatMap(n=>[1,2,3,4].map(i=>at(hand(j)+n+i).sub(at(hand(j)))))];
const rest=[local(0),local(1)];
const cam=new T.PerspectiveCamera(45,2944/1648,.01,10);
cam.position.z=3;cam.updateMatrixWorld();
for(const j of [0,1]){
 rig.reset();drive(null,1,0);
 const side=hand(j),base=at(side),p=rest[j];
 const fore=bone(sides[j]+'ForeArm');
 const foreStart=fore.quaternion.clone();
 const rotated=p.map(v=>v.clone().applyAxisAngle(p[9].clone().normalize(),1.3));
 const palm0=rig.anchors(cam).arms[j][0];
 let t=0;
 function advance(sample,n){
  while(n--){
   const hands=[];if(sample)hands[j]={p:sample};
   rig.reset();drive(hands,.05,t+=50);
  }
 }
 advance(rotated,20);
 assert(at(side).distanceTo(base)<1e-5);
 assert(foreStart.angleTo(fore.quaternion)>.2);
 assert(local(j)[8].distanceTo(rotated[8])<.001);
 const palm=rig.anchors(cam).arms[j][0];
 assert(Math.hypot(palm[0]-palm0[0],palm[1]-palm0[1])>1);
 const q=bone(side).getWorldQuaternion(new T.Quaternion());
 advance(p.map(v=>v.clone().applyAxisAngle(p[9].clone().normalize(),-1.4)),1);
 assert(q.angleTo(bone(side).getWorldQuaternion(new T.Quaternion()))<.01);
 advance(rotated,2);advance(null,25);
 assert(local(j)[8].distanceTo(p[8])<.001);
 for(let k=0;k<5;k++){
  const bent=p.map(v=>v.clone());
  bent[4*k+3].y+=.022;bent[4*k+4].y+=.045;
  advance(bent,22);
  const shape=local(j);
  for(let n=0;n<5;n++){
   const tip=4*n+4,dist=shape[tip].distanceTo(p[tip]);
   assert(n===k?dist>.007:dist<.001,side+' '+paths[k]+' '+paths[n]+' '+dist);
  }
  advance(p,25);
 }
 console.log(side,'独立五指、翻掌、前臂分担、瞬时翻面抑制与掌心跟随通过');
}
for(const front of [0,1]){
 rig.reset();drive(null,1,0);
 const cal={},p=[];
 p[0]=mark(.5,.2);p[11]=mark(.7,.4);p[12]=mark(.3,.4);
 let now=0;
 function tick(){
  const pose=G.solve(p,640,480,cal,now+=50);if(!pose)return;
  matchHands(null,pose,cal,640,480,now);
  rig.drive(pose,.05);
  return at(hand(front)).z;
 }
 for(let i=0;i<60;i++){
  if(i>=20){
   const dx=Math.max(-.012,.15-(i-20)*.01);
   p[15]=mark(.5+dx,.48,front?.05:-.05);p[16]=mark(.5-dx,.48,front?-.05:.05);
  }
  tick();
 }
 const start=tick();
 assert(start<at(hand(1-front)).z-.05);
 for(const j of [front,1-front]){
  p[15+j].visibility=.1;
  for(let k=0;k<3;k++)assert(Math.abs(tick()-start)<.001);
  p[15+j].visibility=1;tick();
 }
 p[15].z*=-1;p[16].z*=-1;
 assert(Math.abs(tick()-start)<.001);
 let prev=start,max=0;
 for(let n=0;n<20;n++){const z=tick();max=Math.max(max,Math.abs(prev-z));prev=z}
 assert(prev>start+.05&&max<.018);
 console.log(sides[front],'在前，150 ms 遮挡漂移 <1 mm，换位峰值 mm',max*1000);
}
const world=rest.map(p=>p.map(v=>v.clone().negate()));
const wrists=[mark(.65,.5),mark(.35,.5)];
const cal={base:{span:.4},tracks:wrists.map(wrist=>({wrist,time:0}))};
const pose={hands:[{},{}]};
const detect=(points,worldLandmarks,t)=>matchHands({landmarks:points.map(p=>[p]),worldLandmarks},pose,cal,640,480,t);
const same=mark(.5,.5);
cal.tracks.forEach(s=>s.wrist=same);
assert(detect([same],[world[0]],0).every(x=>!x));
cal.tracks.forEach((s,i)=>s.wrist=wrists[i]);
const sample=detect([...wrists].reverse(),[...world].reverse(),50);
assert(sample[0].points[0]===wrists[0]);
world[0][4]=world[0][8].clone();
assert(detect(wrists,world,100)[0].pinch);
console.log('等距不抢手、乱序匹配、捏合通过');

// Sprites are allocated at module load. No raster output is needed for the depth checks.
globalThis.document={createElement:()=>({getContext:()=>({
 createRadialGradient:()=>({addColorStop(){}}),fillRect(){}
})})};
const spiritCode=(await readFile(new URL('spirit-j.js',base),'utf8')).replace("'three'",JSON.stringify(three));
const {visibilityAt}=await import(uri(spiritCode));
const front=[[20,60,-2],[120,60,-2],[170,140,-2],[40,60,-2]];
assert(visibilityAt([30,60,-2.058],front)<.15);
assert(visibilityAt([70,60,-2.058],front)<.15);
assert(visibilityAt([70,60,-1.942],front)===1);
assert(visibilityAt([70,120,-2.058],front)===1);
const edge=visibilityAt([70,74,-2.058],front);
assert(edge>.15&&edge<1);
console.log('近掌、远掌、前臂交叠与软边遮挡通过');

// Continuous palm roll at 20 Hz, with two missing frames at the side view.
for(const j of [0,1]){
 rig.reset();drive(null,1,0);
 const axis=rest[j][9].clone().normalize(),side=hand(j);
 const steps=[];let prev;
 for(let i=0;i<=43;i++){
  const angle=(j?-1:1)*Math.min(2.55,Math.max(0,i-10)*.1);
  const samples=[];
  if(i!==26&&i!==27)samples[j]={p:rest[j].map(v=>v.clone().applyAxisAngle(axis,angle))};
  rig.reset();drive(samples,.05,5000+50*i);
  const q=bone(side).getWorldQuaternion(new T.Quaternion());
  if(i>=26&&i<=30)steps.push(prev.angleTo(q));
  prev=q;
 }
 console.log(side,'侧掌漏两帧及恢复，单步角度 °',steps.map(a=>(a*180/Math.PI).toFixed(2)));
 assert(steps[0]>.04&&steps[1]>.025&&Math.max(...steps)<.155);
}

// Half-turn in 250 ms, side view lost for 100 ms, stop and reverse.
for(const start of [3,2])for(const j of [0,1]){
 rig.reset();drive(null,1,0);
 const axis=rest[j][9].clone().normalize(),side=hand(j);
 const steps=[],angles=[];
 let prev;
 for(let i=-10;i<=16;i++){
  const angle=(j?-1:1)*Math.PI*Math.max(0,Math.min(1,i/5,(13-i)/5));
  const samples=[];
  if(i!==start&&i!==start+1)samples[j]={p:rest[j].map(v=>v.clone().applyAxisAngle(axis,angle))};
  rig.reset();drive(samples,.05,9000+50*i);
  const q=bone(side).getWorldQuaternion(new T.Quaternion());
  if(i>=0){steps.push(prev.angleTo(q));angles.push(q.angleTo(new T.Quaternion()))}
  prev=q;
 }
 console.log(side,'快速翻掌、停住、反向 °',angles.map(a=>Math.round(a*180/Math.PI)).join(' '));
 assert(steps[start]>.15&&steps[start+1]>.12&&Math.max(...steps)<1.1);
 assert(angles[6]>2.95&&steps[8]<.05&&angles[14]<.15);
}
