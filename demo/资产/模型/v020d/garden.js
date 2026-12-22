import * as T from 'three';
import {comparison} from './divider.mjs?rev=2';
import {setup as light,linen} from '../v020c/air.js?rev=2';
import {cliffPass,shade} from './relief.js?rev=1';
import {planting} from './plants.js?rev=1';
export {linen};

export function setup(renderer,scene,base,camera,maps,edition){
 const ridge=cliffPass(renderer,scene,camera);
 const air=light(renderer,scene,base,camera,maps,edition?.shade??shade);
 const {phase,tall,pond,mirror,thicket,fern}=planting(base,air.uniforms.fleckMap,air.uniforms.geometryMap,
  scene.getObjectByName('Twigs').geometry.getAttribute('position').array);
 const cut=air.uniforms.limitD={value:0};
 const breeze=edition?.breeze;
 const draw=breeze?obj=>breeze.draw(obj,camera):obj=>renderer.render(obj,camera);
 air.uniforms.reliefD={value:ridge};
 // Later editions compare two full gardens and share every plant batch.
 const boundary=edition?.boundary??cut;
 let changed=true,living=false;
 comparison(pixel=>{
  if(pixel===boundary.value)return;
  boundary.value=pixel;changed=true;
 });
 const tick=air.update;
 air.update=(x,revision,empty)=>{
  const repaint=tick(x,revision,empty);
  const {time,draw,give,reserve}=air.climate;
  phase.value.set(time,reserve,draw,give);
  const active=cut.value<2944&&!empty&&reserve>.035;
  const refresh=changed||repaint||active!==living;
  changed=false;living=active;
  return refresh;
 };
 // Tall stems overlap the crown cache. Hold their deformation until the
 // entire crown is restored. The pond and low ferns still move every frame.
 air.beforeGrass=redrawTop=>{
  if(!living)return;
  if(redrawTop)tall.value.copy(phase.value);
  renderer.setScissor(cut.value,0,2944-cut.value,redrawTop?1648:906);
  renderer.clearDepth();
  draw(mirror);draw(pond);
  draw(thicket);
  if(redrawTop||cut.value)renderer.setScissor(0,0,2944,906);
 };
 air.afterGrass=()=>{
  if(!living)return;
  if(cut.value)renderer.setScissor(cut.value,0,2944-cut.value,906);
  draw(fern);
  if(cut.value)renderer.setScissor(0,0,2944,906);
 };
 // Three caches screen and offscreen programs separately. Queue compilation
 // before the first breath. V020e also uploads the slope and canopy buffers
 // before their growth thresholds. A zero scissor excludes any fragments.
 air.prime=(object,pass='layer')=>{
  breeze?.prepare(object,pass);
  const previous=renderer.getRenderTarget();
  const cold=pass==='layer'&&edition?.warmLayers;
  const tiny=pass==='meadow'||cold?new T.WebGLRenderTarget(1,1):null;
  try{
   renderer.setRenderTarget(pass==='screen'?null:base);
   renderer.compileAsync(object,camera);
   if(tiny){
    if(cold){tiny.scissorTest=true;tiny.scissor.set(0,0,0,0)}
    renderer.setRenderTarget(tiny);
    renderer.render(object,camera);
   }
  }finally{
   renderer.setRenderTarget(previous);
   tiny?.dispose();
  }
 };
 if(breeze)air.prime.breeze=air.breeze=breeze;
 for(const mesh of [mirror,pond,thicket,fern])air.prime(mesh,'screen');
 return air;
}
