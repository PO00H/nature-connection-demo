// Wall-clock deadlines keep the remainder on 75/120/144 Hz displays.
// A late tab never pays back its skipped frames in a burst.
export class Cadence {
 constructor(fps=30){this.set(fps)}
 set(fps){
  this.fps=[0,30,60].includes(fps)?fps:30;
  this.step=this.fps?1000/this.fps:0;
  this.reset();
 }
 reset(){this.next=null}
 due(now){
  if(!this.step)return true;
  if(this.next===null||now-this.next>=this.step){
   this.next=now+this.step;return true;
  }
  if(now+.48<this.next)return false;
  this.next+=this.step;return true;
 }
}

// A cached geometry pass may skip a frame. A stationary clock must still
// converge to the exact paused pose once, including after a short breath.
export class PatchClock {
 constructor(){this.invalidate()}
 invalidate(){this.painted=this.seen=-Infinity}
 refresh(time,revision,period){
  const draw=revision!==this.revision || time<this.seen ||
   time-this.painted>=period || (time===this.seen && time!==this.painted);
  this.seen=time;
  if(draw){this.painted=time;this.revision=revision}
  return draw;
 }
}
