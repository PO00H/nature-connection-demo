import {setup as grove,linen} from '../v020e/air.js?rev=2';
import {Quality} from './regions.mjs';
import {cut,hands,fogInterval} from './signal.mjs';
import {breeze} from './breeze.js';
import {shade,ripple} from './light.js';
export {linen};

function vector(n=4){return {value:new Float32Array(n)}}
function sample(u,x,empty){
 const f=x.field;
 if(empty){
  u.nearF.value.fill(0);u.middleF.value.fill(0);u.farF.value.fill(0);
  u.whereF.value.fill(0);u.groveF.value.fill(0);u.delayF.value.fill(0);u.readyF.value.fill(0);u.inlandF.value.fill(0);
  return;
 }
 u.nearF.value.set(f.near);u.middleF.value.set(f.middle);u.farF.value.set(f.far);
 let mean=0;
 for(let j=0;j<7;j++){
  if(j<4){u.whereF.value[j]=f.lit[j];u.readyF.value[j]=f.memory[j]}
  else u.inlandF.value[j-4]=f.memory[j];
  mean+=f.memory[j]/7;
 }
 u.inlandF.value[3]=mean;
 for(let j=0;j<3;j++)u.groveF.value[j]=f.lit[4+j];
 u.groveF.value[3]=x.time;
 const history=f.tape,delay=u.delayF.value;
 for(let j=0;j<16;j++){
  const k=(4*f.cursor-48*j+history.length)%history.length;
  const d=history[k],g=history[k+1],side=history[k+2];
  delay[4*j]=g*side;delay[4*j+1]=g*(1-side);
  delay[4*j+2]=d*side;delay[4*j+3]=d*(1-side);
 }
}

export function setup(renderer,scene,base,camera,maps,edition=null){
 const u={bankCut:cut,palmF:hands,nearF:vector(),middleF:vector(),farF:vector(),
  whereF:vector(),groveF:vector(),delayF:vector(64),readyF:vector(),inlandF:vector()};
 // A newer comparison may have its own boundary. Keep this edition's full
 // exchange on both sides in that case, including its growth and ledger.
 const boundary=edition?.cut??cut;
 if(edition)Object.assign(u,edition.uniforms);
 const motion=breeze(renderer,u,edition?.plants);
 const air=grove(renderer,scene,base,camera,maps,{cut:boundary,shade:edition?.shade??shade,breeze:motion});
 const pace=air.pace,update=air.update,shader=air.shader;
 const quality=new Quality(),fixed=new URLSearchParams(location.search).get('quality')==='low';
 const pause=document.getElementById('pause');
 Object.assign(air.uniforms,u);
 air.shader=source=>shader((edition?.ripple??ripple)(source));
 air.pace=(dt,x,empty)=>{
  if(!empty&&!document.hidden&&pause.getAttribute('aria-pressed')!=='true')quality.update(dt);
  x.field.tier=fixed?2:quality.tier;
  // Do not change the left-hand reference's cadence during comparison.
  const eco=x.field.tier===2&&boundary.value===0;
  motion.interval=eco?.112:.055;fogInterval.value=eco?.166:.09;
  return pace(dt,x,empty);
 };
 air.update=(x,revision,empty)=>{
  sample(u,x,empty);
  edition?.sample(x,empty);
  return update(x,revision,empty);
 };
 return air;
}
