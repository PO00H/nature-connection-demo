import {Exchange} from '../v020g/flow.mjs';

// The Watch supplies a rate. Phase here is the displayed oscillator only,
// never a measured heartbeat or a reconstructed respiratory signal.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=x=>x*x*(3-2*x);
const HZ=120;

export class Session extends Exchange {
 reset(){
  super.reset();
  this.settle??=120;
  this.autoTime=0;
  this.round=0;
  this.period=0;
  this.beats=0;
  this.assist=false;
  this.exhale=0;
  this.heart??={source:'none',bpm:null,phase:null};
 }
 // Schedule both halves together. Neither a new packet nor a dropped
 // sensor can change the current breath's duration or restart a flight.
 plan(){
  const {bpm,phase,source}=this.heart;
  const valid=(source==='ble'||source==='sim')&&Number.isFinite(bpm)&&bpm>=35&&bpm<=210&&Number.isFinite(phase);
  const u=clamp(this.autoTime/this.settle,0,1);
  const ease=smooth(u);
  const lock=smooth(clamp((u-.56)/.44,0,1));
  let settled=8;
  if(valid){
   const beat=60/bpm;
   // Small changes around a half-beat boundary must not keep switching N.
   const count=8/beat;
   if(!this.beats||Math.abs(count-this.beats)>.68)this.beats=Math.round(count);
   const error=Math.round(phase)-phase;
   settled=clamp(beat*this.beats+clamp(error*beat*.74,-.24,.24)*lock,6.95,9.15);
  }else this.beats=0;
  // A few unequal opening breaths settle into a long, even rhythm.
  const n=this.round++;
  const early=4.86+.34*Math.sin(n*2.08-.6)+.16*Math.sin(n*1.17);
  const wanted=early*(1-ease)+settled*ease;
  const duration=this.period?this.period+clamp(wanted-this.period,-.72,1.12):wanted;
  const ticks=Math.round(duration*HZ);
  this.period=ticks/HZ;
  this.exhale=Math.round(ticks*.56)/HZ;
  this.assist=valid&&lock>0;
 }
 tick(auto){
  if(auto&&!this.active){
   const out=this.phase!=='out';
   if(out||!this.period)this.plan();
   super.begin(out?'out':'in');
   this.duration=out?this.exhale:this.period-this.exhale;
  }
  super.tick(false);
  if(auto)this.autoTime+=1/HZ;
  else if(this.phase==='rest')this.lung+=(.7-this.lung)*.007;
 }
}
