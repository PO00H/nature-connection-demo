import * as T from 'three';
const V=(...args)=>new T.Vector3(...args),Q=()=>new T.Quaternion();
const {clamp}=T.MathUtils;
export const vertex=`
#include <skinning_pars_vertex>
attribute float travel;
uniform float lung;
uniform bool upper;
varying vec3 viewP,rest;
varying float level,limb,pathLength;
void main(){
 rest=position;level=position.y;limb=0.;pathLength=travel;
 vec3 transformed=position;
 #include <skinbase_vertex>
 #include <skinning_vertex>
 if(upper){
  float chest=smoothstep(.31,.49,level)*(1.-smoothstep(.57,.68,level))*(1.-smoothstep(.14,.235,abs(position.x)));
  transformed.x+=position.x*.044*lung*chest;
  transformed.z+=.012*lung*chest;
  transformed.y+=.006*lung*chest;
 }
 vec4 q=modelViewMatrix*vec4(transformed,1.);
 viewP=q.xyz;gl_Position=projectionMatrix*q;
}`;
export async function loadSeated(){
 const read=async name=>{
  const r=await fetch(new URL(name,import.meta.url));
  if(!r.ok)throw Error('人物资源缺失 '+name);
  return r;
 };
 const [meta,data]=await Promise.all([read('seated.json').then(r=>r.json()),read('seated.bin').then(r=>r.arrayBuffer())]);
 let offset=0;
 function take(n,Type=Float32Array){const a=new Type(data,offset,n);offset+=a.byteLength;return a}
 const {upper,vertices,counts}=meta,positions=take(vertices*3),travel=take(vertices);
 function geometry(start,end){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(positions.subarray(start*3,end*3),3));
  g.setAttribute('travel',new T.BufferAttribute(travel.subarray(start,end),1));
  return g;
 }
 const top=geometry(0,upper),bottom=geometry(upper,vertices);
 top.setAttribute('skinIndex',new T.BufferAttribute(take(4*upper,Uint16Array),4));
 top.setAttribute('skinWeight',new T.BufferAttribute(take(4*upper),4));
 top.setIndex(new T.BufferAttribute(take(counts[0],Uint32Array),1));
 bottom.setIndex(new T.BufferAttribute(take(counts[1],Uint32Array),1));
 if(offset!==data.byteLength)throw Error('人物数据版本不匹配');
 const body=new T.SkinnedMesh(top),legs=new T.Mesh(bottom),scene=new T.Scene();
 scene.add(body,legs);
 const bones=meta.bones.map(([name])=>{const bone=new T.Bone();bone.name=name;return bone});
 meta.bones.forEach(([,parent,p],i)=>{
  const bone=bones[i];bone.position.fromArray(p);
  if(parent>=0)bone.position.sub(V(...meta.bones[parent][2]));
  (bones[parent]||body).add(bone);
 });
 scene.updateMatrixWorld(true);
 body.bind(new T.Skeleton(bones));
 return {body,legs,scene};
}
const sides=['Left','Right'];
export function solve(l,W,H,cal){
 const ok=i=>l[i]&&(l[i].visibility??1)>.48&&Number.isFinite(l[i].x+l[i].y+l[i].z);
 if(![0,11,12].every(ok))return null;
 const at=i=>V(-l[i].x, -l[i].y*H/W,l[i].z);
 const L=at(11),R=at(12),mid=L.clone().lerp(R,.5),span=R.x-L.x;
 if(span<.074||span>.92||at(0).y<mid.y+.05*span)return null;
 const nose=at(0).sub(mid).divideScalar(span);
 const eyes=ok(2)&&ok(5)?at(5).sub(at(2)):null;
 const tilt=Math.atan2(R.y-L.y,span),turn=(R.z-L.z)/span;
 const roll=eyes?Math.atan2(eyes.y,eyes.x):tilt;
 const yaw=eyes?eyes.z/Math.max(.09,eyes.x):nose.x*2;
 cal.base??={mid,span,nose,tilt,turn,roll,yaw};
 const b=cal.base,shift=mid.clone().sub(b.mid).divideScalar(b.span);
 const hands=[15,16].map((i,j)=>{
  if(!ok(i)||l[i].y>.99||l[i].x<0||l[i].x>1)return null;
  const w=at(i).sub(mid).divideScalar(span);
  // No visible hands at calibration is normal on a laptop.
  const key='hand'+i;
  if(!cal[key]&&w.y<-.65)cal[key]=w.clone();
  const home=cal[key]||V(j?.68:-.68,-.93,0);
  const lift=clamp((w.y-home.y-.06)*.39,0,.55);
  const mix=T.MathUtils.smoothstep(lift,0,.085);
  const dx=clamp((w.x-home.x)*.36,-.32,.32);
  const finger=i+4;
  const bend=ok(finger)?clamp((at(finger).y-at(i).y)/span*1.6,-.38,.65):0;
  return {delta:V(dx*mix,lift,-.065*mix),bend:bend*mix};
 });
 return {lean:clamp(shift.x*.73,-.26,.26),rise:clamp(shift.y*.29,-.045,.046),
  pitch:clamp((nose.y-b.nose.y)*1.6,-.46,.33),
  roll:clamp(roll-b.roll,-.58,.58),yaw:clamp(-.68*(yaw-b.yaw)-1.5*(nose.x-b.nose.x),-.82,.82),
  tilt:clamp(tilt-b.tilt,-.31,.31),turn:clamp(b.turn-turn,-.38,.38),
  forward:clamp((span/b.span-1)*.63,-.18,.3),hands};
}
export function createRig(body){
 const bone=name=>body.skeleton.getBoneByName(name);
 const pos=o=>o.getWorldPosition(V());
 const worldQ=o=>o.getWorldQuaternion(Q());
 const arms=sides.map(side=>{
  const [upper,fore,hand]=['Arm','ForeArm','Hand'].map(n=>bone(side+n));
  const A=pos(upper),B=pos(fore),C=pos(hand);
  return {upper,fore,hand,home:C,elbow:B,delta:V(),bend:0,l:A.distanceTo(B),r:B.distanceTo(C)};
 });
 const state={lean:0,rise:0,pitch:0,roll:0,yaw:0,tilt:0,turn:0,forward:0};
 const spine=bone('Spine1'),origin=spine.position.clone(),chest=bone('Spine2'),center=pos(chest);
 function point(o,child,end){
  const start=pos(o),dir=pos(child).sub(start).normalize();
  const turn=Q().setFromUnitVectors(dir,end.clone().sub(start).normalize());
  o.quaternion.copy(worldQ(o.parent).invert().multiply(turn).multiply(worldQ(o)));
 }
 function update(target,t){
  for(const k in state)state[k]+=((target?.[k]??0)-state[k])*t;
  const {lean,rise,pitch,roll,yaw,tilt,turn,forward}=state;
  spine.position.copy(origin);spine.position.y+=rise*.5;
  spine.rotation.set(-forward*.6,turn*.45,-lean);
  chest.rotation.set(-forward*.4,turn*.55,tilt+lean);
  bone('Neck').rotation.set(pitch*.35, (yaw-turn)*.34,(roll-tilt)*.38);
  bone('Head').rotation.set(pitch*.65,(yaw-turn)*.66,(roll-tilt)*.62);
  arms.forEach((arm,i)=>{
   const {upper,fore,hand,home,elbow,delta,l,r}=arm,h=target?.hands[i];
   delta.lerp(h?.delta||V(),t);arm.bend+=((h?.bend||0)-arm.bend)*t;
   upper.quaternion.identity();fore.quaternion.identity();hand.quaternion.identity();
   const A=pos(upper),axis=home.clone().add(delta).sub(A);
   const d=clamp(axis.length(),Math.abs(l-r)+.001,l+r-.001);axis.normalize();
   const C=A.clone().addScaledVector(axis,d);
   const along=(l*l-r*r+d*d)/(2*d);
   const pole=elbow.clone().sub(A);pole.z+=delta.y*.38;
   pole.addScaledVector(axis,-pole.dot(axis)).normalize();
   const B=A.clone().addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,l*l-along*along)));
   point(upper,fore,B);point(fore,hand,C);
   hand.quaternion.copy(worldQ(fore).invert().multiply(Q().setFromAxisAngle(V(1,0,0),arm.bend)));
  });
 }
 return {drive:(p,dt)=>update(p,1-Math.exp(-dt*12)),reset:(t=1)=>update(null,t),
  anchors(cam){
   const project=v=>{const p=v.project(cam);return [(1+p.x)*1472,(1-p.y)*824]};
   const c=project(pos(chest)),base=project(center.clone());
   return {offset:[c[0]-base[0],c[1]-base[1]],arms:arms.map(({upper,fore,hand},i)=>
    [pos(hand).lerp(pos(bone(sides[i]+'HandMiddle1')),.7),pos(fore),pos(upper)].map(project))};
  }};
}
