import {spirit as lake} from '../v020f/spirit.js?rev=3';
import {divide} from './signal.mjs';

// A soft water bounce on the palms, with a smaller return on the wrists.
// The projected skeleton still moves in camera mode. Neither the guide nor
// the flight switch changes the exchange or spawns a second particle system.
function contact(fg,glow,palms,free,x,ice,gold,white,enabled){
 if(divide.value>=2272)return;
 const w=x.wind.samples;
 if(w[0]+w[1]+w[2]+w[3]<.009)return;
 fg.save();
 fg.beginPath();fg.rect(divide.value,0,2944-divide.value,1648);fg.clip();
 for(let j=0;j<2;j++){
  const [u,v]=palms[j],sign=j?1:-1;
  const b=free[j]*(enabled?.59:1);
  // Let the exhale lead the surface reflections and trail off softly.
  const giving=b*w[j]*(.72+.28*w[j]),taking=b*w[2+j];
  if(giving>.004){
   glow(gold,u+sign*6,v-1,105,.597*giving,53,fg);
   glow(white,u+sign*3,v-6,42,.166*giving,22,fg);
  }
  if(taking>.004){
   glow(ice,u,v-4,91,.547*taking,47,fg);
   glow(ice,u-sign*26,v-22,64,.185*taking,38,fg);
   glow(white,u,v-6,37,.116*taking,20,fg);
  }
 }
 fg.restore();
}
export function spirit(scene,camera){return lake(scene,camera,contact)}
