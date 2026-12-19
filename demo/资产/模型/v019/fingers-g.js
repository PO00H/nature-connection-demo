import {Vector3,Quaternion,Matrix4,MathUtils} from 'three';
const V=()=>new Vector3(),Q=()=>new Quaternion();
const names=['Thumb','Index','Middle','Ring','Pinky'];
function frame(index,middle,pinky){
 const x=index.clone().sub(pinky).normalize(),y=middle.clone().normalize();
 const z=V().crossVectors(x,y);
 if(z.lengthSq()<.08)return null;
 z.normalize();x.crossVectors(y,z);
 return Q().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z));
}
// Associate by the stabilized pose wrists, never by detector array order.
export function matchHands(result,pose,cal,W,H,now){
 const state=cal.fingers??=[{},{}],out=[null,null];
 if(!pose)return out;
 const span=cal.base.span;
 const hands=result?.landmarks||[];
 const cost=(j,i)=>{
  const t=cal.tracks[j],p=hands[i]?.[0];
  if(!p||!t.wrist||!pose.hands[j]||now-t.time>180)return 10;
  const d=Math.hypot(p.x-t.wrist.x,(p.y-t.wrist.y)*H/W)/span;
  const label=result.handedness?.[i]?.[0];
  // The detector receives unmirrored video.
  return d+(label?.score>.75&&label.categoryName!==['Right','Left'][j] ? .14:0);
 };
 let best=.64,pair=[-1,-1];
 for(let a=-1;a<hands.length;a++)for(let b=-1;b<hands.length;b++){
  if(a===b&&a!==-1)continue;
  const score=(a<0?.32:cost(0,a))+(b<0?.32:cost(1,b));
  if(score<best){best=score;pair=[a,b]}
 }
 pair.forEach((i,j)=>{
  const world=result?.worldLandmarks?.[i],s=state[j];
  if(world?.length!==21||!world.every(p=>Number.isFinite(p.x+p.y+p.z)))return;
  const p=world.map(v=>new Vector3(-v.x,-v.y,-v.z));
  const width=p[5].distanceTo(p[17]);
  if(width<.015)return;
  const ratio=p[4].distanceTo(p[8])/width;
  s.pinch=ratio<(s.pinch&&now-s.time<200?.47:.32);s.time=now;
  out[j]={p,points:hands[i],pinch:s.pinch};
 });
 // Pose z shares a torso origin. Hand world coordinates are palm-relative.
 const [a,b]=cal.tracks.map(t=>t.wrist);
 if(a&&b&&pose.hands.every(h=>h&&!h.held)){
  const gap=Math.hypot(a.x-b.x,(a.y-b.y)*H/W)/span;
  const close=1-MathUtils.smoothstep(gap,.12,.48);
  const dz=(a.z-b.z)/span;
  if(Math.abs(dz)>.09)cal.front=dz<0?0:1;
  if(cal.front===1)pose.hands=pose.hands.map((h,j)=>{
   const delta=h.delta.clone();
   delta.z+=(j?-1:1)*.058*close*MathUtils.smoothstep(delta.y,.1,.27);
   return {...h,delta};
  });
 }
 return out;
}
export function fingerRig(body){
 const arms=['LeftHand','RightHand'].map(side=>{
  const bone=n=>body.skeleton.getBoneByName(side+n);
  const bind=frame(...['Index1','Middle1','Pinky1'].map(n=>bone(n).position)).invert();
  const links=names.flatMap((n,i)=>[1,2,3].map(k=>({
   joint:bone(n+k),axis:bone(n+(k+1)).position.clone().normalize(),id:4*i+k
  })));
  return {hand:bone(''),bind,links,q:Q(),weight:0};
 });
 return (samples,dt,now)=>{
  arms.forEach((arm,j)=>{
   const {hand,bind,links,q}=arm,p=samples?.[j]?.p;
   const palm=p&&frame(...[5,9,17].map(i=>p[i].clone().sub(p[0])));
   const alpha=1-Math.exp(-dt*18);
   if(palm){
    const target=palm.multiply(bind);
    if(!arm.weight)q.copy(target);else q.slerp(target,alpha);
    arm.time=now;
   }
   const live=samples&&now-arm.time<160;
   arm.weight+=((live?1:0)-arm.weight)*alpha;
   const parent=hand.parent.getWorldQuaternion(Q());
   hand.quaternion.slerp(parent.invert().multiply(q),arm.weight);
   const orientation=hand.getWorldQuaternion(Q());
   let basis;
   for(const {joint,axis,id} of links){
    if(id%4===1)basis=orientation.clone();
    if(palm){
     const dir=p[id+1].clone().sub(p[id]).applyQuaternion(basis.clone().invert());
     if(dir.lengthSq()>.000001){
      const target=Q().setFromUnitVectors(axis,dir.normalize());
      const limit=id%4===1?1.6:1.95;
      const angle=target.angleTo(Q());
      if(angle>limit)target.slerp(Q(),1-limit/angle);
      joint.quaternion.slerp(target,alpha);
     }
    }else if(!live)joint.quaternion.slerp(Q(),alpha);
    basis.multiply(joint.quaternion);
   }
  });
 };
}
