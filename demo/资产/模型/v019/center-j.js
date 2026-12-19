import {solve as measure} from './rig.js';
import {solve as track} from './rig-f.js?rev=1';
export {loadSeated,createRig,vertex} from './rig-f.js?rev=1';

const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
function neutral(samples){
 const b={...samples[0]};
 for(const key of ['span','tilt','turn','roll','yaw'])b[key]=median(samples.map(s=>s[key]));
 for(const key of ['mid','nose']){
  b[key]=b[key].clone();
  for(const axis of ['x','y','z'])b[key][axis]=median(samples.map(s=>s[key][axis]));
 }
 return b;
}
export function solve(points,W,H,cal,now=performance.now()){
 // Read a fresh geometric pose without changing hand or smoothing history.
 const probe={};
 if(!measure(points,W,H,probe))return null;
 const b=probe.base;
 const hips=[23,24].every(i=>points[i]?.visibility>.72&&points[i].y<.99&&points[i].y>points[11].y&&Number.isFinite(points[i].x));
 const lateral=hips?(b.mid.x+(points[23].x+points[24].x)/2)/b.span:0;
 const upright=Math.abs(b.tilt)<.075&&Math.abs(b.roll)<.10&&
  Math.abs(b.nose.x)<.085&&Math.abs(b.turn)<.21&&Math.abs(b.yaw)<.24&&
  Math.abs(lateral)<.12;
 if(!cal.base||now-cal.last>1500){
  // Start tracking immediately, but never treat a tilted pose as vertical.
  cal.base=neutral([b]);
  const base=cal.base;
  base.tilt=base.turn=base.roll=base.yaw=base.nose.x=0;
  base.mid.x=hips?b.mid.x-lateral*b.span:-.5;
  cal.hand15=b.mid.clone().set(-.68,-.93,0);
  cal.hand16=b.mid.clone().set( .68,-.93,0);
  cal.aligned=false;
  delete cal.torso;
 }
 if(!upright||!cal.samples||now-cal.last>200)cal.samples=[];
 cal.last=now;
 const frames=cal.samples;
 if(upright)frames.push(b);
 if(frames.length>11)frames.shift();
 if(frames.length===11){
  const ref=neutral(frames);
  const stable=frames.every(s=>Math.abs(s.mid.x-ref.mid.x)<.035*ref.span&&
   Math.abs(s.span/ref.span-1)<.05&&Math.abs(s.tilt-ref.tilt)<.045&&
   Math.abs(s.nose.x-ref.nose.x)<.045);
  if(stable){
   // Limit how much an almost-upright sample may bias a later true vertical.
   const bound=(v,r)=>Math.max(-r,Math.min(r,v));
   ref.tilt=bound(ref.tilt,.018);ref.roll=bound(ref.roll,.025);
   ref.turn=bound(ref.turn,.065);ref.yaw=bound(ref.yaw,.04);
   ref.nose.x=bound(ref.nose.x,.02);
   if(!cal.aligned){
    cal.base=ref;
    cal.aligned=true;
   }else{
    // Changing seats should recenter lateral motion. Keep the distance
    // reference fixed so a sustained forward lean remains visible.
    for(const key of ['tilt','roll','turn','yaw'])cal.base[key]+=.12*(ref[key]-cal.base[key]);
    cal.base.nose.x+=.12*(ref.nose.x-cal.base.nose.x);
    cal.base.mid.x+=.28*(ref.mid.x-cal.base.mid.x);
   }
   cal.uprightAt=now;
  }
 }
 const pose=track(points,W,H,cal,now);
 if(!pose)return null;
 // Smooth zero band, full response outside the neutral zone.
 for(const [key,r] of Object.entries({lean:.026,forward:.022,turn:.045,tilt:.012,roll:.025,yaw:.06,pitch:.035})){
  const t=Math.min(1,Math.max(0,Math.abs(pose[key])/r-1));
  pose[key]*=t*t*(3-2*t);
 }
 return pose;
}
