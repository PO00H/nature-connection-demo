// The V015 ledger owns all time, supply and transfer. These local balances
// partition its exact debits and credits. No extra source of energy or clock.
import {Exchange as Ledger,MAX_FLIGHTS} from '../../../reciprocity.js?rev=5';
export const zones=[
 // Attachment and waterline in the locked 2944 x 1648 camera. Remote
 // foliage answers through wind and light, never a spray over the head.
 {id:'ledge',name:'右岸苔石',capacity:.16,anchor:[2065,1097],pool:[2070,1151],distance:.22},
 {id:'shelf',name:'左岸岩隙',capacity:.16,anchor:[670,1042],pool:[704,1169],distance:.32},
 {id:'shallows',name:'左岸浅滩',capacity:.11,anchor:[900,1260],pool:[884,1254],distance:.15},
 {id:'lilies',name:'右侧荷湾',capacity:.12,anchor:[1938,1232],pool:[1940,1225],distance:.16},
 {id:'meadow',name:'林下草坡',capacity:.14,anchor:[1112,1058],pool:[1081,1162],distance:.59},
 {id:'root',name:'巨树根际',capacity:.15,anchor:[1680,861],pool:[1784,1143],distance:.77},
 {id:'crown',name:'巨树树冠',capacity:.16,anchor:[1840,323],pool:null,distance:1}
];
const N=zones.length,history=240;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const local=()=>new Float64Array(N);
const caps=[17,11,7],spacing=[.083,.135,.214];
export class Quality{
 constructor(){this.tier=0;this.slow=0;this.clear=0}
 update(dt){
  // The lake clock caps intervals at 300 ms. A single stall cannot fill
  // the 1.4 s slow window, but repeated capped frames must still count.
  if(!(dt>0&&dt<=.3))return this.tier;
  this.slow=dt>.041?this.slow+dt:Math.max(0,this.slow-1.4*dt);
  this.clear=dt<.038?this.clear+dt:Math.max(0,this.clear-4.8*dt);
  if(this.slow>1.4&&this.tier<2){this.tier++;this.slow=this.clear=0}
  else if(this.clear>5&&this.tier>0){this.tier--;this.slow=this.clear=0}
  return this.tier;
 }
}

