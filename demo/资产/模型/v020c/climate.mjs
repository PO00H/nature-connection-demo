// Read the exchange once. The slow response keeps daylight stable between breaths.
function ease(a,b,x){
 const t=Math.min(1,Math.max(0,(x-a)/(b-a)));
 return t*t*(3-2*t);
}
const follow=(v,t,dt,rise,fall)=>v+(t-v)*(-Math.expm1(-dt/(t>v?rise:fall)));
export class Climate{
 constructor(){this.reset(0)}
 reset(revision){
  this.revision=revision;this.time=this.reserve=this.draw=this.give=0;
  this.bank=this.wood=this.sky=this.drift=0;
 }
 update(x,revision,empty){
  if(this.revision!==revision||x.time<this.time||empty)this.reset(revision);
  if(empty)return;
  const dt=x.time-this.time;
  if(dt<=0)return;
  this.time=x.time;
  const pulse=x.active?Math.sin(Math.PI*x.progress):0;
  this.draw=follow(this.draw,x.phase==='in'?pulse:0,dt,.29,.79);
  this.give=follow(this.give,x.phase==='out'?pulse:0,dt,.44,1.23);
  this.drift+=dt*(.055+.36*this.draw-.134*this.give);
  this.reserve=follow(this.reserve,(x.vitality??(1-Math.exp(-12*x.E))),dt,1.55,30);
  this.bank=ease(.01,.72,this.reserve);
  this.wood=ease(.19,.825,this.reserve);
  this.sky=ease(.36,.895,this.reserve);
 }
}
