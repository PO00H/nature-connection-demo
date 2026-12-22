import {setup as lake,linen} from '../v020f/air.js?rev=2';
import {divide,windG} from './signal.mjs';
import {plantMotion} from './breeze.js';
import {shade,ripple} from './light.js';
export {linen};

export function setup(renderer,scene,base,camera,maps){
 return lake(renderer,scene,base,camera,maps,{
  cut:divide,uniforms:{edgeG:divide,windG},plants:plantMotion(camera),shade,ripple,
  sample(x,empty){
   if(empty)windG.value.fill(0);
   else windG.value.set(x.wind.samples);
  }
 });
}
