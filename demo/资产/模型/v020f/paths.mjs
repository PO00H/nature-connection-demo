import {zones} from './regions.mjs';
const {sin,cos,PI}=Math;
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const mix=(a,b,u)=>a+(b-a)*u;

export function capture(f,p,body){
 if(f.incoming||Number.isFinite(p.palm[0]))return;
 const hand=body.palms[p.left?0:1];
 p.palm[0]=hand[0];p.palm[1]=hand[1];p.palm[2]=hand[2]||0;
}

// Cubic curve through the live wrist, elbow and shoulder. The shortened
// last span follows the upper chest without lifting the stream to the head.
function joint(q,arm,j,k,body){
 const value=j<1?q[k]:j===1?arm[3][k]:j===2?arm[1][k]:
  j===3?arm[2][k]:k===0?body.cx:k===1?body.cy:arm[2][2];
 return (value||0)-(k===1&&j<1?5:0);
}
function track(q,arm,j,k,body,s){
 const a=joint(q,arm,j-1,k,body),b=joint(q,arm,j,k,body);
 const c=joint(q,arm,j+1,k,body),d=joint(q,arm,j+2,k,body);
 return b+.5*s*(c-a+s*(2*a-5*b+4*c-d+s*(3*(b-c)+d-a)));
}

// Output x, y, fraction in front of the actor, and arm depth. Reuse the
// caller's buffers for the tip and all history points.
export function trace(pt,f,p,age,body){
 const side=p.left?0:1;
 const q=f.incoming?body.palms[side]:p.palm;
 const hx=q[0],hy=q[1]-5,k=f.seed,o=f.offset;
 pt[3]=q[2]||0;
 if(f.incoming&&age>=f.travel){
  pt[2]=1;
  const wait=(age-f.travel)/f.dwell;
  if(wait<1){
   const angle=k+2.3*wait,spin=1-smooth(wait);
   pt[0]=hx+9*spin*cos(angle);pt[1]=hy-7*spin*sin(angle);return;
  }
  const u=smooth((age-f.travel-f.dwell)/f.arm);
  const arm=body.arms?.[side];
  if(!arm){pt[0]=mix(hx,body.cx,u);pt[1]=mix(hy,body.cy,u);return}
  const j=Math.min(3,Math.floor(u*4)),s=u*4-j,wiggle=4*o*sin(PI*u);
  pt[0]=track(q,arm,j,0,body,s)+wiggle;
  pt[1]=track(q,arm,j,1,body,s)+wiggle*.38;
  pt[3]=track(q,arm,j,2,body,s);
  return;
 }
 const region=zones[p.zone];
 const remote=p.zone>=4;
 const source=remote?region.pool:region.anchor;
 const t=f.start+age;
 let u=clamp(age/f.travel);
 u=f.incoming?u:1-u;
 u=mix(u,smooth(u),.62);
 const sx=source[0]+o*(remote?57:40)+11*cos(1.3*k);
 const sy=source[1]+7*sin(k)-o*6;
 const wing=sx<1472?-1:1;
 const arc=4*u*(1-u),bias=sin(PI*u*.92+k);
 const eddy=sin(2.43*t+6.2*u+k);
 const water=mix(region.pool[1],1220+o*19,u);
 // Skim the lake first, behind the silhouette. When hands rise only the
 // final reach lifts off the surface. Outgoing paths start at a frozen palm.
 const moor=smooth(u/.285),reach=smooth((u-.68)/.32);
 const end=f.incoming?smooth((u-.84)/.16):0;
 const bend=(f.incoming?-1:1)*wing;
 pt[0]=mix(sx,hx,u)+arc*(bend*(28+o*15)+13*eddy+15*bias)+end*9*cos(k);
 pt[1]=mix(mix(sy,water,moor),hy,reach)+arc*(9*eddy+o*17+11*bias+(f.incoming?-7:9))-end*7*sin(k);
 pt[2]=smooth((u-.825)/.13);
}
