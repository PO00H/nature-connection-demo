import {Session as Breath} from '../v022/score.mjs';

const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)};

// Design coefficients, not a physiological score. Keep the exchange ledger intact.
export class Session extends Breath{
 reset(){
  super.reset();
  this.vitality=0;
  this.rates=[];
  this.source='';this.packet=null;
  this.sampleIn=0;
  this.stability=null;
  this.rhythm=.25;
  this.halves=[];
  this.prevPhase='rest';
  this.prevStart=0;
  this.lastActive=0;
  this.drive=0;
 }
 sample(){
  const {source,bpm,raw}=this.heart;
  const rate=raw??bpm;
  if(source!==this.source){
   this.source=source;this.packet=null;this.rates.length=0;this.stability=null;this.sampleIn=0;
  }
  if(--this.sampleIn>0)return;
  this.sampleIn=120;
  if(!['sim','ble'].includes(source)||!Number.isFinite(rate)||rate<35||rate>210){
   this.rates.length=0;this.stability=null;return;
  }
  // Repeated display frames must not turn a single BLE packet into a stable signal.
  const packet=this.heart.packet;
  if(source==='ble'&&packet!=null&&packet===this.packet)return;
  this.packet=packet;
  const a=this.rates;
  a.push(rate);
  if(a.length>15)a.shift();
  if(a.length<5)return;
  const mean=a.reduce((s,x)=>s+x,0)/a.length;
  const sd=Math.sqrt(a.reduce((s,x)=>s+(x-mean)**2,0)/a.length);
  this.stability=1-smooth((sd-1.5)/6);
 }
 observe(){
  const gap=this.time-this.lastActive;
  if(gap>2||this.phase==='rest'){
   this.halves.length=0;this.rhythm=.25;
  }else if(this.prevPhase!=='rest'){
   // Compare inhale and exhale on a common cycle-length scale.
   const span=(this.time-this.prevStart)/(this.prevPhase==='out'?.56:.44);
   const a=this.halves;
   a.push(span);
   if(a.length>5)a.shift();
   const mean=a.reduce((s,x)=>s+x,0)/a.length;
   const cv=Math.sqrt(a.reduce((s,x)=>s+(x-mean)**2,0)/a.length)/mean;
   this.rhythm=smooth((mean-3.2)/4.3)*(1-smooth((cv-.08)/.38))*Math.min(1,a.length/3);
  }
  this.prevPhase=this.phase;this.prevStart=this.time;
 }
 tick(auto){
  this.sample();
  const before=this.time;
  super.tick(auto);
  if(this.phase!==this.prevPhase)this.observe();
  if(!this.active)return;
  this.lastActive=this.time;
  // A missing stream leaves a modest independent breathing response.
  const heart=this.stability??.28;
  const target=(.16+.84*heart)*(.4+.6*this.rhythm);
  this.drive+=(target-this.drive)/360;
  const wave=Math.sin(Math.PI*this.progress);
  const weight=(this.phase==='out'?1.55:.30)*(.3+1.1*wave);
  this.vitality=Math.min(1,this.vitality+(this.time-before)*weight*this.drive/100);
 }
}
