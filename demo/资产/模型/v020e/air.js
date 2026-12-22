import {wind} from './wind.js?rev=1';
import {cliffPass} from '../v020d/relief.js?rev=2';
import {escarpment} from './strata.mjs?rev=1';
import {setup as garden,linen} from '../v020d/garden.js?rev=2';
import * as T from 'three';
import {shade} from './patina.js?rev=1';
import {opening} from './opening.mjs';
export {linen};
const willow=await new T.TextureLoader().loadAsync(new URL('./willow.png',import.meta.url).href);
willow.colorSpace=T.NoColorSpace;
willow.generateMipmaps=false;
willow.minFilter=willow.magFilter=T.NearestFilter;

// Blending the ground albedo alone would still replace the entire underlying
// daylight pass on the first frame. Start the premultiplied layer at zero.
// Capillary low spots lead, followed by a bloom on favourable clusters.
function hydration(limitE){
 return {
  uniforms:{limitE},
  header:'uniform float limitE;',
  coverage:`gl_FragCoord.x<limitE ? 1. :
   smoothstep(.04+.071*(1.-pocket)+.019*(1.-mottling),
              .194+.094*(1.-pocket)+.038*(1.-mottling),life)`,
  bloom:`gl_FragCoord.x<limitE ? (life>.09?1.:0.) :
   smoothstep(.085,.281, life-.094*(1.-pocket)-.105*(1.-mottling)
       +.077*(fuzz-.5)+.067*(tendril-.5)+.057*(spread-.5))`
 };
}

export function setup(renderer,scene,base,camera,maps,edition){
 const boundary={value:0};
 const air=garden(renderer,scene,base,camera,maps,{
  boundary:edition?.cut??boundary,shade:edition?.shade??shade,warmLayers:true,breeze:edition?.breeze
 });
 air.uniforms.ridgeE={value:cliffPass(renderer,scene,camera,escarpment)};
 air.uniforms.limitE=boundary;
 air.uniforms.willow={value:willow};
 air.hydration=hydration(boundary);
 air.pace=opening(document);
 wind(renderer,camera,air,boundary);
 return air;
}
