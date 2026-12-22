import {Exchange as Lake,zones} from '../v020f/regions.mjs';

// Continuous distance along the shore, from the wrists (0) to the crown (1).
// Each knot stores outgoing left / right and incoming left / right. The
// underlying exchange is the only clock and still owns all debits and arrivals.
export const STEPS=24;
const rate=120,length=448,channels=4;
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const response=(age,rise,hold,end)=>ease(age/rise)*(1-ease((age-hold)/(end-hold)));

class Wind {
 constructor(){
  this.samples=new Float32Array((STEPS+1)*channels);
  this.filtered=new Float32Array(this.samples.length);
  this.history=new Float32Array(length*channels);
  this.send=new Int16Array(STEPS+1);
  this.take=new Int16Array(STEPS+1);
  for(let i=0;i<=STEPS;i++){
   this.send[i]=Math.round(3.27*rate*i/STEPS);
   this.take[i]=Math.round(2.51*rate*(1-i/STEPS));
  }
  this.clear();
 }
 clear(){
  this.samples.fill(0);this.filtered.fill(0);this.history.fill(0);
  this.head=0;this.first=0;this.serial=-1;
 }
 step(x){
  // Inject a single crest, with a longer, softer lee. Delaying the entire
  // lung curve would make the distant sun peak during the following inhale.
  const air=this.history,m=this.samples,s=this.filtered,h=this.head=(this.head+1)%length;
  const w=channels*h;
  air.fill(0,w,w+4);
  if(x.active&&x.amount>0){
   if(this.serial!==x.serial){this.serial=x.serial;this.first=x.time}
   const age=x.time-this.first,out=x.phase==='out';
   const strength=out?response(age,.326,.416,1.055):response(age,.29,.367,.905);
   const west=zones[x.field.focus].pool[0]<1472,offset=w+(out?0:2);
   air[offset+(west?0:1)]=strength;
   // The quieter bank catches the same breeze a fraction later.
   air[offset+(west?1:0)]=.655*(out?response(age-.105,.34,.41,1.055):response(age-.082,.3,.38,.94));
  }
  // Stored direction and handedness travel with each disturbance. On
  // reversal a short breath continues to its destination and attenuates.
  for(let i=0;i<=STEPS;i++){
   const a=(h+length-this.send[i])%length*channels;
   const b=(h+length-this.take[i])%length*channels+2;
   const k=i*channels;
   for(let j=0;j<4;j++){
    const target=air[(j<2?a:b)+(j&1)];
    const prev=s[k+j];
    const value=prev+(target-prev)*(target>prev?.105:.048);
    s[k+j]=value<.00001?0:value;
   }
   // Each bank has one shared light budget. Smooth the max near 1
   // without attenuating faint or lone crests. Keep both filter inputs
   // intact so two crossing waves emerge with their original tails.
   for(let j=k;j<k+2;j++){
    const total=s[j]+s[j+2];
    const knee=Math.max(0,.12-Math.abs(total-1));
    const gain=1/(Math.max(1,total)+knee*knee/.48);
    m[j]=s[j]*gain;m[j+2]=s[j+2]*gain;
   }
  }
 }
}
export class Exchange extends Lake{
 reset(){
  super.reset();
  if(this.wind)this.wind.clear();else this.wind=new Wind();
 }
 tick(auto){super.tick(auto);this.wind.step(this)}
}
