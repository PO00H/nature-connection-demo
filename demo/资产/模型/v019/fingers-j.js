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
  const history=state[j],age=now-history.time;
  const prior=age<220?Math.min(.18,Math.hypot(p.x-history.x-history.vx*age,
   (p.y-history.y-history.vy*age)*H/W)/span*.55):0;
  const mismatch=label?.score>.78&&label.categoryName!==['Right','Left'][j];
  return d+prior+(mismatch?.105:0);
 };
 const options=[];
 for(let a=-1;a<hands.length;a++)for(let b=-1;b<hands.length;b++){
  if(a===b&&a!==-1)continue;
  const score=(a<0?.32:cost(0,a))+(b<0?.32:cost(1,b));
  options.push({score,pair:[a,b]});
 }
 options.sort((a,b)=>a.score-b.score);
 // An unresolved tie must never pick a side by detector enumeration order.
 const pair=options[0].pair.map((id,j)=>options.some(o=>
  o.score-options[0].score<.035&&o.pair[j]!==id)?-1:id);
 pair.forEach((i,j)=>{
  const world=result?.worldLandmarks?.[i],s=state[j];
  if(world?.length!==21||!world.every(p=>Number.isFinite(p.x+p.y+p.z)))return;
  const p=world.map(v=>new Vector3(-v.x,-v.y,-v.z));
  const width=p[5].distanceTo(p[17]);
  if(width<.015)return;
  const ratio=p[4].distanceTo(p[8])/width;
  const {x,y}=hands[i][0],dt=now-s.time;
  for(const [axis,value] of [['x',x],['y',y]]){
   const v='v'+axis;
   s[v]=dt>0&&dt<220?.45*s[v]+.55*(value-s[axis])/dt:0;
   s[axis]=value;
  }
  s.pinch=ratio<(s.pinch&&now-s.time<200?.47:.32);s.time=now;
  out[j]={p,points:hands[i],pinch:s.pinch};
 });
 return out;
}
export function fingerRig(body){
 const arms=['LeftHand','RightHand'].map(side=>{
  const bone=n=>body.skeleton.getBoneByName(side+n);
  const bind=frame(...['Index1','Middle1','Pinky1'].map(n=>bone(n).position)).invert();
  const links=names.flatMap((n,i)=>[1,2,3].map(k=>({
   joint:bone(n+k),axis:bone(n+(k+1)).position.clone().normalize(),id:4*i+k
  })));
  return {hand:bone(''),bind,links,q:Q(),weight:0,twist:0,rollAxis:bone('Middle1').position.clone().normalize(),axis:bone('').position.clone().normalize()};
 });
 return (samples,dt,now)=>{
  arms.forEach((arm,j)=>{
   const {hand,bind,links,q}=arm,p=samples?.[j]?.p;
   const palm=p&&frame(...[5,9,17].map(i=>p[i].clone().sub(p[0])));
   const alpha=1-Math.exp(-dt*18);
   const target=palm?.multiply(bind);
   if(!samples){
    arm.time=arm.pending=arm.step=undefined;
    arm.weight=arm.twist=0;
   }
   // Reject an isolated palm normal reversal from an edge-on hand.
   if(target&&arm.weight>.5&&q.angleTo(target)>1.55&&
     (!arm.pending||arm.pending.angleTo(target)>.65)){
    arm.pending=target;
   }else arm.pending=null;
   const accepted=target&&!arm.pending;
   if(accepted){
    const before=q.clone(),elapsed=(now-arm.time)/1000;
    // Reduce lag during deliberate fast turns without amplifying resting noise.
    const error=q.angleTo(target);
    const fast=MathUtils.smoothstep(error/dt,5,12);
    const follow=1-Math.exp(-dt*(18+35*fast));
    if(arm.weight<.01)q.copy(target);
    else q.rotateTowards(target,Math.min(dt*(10+9*fast),follow*error));
    // Estimate angular velocity only from consecutive, consistent rotations.
    const step=before.invert().multiply(q);
    if(step.w<0)step.set(-step.x,-step.y,-step.z,-step.w);
    const speed=Q().angleTo(step)/elapsed;
    const prior=arm.step;
    const xyz=V().set(step.x,step.y,step.z).normalize();
    const priorLength=prior?Math.hypot(prior.x,prior.y,prior.z):0;
    const consistent=priorLength>.004&&(xyz.x*prior.x+xyz.y*prior.y+xyz.z*prior.z)>.7*priorLength;
    // At 20 Hz the hand can disappear after just one fast sample.
    // Only bridge that start if motion is mostly roll about the palm axis.
    const rollStart=prior&&priorLength<=.004&&speed>6&&speed<16&&
     Math.abs(xyz.dot(arm.rollAxis))>.8&&arm.weight>.9;
    arm.coast=elapsed>0&&elapsed<.11&&speed>.35&&speed<19.1&&(consistent||rollStart);
    arm.step=step;arm.period=elapsed;arm.speed=speed;arm.predicted=0;
    arm.time=now;
   }else if(samples&&arm.coast&&now-arm.time<=120){
    // Briefly continue palm motion, leaving occluded fingers unchanged.
    const fast=MathUtils.smoothstep(arm.speed,5,12);
    const decay=Math.exp(-(now-arm.time)/(210-65*fast));
    // Bound extrapolation even with a long gap or uneven inference rate.
    const angle=Math.min(.53,Math.max(0,.92-arm.predicted),arm.speed*dt*decay);
    arm.predicted+=angle;
    q.multiply(Q().slerp(arm.step,angle/(arm.speed*arm.period))).normalize();
   }
   const live=samples&&now-arm.time<210;
   arm.weight+=((live?1:0)-arm.weight)*alpha;
   // Split swing and twist about the actual elbow-to-wrist axis. rig.drive
   // restores the IK pose every tick. Cancel the extra roll at the wrist.
   const fore=hand.parent,axis=arm.axis;
   const foreQ=fore.getWorldQuaternion(Q());
   const rest=foreQ.clone().multiply(hand.quaternion);
   const desired=rest.clone().slerp(q,arm.weight);
   const diff=foreQ.clone().invert().multiply(desired).multiply(rest.invert()).multiply(foreQ);
   const along=diff.x*axis.x+diff.y*axis.y+diff.z*axis.z;
   let twist=2*Math.atan2(along,diff.w);
   if(Math.hypot(along,diff.w)<.08)twist=arm.twist;
   else{
    twist=Math.atan2(Math.sin(twist),Math.cos(twist));
    if(Math.abs(twist)>2.8&&Math.abs(arm.twist)>.5)twist=Math.sign(arm.twist)*Math.abs(twist);
    twist=MathUtils.clamp(twist*.56,-1.12,1.12);
   }
   arm.twist+=((samples?twist:0)-arm.twist)*(1-Math.exp(-dt*13));
   fore.quaternion.multiply(Q().setFromAxisAngle(axis,arm.twist));
   hand.quaternion.copy(fore.getWorldQuaternion(Q()).invert().multiply(desired));
   const orientation=accepted?target:desired;
   let basis;
   for(const {joint,axis,id} of links){
    if(id%4===1)basis=orientation.clone();
    if(accepted){
     const dir=p[id+1].clone().sub(p[id]).applyQuaternion(basis.clone().invert());
     if(dir.lengthSq()>.000001){
      const target=Q().setFromUnitVectors(axis,dir.normalize());
      const limit=id%4===1?1.6:1.95;
      const angle=target.angleTo(Q());
      if(angle>limit)target.slerp(Q(),1-limit/angle);
      const angleStep=joint.quaternion.angleTo(target);
      const response=1-Math.exp(-dt*(8+15*MathUtils.smoothstep(angleStep,.04,.38)));
      joint.quaternion.rotateTowards(target,Math.min(12*dt,response*angleStep));
     }
    }else if(!live)joint.quaternion.slerp(Q(),alpha);
    basis.multiply(joint.quaternion);
   }
  });
 };
}
