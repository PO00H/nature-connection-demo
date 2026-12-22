import {setup as create,linen} from '../v020f/air.js?rev=2';
import {divide,windG} from '../v020g/signal.mjs';
import {plantMotion} from '../v020g/breeze.js';
import {fogInterval} from '../v020f/signal.mjs';
import {shade,ripple,boundary} from './light.js';
import {Cadence,PatchClock} from './cadence.mjs';
import {meter} from './profile.mjs';
export {linen};
export {styleActor} from './light.js';

export function setup(renderer,scene,base,camera,maps){
 // Both sides use G's vertex motion. Leave its separator at zero and
 // compare only the lit fragments, with one set of draws even in split view.
 const air=create(renderer,scene,base,camera,maps,{
  cut:boundary,uniforms:{edgeG:divide,windG,quietEdge:boundary},
  plants:plantMotion(camera),shade,ripple,
  sample(x,empty){
   if(empty)windG.value.fill(0);
   else windG.value.set(x.wind.samples);
  }
 });
 const params=new URLSearchParams(location.search);
 const rate=document.getElementById('rate');
 const raw=params.get('fps');
 rate.value=['30','60','free'].includes(raw)?raw:'30';
 const clock=new Cadence(rate.value==='free'?0:Number(rate.value));
 const profile=meter(renderer.getContext(),params.get('trace')==='1');
 const grass=new PatchClock(),reeds=new PatchClock(),bank=new PatchClock();
 window.lakeProfile=profile;
 const frame=air.frame={grass,reeds,bank,begin:profile.begin,end:profile.end,
  due:now=>!document.hidden&&clock.due(now)};
 rate.onchange=()=>{
  clock.set(rate.value==='free'?0:Number(rate.value));
  document.getElementById('resetMetrics').click();
 };
 document.addEventListener('visibilitychange',()=>{
  frame.resume=true;clock.reset();grass.invalidate();reeds.invalidate();bank.invalidate();
 });
 const pace=air.pace;
 air.pace=(dt,x,empty)=>{
  const elapsed=pace(dt,x,empty);
  const eco=x.field.tier===2;
  // Keep the first wetting, small moss clusters and emerging stems live.
  // Once established, separate the offscreen geometry from live lighting.
  const full=boundary.value>0||x.E<.025||params.get('budget')==='original';
  if(!full){
   air.breeze.interval=eco?.139:.094;
   fogInterval.value=eco?.183:.094;
  }
  grass.period=full?0:eco?.064:.032;
  bank.period=grass.period;
  reeds.period=full?0:eco?.11:.064;
  return elapsed;
 };
 return air;
}
