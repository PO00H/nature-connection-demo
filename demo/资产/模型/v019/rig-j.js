import * as T from 'three';
import {solve as solveBody} from './rig.js';
export {loadSeated,vertex} from './rig.js';
const V=(...v)=>new T.Vector3(...v),Q=()=>new T.Quaternion();
const {clamp,smoothstep}=T.MathUtils;
const sides=['Left','Right'];

// Times use the video processing clock, independent of render frequency.
export function solve(points,W,H,cal,now=performance.now()){
 const tracks=cal.tracks??=[{},{}];
 const l=points.slice();
 const span=l[11]?.x-l[12]?.x;
 const valid=p=>p&&Number.isFinite(p.x+p.y+p.z)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<.99;
 const distance=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*H/W)/span;
 const [a,b]=tracks;
 // Only reassign a near-centre pair if temporal continuity strongly favours it.
 const previousSwap=cal.swapTime;cal.swapTime=null;
 if(valid(l[15])&&valid(l[16])&&now-a.time<200&&now-b.time<200&&distance(l[15],l[16])<.58){
  const straight=distance(l[15],a.wrist)+distance(l[16],b.wrist);
  const crossed=distance(l[16],a.wrist)+distance(l[15],b.wrist);
  if(crossed+.19<straight&&!a.pending&&!b.pending&&!(previousSwap!=null&&now-previousSwap<=200)){
   cal.swapTime=now;
   for(const i of [15,17,19,21])[l[i],l[i+1]]=[l[i+1],l[i]];
  }
 }
 tracks.forEach((s,j)=>{
  const i=15+j,w=l[i],recent=now-s.time<=200;
  if(!valid(w)||(w.visibility??1)<(recent?.40:.56)){
   l[i]=null;return;
  }
  // Reject one-frame jumps; allow the next consistent sample through.
  if(recent&&distance(w,s.wrist)>.38&&(!s.pending||distance(w,s.pending)>.18)){
   s.pending=w;l[i]=null;return;
  }
  s.pending=null;
 });
 const pose=solveBody(l,W,H,cal);
 if(!pose)return null;
 // Ease out small shoulder depth and slope errors around the calibrated pose.
 pose.turn*=smoothstep(Math.abs(pose.turn),.055,.18);
 pose.tilt*=smoothstep(Math.abs(pose.tilt),.016,.07);
 // Filter signed depth before wrist caching so occlusion holds the actual
 // solved target. Require two consecutive samples before changing order.
 const depth=cal.depth??={order:0,blend:0,count:0};
 const dt=clamp((now-(depth.time??now-50))/1000,.001,.12);
 if(now-depth.time>400){depth.order=depth.blend=depth.count=0}
 depth.time=now;
 const both=pose.hands.every(Boolean);
 if(both){
  const dz=(l[15].z-l[16].z)/span;
  const candidate=Math.abs(dz)>.09?Math.sign(dz):0;
  depth.count=candidate&&candidate===depth.candidate?depth.count+1:1;
  depth.candidate=candidate;
  if(candidate&&depth.count>=2)depth.order=candidate;
  depth.close=distance(l[15],l[16])<.48;
  depth.blend+=(depth.order-depth.blend)*(1-Math.exp(-dt*12));
  depth.seen=now;
 }else{
  depth.count=0;
  if(now-depth.seen>200)depth.close=false;
  if(now-depth.seen>600)depth.order=depth.blend=0;
 }
 const midX=(l[11].x+l[12].x)/2;
 pose.hands=pose.hands.map((h,j)=>{
  const s=tracks[j],age=now-s.time;
  if(!h){
   if(!s.last||age>=1300)return null;
   const keep=1-smoothstep(age,200,1300);
   return {...s.last,held:true,mix:s.last.mix*keep,delta:s.last.delta.clone().multiplyScalar(keep),bend:s.last.bend*keep,
    hint:s.last.hint.clone().multiplyScalar(keep)};
  }
  const w=l[15+j],e=l[13+j],shoulder=l[11+j];
  const gain=smoothstep(h.delta.y,.10,.27);
  // Store lateral position in shoulder widths, independent of lap calibration.
  h.mix=smoothstep(h.delta.y,0,.15);
  h.delta.x=clamp((midX-w.x)/span,-1.8,1.8)*h.mix;
  const peer=tracks[1-j];
  const other=pose.hands[1-j]?l[16-j]:now-peer.time<=200?peer.wrist:null;
  if(valid(other)){
   // Blend out independent lap heights near contact. Separate wrists in depth.
   const close=gain*(1-smoothstep(distance(w,other),.12,.48));
   const y=clamp(((shoulder.y+l[12-j].y)/2-w.y)*H/W/span*.39+.3393,0,.55);
   h.delta.y=T.MathUtils.lerp(h.delta.y,y,close);
   h.delta.z+=(j?-1:1)*.029*close*depth.blend;
  }
  const hint=V();
  if(valid(e)&&(e.visibility??1)>.58){
   hint.set(clamp((shoulder.x-e.x)/span,-.58,.58)*.12,
    clamp((shoulder.y-e.y)*H/W/span+.64,-.42,.42)*.1,0).multiplyScalar(gain);
  }
  h.hint=hint;
  if(s.last&&age<=200){
   // Suppress stationary noise without delaying deliberate movement.
   const speed=h.delta.distanceTo(s.last.delta)/Math.max(.012,age/1000);
   const alpha=1-Math.exp(-age*(.009+.055*smoothstep(speed,.055,.52)));
   h.delta.lerp(s.last.delta,(1-alpha)*gain);
   h.mix=T.MathUtils.lerp(h.mix,s.last.mix,(1-alpha)*gain);
   h.bend=T.MathUtils.lerp(s.last.bend,h.bend,1-Math.exp(-age*.012));
  }
  s.time=now;s.wrist=w;s.last=h;
  return h;
 });
 return pose;
}
export function createRig(body){
 const bone=name=>body.skeleton.getBoneByName(name);
 const pos=o=>o.getWorldPosition(V());
 const worldQ=o=>o.getWorldQuaternion(Q());
 const arms=sides.map(side=>{
  const [upper,fore,hand]=['Arm','ForeArm','Hand'].map(n=>bone(side+n));
  const A=pos(upper),B=pos(fore),C=pos(hand);
  return {upper,fore,hand,home:C,elbow:B,hint:V(),delta:V(),bend:0,l:A.distanceTo(B),r:B.distanceTo(C)};
 });
 const width=pos(arms[1].upper).x-pos(arms[0].upper).x;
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
   arm.hint.lerp(h?.hint||V(),t);
   const goal=h?h.delta.clone():V();
   if(h)goal.x=goal.x*width+(pos(chest).x-home.x)*h.mix;
   delta.lerp(goal,t);arm.bend+=((h?.bend||0)-arm.bend)*t;
   upper.quaternion.identity();fore.quaternion.identity();hand.quaternion.identity();
   const A=pos(upper),axis=home.clone().add(delta).sub(A);
   const d=clamp(axis.length(),Math.abs(l-r)+.001,l+r-.001);axis.normalize();
   const C=A.clone().addScaledVector(axis,d);
   const along=(l*l-r*r+d*d)/(2*d);
   const pole=elbow.clone().sub(A);pole.z+=delta.y*.38;
   pole.add(arm.hint);
   // Keep elbows on their own side even with overlapping wrists.
   pole.x+=(i?1:-1)*.045*smoothstep(delta.y,.1,.27);
   pole.addScaledVector(axis,-pole.dot(axis)).normalize();
   const B=A.clone().addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,l*l-along*along)));
   point(upper,fore,B);point(fore,hand,C);
   const inward=(i?1:-1)*.46*smoothstep(delta.y,.1,.26)*
    (1-smoothstep(Math.abs(C.x-pos(chest).x),.06,.25));
   hand.quaternion.copy(worldQ(fore).invert()
    .multiply(Q().setFromAxisAngle(V(0,1,0),inward))
    .multiply(Q().setFromAxisAngle(V(1,0,0),arm.bend)));
  });
 }
 return {drive:(p,dt)=>update(p,1-Math.exp(-dt*12)),reset:(t=1)=>update(null,t),
  anchors(cam){
   const project=v=>{const z=v.clone().applyMatrix4(cam.matrixWorldInverse).z;v.project(cam);return [(1+v.x)*1472,(1-v.y)*824,z]};
   const c=project(pos(chest)),base=project(center.clone());
   return {offset:[c[0]-base[0],c[1]-base[1]],arms:arms.map(({upper,fore,hand},i)=>{
    const wrist=pos(hand),base=n=>pos(bone(sides[i]+'Hand'+n+'1'));
    const index=base('Index'),pinky=base('Pinky');
    const knuckles=index.clone().add(base('Middle')).add(base('Ring')).add(pinky).multiplyScalar(.25);
    const normal=index.sub(pinky).cross(knuckles.clone().sub(wrist)).normalize();
    const palm=wrist.clone().lerp(knuckles,.63).addScaledVector(normal,i?.012:-.012);
    return [palm,pos(fore),pos(upper),wrist].map(project);
   })};
  }};
}