export class Field{
 constructor(){
  this.stored=local();this.pending=local();this.score=local();
  this.age=local();this.flash=local();this.lit=local();
  this.memory=new Float32Array(N);
  this.tape=new Float32Array(history*4);
  this.near=new Float32Array(4);this.middle=new Float32Array(4);this.far=new Float32Array(4);
  // One fixed set of accounting records; the visual quota is separate.
  this.slots=Array.from({length:MAX_FLIGHTS},(_,slot)=>({
   slot,id:0,shares:local(),shown:false,palm:new Float32Array(3)
  }));
  this.free=new Int16Array(MAX_FLIGHTS);
  this.capacity=caps[0];
  this.tier=0;
  this.reset();
 }
 reset(){
  for(const a of [this.stored,this.pending,this.score,this.flash,this.lit,this.memory,this.near,this.middle,this.far,this.tape])a.fill(0);
  this.age.fill(-20);
  for(const p of this.slots){p.id=0;p.shown=false;p.shares.fill(0);this.free[p.slot]=p.slot}
  this.top=MAX_FLIGHTS;this.activeCount=this.visibleCount=0;
  this.focus=0;this.round=0;this.cursor=0;this.wait=0;this.lastChoice=-10;
 }
 packet(f){return this.slots[f.slotF]}
 select(x){
  // Adjacent inhale/exhale belong to one exchange. Prefer a rested,
  // responsive bank. A reversal shorter than a gesture keeps the anchor.
  if(x.phase!=='out'||x.time-this.lastChoice<1.85)return;
  let which=0,best=-Infinity;
  for(let i=0;i<N-1;i++){
   const z=zones[i],opposite=(z.pool[0]<1472)!==(zones[this.focus].pool[0]<1472);
   const rest=Math.min(6,this.round-this.age[i]);
   const free=clamp(1-(this.stored[i]+this.pending[i])/z.capacity);
   const live=this.stored[i]/z.capacity;
   const score=rest*.263+.31*free+.18*live-.32*z.distance+
    (opposite?.37:0)+.095*Math.sin(this.round*3.87+i*3.61)+(i===0?.25:0)+.075*z.capacity;
   if(score>best){best=score;which=i}
  }
  this.focus=this.round?which:0;
  this.age[this.focus]=this.round++;
  this.lastChoice=x.time;
 }
 launch(f,x){
  const p=this.slots[this.free[--this.top]];
  f.slotF=p.slot;
  p.id=f.id;p.serial=f.serial;p.zone=this.focus;p.shares.fill(0);
  p.palm[0]=NaN;
  const west=zones[p.zone].pool[0]<1472;
  // A minority of paths pass behind the seated body to reach the other
  // hand. Never consume a random value from the underlying exchange.
  p.left=f.size<.215?!west:west;
  p.shown=f.start>=this.wait&&this.activeCount<caps[this.tier];
  if(p.shown){
   this.activeCount++;
   this.wait=f.start+spacing[this.tier]*(.78+.61*f.size);
  }
  return p;
 }
 depart(f,qty,x){
  const p=f.slotF===undefined?this.launch(f,x):this.packet(f);
  const source=zones[p.zone],incoming=f.incoming;
  const reach=ease((x.progress-.19)/.57);
  let sum=0;
  for(let i=0;i<N;i++){
   const z=zones[i];
   const room=incoming?this.stored[i]:z.capacity-this.stored[i]-this.pending[i];
   const sibling=(z.anchor[0]<1472)===(source.anchor[0]<1472);
   const far=1-z.distance*(.79-.89*reach);
   const bias=i===p.zone?2.45:sibling?1.13:.83;
   const w=Math.max(0,room)*far*bias;
   this.score[i]=w;sum+=w;
  }
  // Saturation-safe proportional split. First reserve what every region
  // can take, then distribute the tiny remainder by actual free space.
  let left=qty;
  for(let i=0;i<N;i++){
   const room=incoming?this.stored[i]:zones[i].capacity-this.stored[i]-this.pending[i];
   const v=Math.max(0,Math.min(room,qty*this.score[i]/Math.max(1e-30,sum),left));
   this.move(i,v,incoming,p);left-=v;
  }
  if(left>0)for(let i=0;i<N&&left>0;i++){
   const room=incoming?this.stored[i]:zones[i].capacity-this.stored[i]-this.pending[i];
   const v=Math.min(left,Math.max(0,room));
   this.move(i,v,incoming,p);left-=v;
  }
 }
 move(i,v,incoming,p){
  p.shares[i]+=v;
  if(incoming)this.stored[i]-=v;
  else this.pending[i]+=v;
 }
 arrive(f){
  const p=this.packet(f);
  if(!f.incoming)for(let i=0;i<N;i++){
   const q=p.shares[i];
   this.pending[i]=Math.max(0,this.pending[i]-q);this.stored[i]+=q;
   this.flash[i]=clamp(this.flash[i]+q*583);
  }
  if(p.shown)this.activeCount--;
  p.shown=false;p.id=0;this.free[this.top++]=p.slot;
 }
 // History at the ledger's 120 Hz. Store the side as well as the amplitude
 // so a wave already heading out does not veer when a new source is chosen.
 layer(v,inDelay,outDelay,remote){
  const a=4*((this.cursor+history-inDelay)%history);
  const b=4*((this.cursor+history-outDelay)%history);
  const d=this.tape[a],g=this.tape[b+1]*(remote?.19+.81*this.tape[b+3]:1);
  const left=d*this.tape[a+2]+g*this.tape[b+2];
  const fall=remote?.013:.022;
  for(let i=0;i<4;i++){
   const target=i===0?d:i===1?g:i===2?left:d+g-left;
   v[i]+=(target-v[i])*(target>v[i]?(remote?.033:.061):fall);
  }
 }
 tick(x){
  this.cursor=(this.cursor+1)%history;
  const k=4*this.cursor;
  const a=x.active&&x.amount>0?
   ease(x.elapsed/.29)*(.34+.66*Math.sin(Math.PI*x.progress))*ease((1-x.progress)/.17):0;
  this.tape[k]=x.phase==='in'?a:0;
  this.tape[k+1]=x.phase==='out'?a:0;
  this.tape[k+2]=zones[this.focus].pool[0]<1472?.84:.16;
  this.tape[k+3]=ease((x.progress-.22)/.48);
  this.layer(this.near,102,0,false);
  this.layer(this.middle,44,67,false);
  this.layer(this.far,0,162,true);
  for(let j=0;j<N;j++){
   this.flash[j]*=.986;
   const v=j===6?this.far:j===2||j===3?this.near:this.middle;
   const weight=zones[j].anchor[0]<1472?v[2]:v[3];
   // A local remnant responds slowly to the amount actually deposited.
   // A short intake does not make a plant return to bare ground.
   const wet=Math.min(x.vitality??1,1-Math.exp(-10*this.stored[j]/zones[j].capacity));
   this.memory[j]+=(wet-this.memory[j])*(wet>this.memory[j]?.00678:.000313);
   const focus=j===this.focus?1:0;
   const phase=.096*v[0]+.14*v[1]+.28*weight;
   const opening=clamp(this.memory[j]*4.6+this.flash[j]*1.48);
   const target=clamp((.8+.28*focus)*this.flash[j]+opening*(phase+focus*.52*a));
   this.lit[j]+=(target-this.lit[j])*(target>this.lit[j]?.039:.013);
  }
 }
}

export class Exchange extends Ledger{
 reset(){
  super.reset();
  if(this.field)this.field.reset();else this.field=new Field();
 }
 begin(phase){
  if(phase===this.phase)return;
  super.begin(phase);
  this.field.select(this);
 }
 depart(f,qty){this.field.depart(f,qty,this)}
 arrive(f){this.field.arrive(f)}
 tick(auto){super.tick(auto);this.field.tick(this)}
}
