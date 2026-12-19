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
 if(!cal.base){
  // Sample independently so the first detected frame cannot bias the window.
  const probe={};
  if(!track(points,W,H,probe,now))return null;
  if(!cal.samples||now-cal.last>250)cal.samples=[];
  cal.last=now;
  const frames=cal.samples;
  frames.push(probe.base);
  if(frames.length>15)frames.shift();
  if(frames.length<15)return null;
  const b=neutral(frames);
  const steady=frames.filter(s=>Math.abs(s.span/b.span-1)<.055&&
   Math.hypot(s.mid.x-b.mid.x,s.mid.y-b.mid.y)<.045*b.span&&
   Math.abs(s.nose.x-b.nose.x)<.06&&Math.abs(s.tilt-b.tilt)<.06&&
   Math.abs(s.roll-b.roll)<.09&&Math.abs(s.turn-b.turn)<.18);
  if(steady.length<12)return null;
  cal.base=neutral(steady);
  // Use the same normalized lap height even when wrists enter at different
  // distances. A first sighting near the frame edge is not a knee measurement.
  cal.hand15=b.mid.clone().set(-.68,-.93,0);
  cal.hand16=b.mid.clone().set( .68,-.93,0);
  delete cal.samples;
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
