// Continuous field between the crown and the camera. The seed describes a
// family of paths, not independent spawns on each breath. At the end of a
// path the leaf has already faded out before its next variation is selected.
export const streamSize=12; // xyz, opacity | three angles, length | hue, width, flutter, phase
const tau=Math.PI*2;
const {sin,cos,abs,floor}=Math;
function ease(a,b,x){
 const v=Math.min(1,Math.max(0,(x-a)/(b-a)));
 return v*v*(3-2*v);
}
function random(seed){
 return ()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
}
// The camera faces -Z. Depth varies along each path and the leaves have
// physical, constant dimensions, not a constant screen-space footprint.
function project(v,i,u,h,d,opacity){
 const side=abs(u-.5);
 const space=1.-ease(.46,.563,h)*(1.-ease(.102,.177,side));
 const edge=1.-ease(.443,.54,side);
 v[i]=(u-.5)*d/.683333;
 v[i+1]=1.07+(.591107-h)*d/1.220712;
 v[i+2]=4.8-d;
 v[i+3]=opacity*space*edge*ease(-.061,.045,h)*(1.-ease(.622,.74,h));
}
function generate(n,dust,rnd){
 // Wind corridors through the left fork, the high gap and over the bank.
 const bands=dust ? [[.26,.44],[.64,.34],[.68,.46],[.362,.55],[.532,.231],[.83,.348]]
   : [[.186,.274],[.38,.157],[.58,.155],[.754,.322],[.33,.483],[.652,.497],[.107,.232]];
 return Array.from({length:n},(_,i)=>{
  const [u,h]=bands[i%bands.length];
  const close=!dust&&i%8===0;
  const depth=close?3.55+rnd()*2.12:dust?5.7+39*rnd():7.8+34*rnd()**1.46;
  const scale=(.103+.107*rnd())*(depth/6)**.34;
  return {
   u:u+(rnd()-.5)*(dust?.22:.246),h:h+(rnd()-.5)*(dust?.34:.19),
   depth,length:dust?1.4+4.6*rnd()**1.9:scale,
   span:(rnd()<.22?-1:1)*(dust?.095+rnd()*.22:.205+rnd()*.441),
   descent:dust?-.066+.137*rnd():.21+.363*rnd(),
   seed:rnd()*tau,roll:rnd()*tau,bend:.65+.64*rnd(),hue:rnd(),
   period:dust?9+11*rnd():close?5.8+2*rnd():6.67+6.9*rnd(),
   phase:rnd(),birth:(close?.368:.16)+.257*rnd(),
   twist:(rnd()>.5?1:-1)*(.53+.8*rnd()),density:.45+.55*rnd(),
  };
 });
}
function sample(items,buffer,dust,air){
 // drift integrates the same gently filtered airflow used by the mist.
 // A soft exhale lifts the moving stream without reversing its travel.
 const {time,reserve,draw,give,drift}=air;
 const t=time+.46*drift;
 const lift=.028*give-.014*draw;
 const inward=.057*draw-.026*give;
 for(let j=0;j<items.length;j++){
  const s=items[j],i=j*streamSize;
  const cycle=t/s.period+s.phase,q=cycle-floor(cycle);
  const seed=s.seed+floor(cycle)*2.399963;
  const age=ease(.018,.187,q)*(1.-ease(.78,.983,q));
  const turn=t*(dust?.64:1.12)*s.bend+seed;
  const beat=turn*1.93+s.roll;
  const gust=sin(t*.94+3.9*s.h+s.u*2.17)+.38*sin(t*1.53+2.8*s.u);
  const wake=sin(seed*3.25)*.093;
  const a=s.u+wake+s.span*(q-.5)+.019*gust+(.025+.013*draw)*sin(turn);
  const curl=(dust?.008:.031)*cos(turn*1.21)+.009*sin(beat);
  const across=(dust?.86:1.)*(.39+.65*s.density);
  const u=a-inward*across*Math.tanh((a-.5)*7.72);
  const h=s.h+.072*sin(seed)+s.descent*(q-.49)+curl-lift*across-.018*gust;
  const depth=s.depth*(1.+.095*cos(turn*.646)+.078*(.5-q)-.065*draw+.026*give);
  const formed=dust?.155+.845*ease(.018,.773,reserve):ease(s.birth,s.birth+.27,reserve);
  const alpha=age*formed*(dust?(.24+.46*s.density)*(.74+.26*give):.81+.19*s.density);
  project(buffer,i,u,h,depth,alpha);
  // Falling leaves stall, cup, then roll away. Minor rotations wobble
  // around the midrib at a different frequency from the main tumble.
  buffer[i+4]=seed+.52*s.twist*t+.37*sin(turn);
  buffer[i+5]=.49*sin(beat*.64)+.28*cos(turn)+.17*give;
  buffer[i+6]=s.roll+s.twist*t+.77*sin(turn*1.42)+.13*gust+.23*draw;
  buffer[i+7]=s.length;
  buffer[i+8]=s.hue;
  buffer[i+9]=s.bend;
  buffer[i+10]=sin(beat)*(.27+.13*draw)+.11*gust;
  buffer[i+11]=s.seed;
 }
}
export function createField(){
 const rnd=random(511462);
 const leaves=generate(56,false,rnd),dust=generate(196,true,rnd);
 const blades=new Float32Array(leaves.length*streamSize);
 const motes=new Float32Array(dust.length*streamSize);
 return {blades,motes,sample(air){
  sample(leaves,blades,false,air);
  sample(dust,motes,true,air);
 }};
}
