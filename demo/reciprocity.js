// Time in seconds. Transfer at departure → flight → arrival; never rebuild flights on a phase change.
const clamp=v=>Math.max(0,Math.min(1,v));
const ease=v=>{v=clamp(v);return v*v*(3-2*v)};
const step=1/120;
export const MAX_FLIGHTS=48;
export class Exchange{
 constructor(){this.reset()}
 reset(){
  Object.assign(this,{E:0,B:.2,lung:.7,phase:'rest',progress:0,duration:0,elapsed:0,time:0,
   steady:0,connected:true,serial:0,id:0,flights:[],toBody:0,toRock:0,amount:0,received:0,landed:0,
   remaining:0,next:0,last:null,seed:513,spent:0,supplied:0,startLung:.7});
 }
 rand(){return ((this.seed=Math.imul(this.seed,1664525)+1013904223>>>0)/4294967296)}
 begin(phase){
  if(this.phase===phase)return;
  this.steady=this.progress>=.86?Math.min(4,this.steady+1):0;
  this.serial++;this.phase=phase;this.elapsed=this.progress=0;this.startLung=this.lung;
  this.duration=phase==='out'?4.48:phase==='in'?3.52:0;
  this.gift=.04+.01*this.steady;
  this.amount=0;
  this.last=null;
 }
 get active(){return this.phase!=='rest'&&this.progress<1}
 emit(dt){
  const incoming=this.phase==='in';
  // One shared emitter clock for both directions, including rapid reversals.
  const spawn=this.time+1e-9>=this.next;
  if(!spawn&&!this.last)return;
  if(spawn&&this.flights.length>=MAX_FLIGHTS)return;
  const share=dt/this.duration;
  let qty,give=0,back=0;
  if(incoming){
   qty=Math.min(.06*share,this.E,1-this.B-this.toBody);
  }else{
   const free=Math.max(0,1-this.E-this.toRock);
   // Reserve room for the return current. Taper only new supply near saturation.
   const metabolism=Math.min(Math.max(0,this.B-.2),.02*share);
   this.B-=metabolism;this.spent+=metabolism;
   back=Math.min(free,.04*share,Math.max(0,this.B-.2));
   give=Math.min(free-back,this.gift*share*ease(free/.24));
   qty=give+back;
  }
  if(qty<1e-11)return;
  if(spawn){
   const r=this.rand(),left=this.rand()<.43;
   const travel=incoming?(left?1.16: .91)+r*.31:1.08+r*.45;
   const dwell=.105+this.rand()*.16,arm=.40+this.rand()*.18;
   this.last={id:++this.id,serial:this.serial,incoming,left,start:this.time,travel,dwell,arm,
    life:travel+(incoming?dwell+arm:0),qty:0,seed:this.rand()*6.283,offset:this.rand()*2-1,size:this.rand()};
   this.flights.push(this.last);
   const density=this.flights.length/MAX_FLIGHTS;
   this.next=this.time+.031+.037*this.rand()+.052*density*density+.014*(1+Math.sin(this.time*7));
  }
  this.depart?.(this.last,qty);
  this.last.qty+=qty;this.amount+=qty;
  if(incoming){this.E-=qty;this.toBody+=qty}
  else{this.supplied+=give;this.B-=back;this.toRock+=qty}
 }
 tick(auto){
  if(auto&&!this.active)this.begin(this.phase==='out'?'in':'out');
  this.time+=step;
  this.received*=Math.exp(-step/.56);this.landed*=Math.exp(-step/.34);
  for(let i=this.flights.length-1;i>=0;i--){
   const f=this.flights[i];
   if(this.time-f.start<f.life)continue;
   if(f.incoming){
    this.B+=f.qty;this.toBody=Math.max(0,this.toBody-f.qty);
    this.received=clamp(this.received+f.qty*116);
   }else{
    this.E+=f.qty;this.toRock=Math.max(0,this.toRock-f.qty);
    this.landed=clamp(this.landed+f.qty*146);
   }
   this.arrive?.(f);
   this.flights.splice(i,1);if(this.last===f)this.last=null;
  }
  if(this.active){
   const dt=Math.min(step,this.duration-this.elapsed);
   this.elapsed+=dt;this.progress=this.elapsed+1e-9>=this.duration?1:this.elapsed/this.duration;
   this.lung=this.startLung+((this.phase==='in'?1:0)-this.startLung)*ease(this.progress);
   this.emit(dt);
  }else if(!this.flights.length){
   const fade=Math.min(Math.max(0,this.B-.2),step*.005);
   this.B-=fade;this.spent+=fade;
  }
 }
 advance(dt,auto=false){
  if(!this.connected||!Number.isFinite(dt)||dt<=0)return;
  this.remaining+=dt;
  while(this.remaining+1e-10>=step){this.tick(auto);this.remaining-=step}
 }
}
