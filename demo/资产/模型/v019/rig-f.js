import {solve as solveE} from './rig-e.js';
export {loadSeated,vertex,createRig} from './rig-e.js';

// Hold isolated spikes with a three-sample median. Only filter torso and
// head channels, leaving the wrist tracker and video overlay at source rate.
const scales={forward:.045,lean:.045,rise:.012,turn:.12,tilt:.055,pitch:.09,yaw:.14,roll:.09};
export function solve(points,W,H,cal,now=performance.now()){
 const pose=solveE(points,W,H,cal,now);
 if(!pose)return null;
 const f=cal.torso;
 if(!f||now-f.time>250){
  cal.torso={time:now,a:{...pose},b:{...pose},value:{...pose}};
  return pose;
 }
 const dt=now-f.time;
 for(const [k,scale] of Object.entries(scales)){
  const x=pose[k],a=f.a[k],b=f.b[k];
  const median=Math.max(Math.min(a,b),Math.min(x,Math.max(a,b)));
  const diff=median-f.value[k];
  const motion=Math.min(1,Math.abs(diff)/scale);
  const tau=130-105*motion;
  pose[k]=f.value[k]+=diff*(1-Math.exp(-dt/tau));
  f.a[k]=b;f.b[k]=x;
 }
 f.time=now;
 return pose;
}
