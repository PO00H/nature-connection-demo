import {spirit as shore,visibilityAt} from '../v019/spirit-j.js?rev=3';
import {cut,hands} from './signal.mjs';
import {capture,trace} from './paths.mjs';

const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
const bell=x=>Math.exp(-x*x);

function clipOne(ctx,l,r){
 ctx.beginPath();ctx.rect(l,0,r-l,1648);ctx.clip();
}
// Cache only the tiny stationary moss silhouettes. Their glints, air,
// moving hands, incoming and outgoing trails still use the live frame.
function coat(points,paint){
 if(!points.length)return paint;
 let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity,first=1,full=0;
 for(const [x,y,size,start] of points){
  l=Math.min(l,x-size-2);r=Math.max(r,x+size+2);
  t=Math.min(t,y-size*1.6-2);b=Math.max(b,y+2);
  first=Math.min(first,start);full=Math.max(full,start+1/6);
 }
 l=Math.floor(l);t=Math.floor(t);
 const tile=document.createElement('canvas');
 tile.width=Math.ceil(r)-l;tile.height=Math.ceil(b)-t;
 tile.dataset.moss='ledge';
 const pen=tile.getContext('2d');
 pen.translate(-l,-t);
 let last=-1;
 return (ctx,growth)=>{
  if(growth<=first)return;
  // At most .03 px of tip travel per bin in the 2944 px camera.
  const at=growth>=full?full:Math.floor(growth*2048)/2048;
  if(last!==at){
   pen.clearRect(l,t,tile.width,tile.height);
   paint(pen,at);last=at;
  }
  ctx.globalAlpha=1;ctx.drawImage(tile,l,t);
 };
}

function ledge(ctx,glow,lime,x,g){
 // The little tree remains a permanent landmark. Keep its sheen quiet
 // until its own zone receives light, even when the other shore is active.
 const b=cut.value;
 if(b>1907){
  ctx.save();clipOne(ctx,0,b);
  glow(lime,2065,1096,158,.24*g+.13*x.landed,64);
  glow(lime,2068,1098,83,.33*g+.21*x.landed,23);
  ctx.restore();
 }
 if(b<2224){
  const a=x.field.lit[0];
  ctx.save();clipOne(ctx,b,2944);
  glow(lime,2065,1096,158,.135*g+.17*a,64);
  glow(lime,2068,1098,83,.24*g+.23*a,23);
  ctx.restore();
 }
}

export function spirit(scene,camera,contact=null){
 const tip=new Float64Array(4),tail=new Float64Array(4),pos=new Float64Array(3);
 const body={palms:null,arms:null,cx:0,cy:0};
 const glowIn=new Float32Array(2),glowOut=glowIn.slice(),free=glowIn.slice();
 function clip(ctx,fg,l,r){clipOne(ctx,l,r);clipOne(fg,l,r)}
 function paint(ctx,fg,glow,x,enabled,palms,joints,cx,cy,pulse,ice,gold,white){
  const a=x.field;
  body.palms=palms;body.arms=joints;body.cx=cx;body.cy=cy;
  a.visibleCount=0;
  for(let j=0;j<2;j++){
   hands.value[2*j]=palms[j][0]/2944;hands.value[2*j+1]=palms[j][1]/1648;
   free[j]=visibilityAt(palms[j],joints?.[1-j]);
  }
  for(const f of x.flights)capture(f,a.packet(f),body);
  contact?.(fg,glow,palms,free,x,ice,gold,white,enabled);
  if(!enabled||cut.value>=2560)return;
  ctx.save();fg.save();clip(ctx,fg,cut.value,2944);
  glowIn.fill(0);glowOut.fill(0);
  const density=Math.min(1,Math.sqrt(11/Math.max(1,a.activeCount)));
  const gain=density*(1-.28*smooth(Math.min(x.toBody,x.toRock)/.009));
  const steps=a.tier===2?2:a.tier===1?3:5;
  for(const f of x.flights){
   const p=a.packet(f);
   if(!p.shown)continue;
   const age=x.time-f.start,side=p.left?0:1;
   const inward=f.incoming,arm=inward&&age>=f.travel+f.dwell;
   trace(tip,f,p,age,body);
   const u=tip[0],v=tip[1],face=tip[2];
   pos[0]=u;pos[1]=v;pos[2]=tip[3];
   const seen=arm?visibilityAt(pos,joints?.[1-side]):1+(free[side]-1)*face;
   const weight=clamp(Math.sqrt(f.qty/.00063));
   const subtle=.72+.12*Math.sin(age*6.7+f.seed)+.12*f.size;
   const amp=(contact?.gain?.(u,arm)??1)*gain*weight*seen*subtle*smooth((age+.012)/.12)*smooth((f.life-age)/.14);
   if(inward)glowIn[side]+=weight*bell((age-f.travel-.48*f.dwell)/.22);
   else glowOut[side]+=weight*bell(age/.23);
   if(amp<.009||u<cut.value-64)continue;
   if(u>=cut.value&&amp>.042)a.visibleCount++;
   const hue=inward?ice:gold,size=1.46+1.8*f.size*f.size;
   const length=(arm?.108: .047+.054*f.size)*(a.tier===2?.54:a.tier===1?.75:1);
   let px=u,py=v,front=face;
   for(let j=1;j<=steps;j++){
    const t=j/steps,h=age-length*t;
    if(h<0)break;
    trace(tail,f,p,h,body);
    for(let layer=0;layer<2;layer++){
     const g=layer?fg:ctx,w=layer?front:1-front;
     if(w<.01)continue;
     g.globalAlpha=clamp((arm?.53:.31)*amp*w*(1-t*.93)**2);
     g.lineWidth=(arm?2.05+.5*size:.69+.58*size)*(1-.8*t);
     g.strokeStyle=inward?'#b7eee0':'#ffdfaa';
     g.beginPath();g.moveTo(px,py);g.lineTo(tail[0],tail[1]);g.stroke();
    }
    px=tail[0];py=tail[1];front=tail[2];
   }
   for(let layer=0;layer<2;layer++){
    const g=layer?fg:ctx,w=layer?face:1-face;
    if(w<.01)continue;
    glow(hue,u,v,size*7.9,amp*w*.30,size*5.3,g);
    glow(hue,u,v,size*1.81,amp*w*.56,size*1.66,g);
    glow(white,u,v,size*.79,amp*w*.15,size*.79,g);
   }
   if(!arm&&v>1148&&v<1308&&Math.abs(u-1472)>197){
    glow(hue,u,Math.max(1180,v+13)+6*Math.sin(x.time*3+f.seed),size*10,amp*.102,4.6);
   }
  }
  for(let j=0;j<2;j++){
   const q=palms[j],r=free[j]*(1-Math.exp(-glowIn[j]*.52));
   glow(ice,q[0],q[1]-5,66,.32*r,44,fg);
   glow(white,q[0],q[1]-5,19,.28*r,12,fg);
   glow(gold,q[0],q[1]-5,57,.26*free[j]*(1-Math.exp(-.77*glowOut[j])),32,fg);
  }
  glow(gold,cx,cy,86,.20*x.received*(.64+.36*pulse),64,fg);
  glow(ice,cx,cy,42,.149*x.received,38,fg);
  fg.restore();ctx.restore();
 }
 return shore(scene,camera,{cut,clip,ledge,paint,coat});
}
