import {spirit as lake} from '../v020f/spirit.js?rev=3';
import {boundary} from './light.js';

// A continuous crest can straddle the divider. Draw the same contact
// through two clips only during a comparison, never a second simulation.
function contact(fg,glow,palms,free,x,ice,gold,white,enabled){
 const w=x.wind.samples;
 if(w[0]+w[1]+w[2]+w[3]<.009)return;
 const cut=boundary.value;
 for(let k=0;k<2;k++){
  const l=k?cut:0,r=k?2944:cut;
  if(r<=l)continue;
  fg.save();
  fg.beginPath();fg.rect(l,0,r-l,1648);fg.clip();
  for(let j=0;j<2;j++){
   const [u,v]=palms[j],sign=j?1:-1;
   const b=free[j]*(enabled?.59:1);
   const overlap=Math.min(w[j],w[2+j]);
   const gain=k?(enabled?.68:.83)/(1+.61*overlap):1;
   const giving=b*w[j]*(.72+.28*w[j]),taking=b*w[2+j];
   if(giving>.004){
    glow(gold,u+sign*6,v-1,105,.597*giving*gain,53,fg);
    glow(white,u+sign*3,v-6,42,.166*giving*gain*gain,22,fg);
   }
   if(taking>.004){
    glow(ice,u,v-4,91,.547*taking*gain,47,fg);
    glow(ice,u-sign*26,v-22,64,.185*taking*gain,38,fg);
    glow(white,u,v-6,37,.116*taking*gain*gain,20,fg);
   }
  }
  fg.restore();
 }
}
contact.gain=(u,arm)=>u<boundary.value?1:arm?.46:.61;
export function spirit(scene,camera){return lake(scene,camera,contact)}
