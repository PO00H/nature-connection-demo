import * as T from 'three';
const {clamp,smoothstep:sm}=T.MathUtils;
const vec=(...v)=>new T.Vector3(...v);
// Derive continuous skin weights on the sealed shell. Smooth only along connected edges.
export function bind(g,w){
 const p=g.attributes.position,idx=g.index.array;
 if(w.length!==p.count)throw Error('外壳权重与当前模型不匹配');
 const cnt=new Float32Array(p.count),sum=new Float32Array(p.count);
 for(let k=0;k<36;k++){
  sum.fill(0);cnt.fill(0);
  for(let j=0;j<idx.length;j++){
   const a=idx[j],b=idx[j%3===2?j-2:j+1];sum[a]+=w[b];cnt[a]++;
  }
  for(let i=0;i<w.length;i++)w[i]=.25*w[i]+.75*sum[i]/Math.max(1,cnt[i]);
 }
 g.setAttribute('armWeight',new T.BufferAttribute(w,1));
 // Immutable GLB positions remain the rest coordinates for every frame.
}
function globals(){
 return {sway:vec(),head:vec(),tilt:0,headTilt:0,width:1,depth:0,
   profile:new Float32Array(24).fill(1)};
}
export function createRig(){
 const data=globals();
 const uniforms={};
 for(const [k,value] of Object.entries(data))uniforms[k]={value};
 const update=(n,t)=>{
  data.sway.lerp(n.sway,t);data.head.lerp(n.head,t);
  for(const k of ['tilt','headTilt','width','depth'])uniforms[k].value+=(n[k]-uniforms[k].value)*t;
  for(let i=0;i<24;i++)data.profile[i]+=(n.profile[i]-data.profile[i])*t;
 };
 return {uniforms,reset:(t=1)=>update(globals(),t),drive:(pose,dt)=>update(pose,1-Math.exp(-dt*11))};
}
// Mirrored image. Units are relative to observed shoulder width, never raw camera pixels.
export function solve(l,W,H,mask,cal){
 const ok=i=>l[i]&&Number.isFinite(l[i].x+l[i].y+l[i].z)&&(l[i].visibility??1)>.42;
 if(!ok(11)||!ok(12)||!ok(0))return null;
 const at=i=>vec((1-l[i].x)*W,(1-l[i].y)*H,l[i].z*W);
 const [L,R]=[11,12].map(at).sort((a,b)=>a.x-b.x),mid=L.clone().lerp(R,.5);
 const span=R.x-L.x;
 if(span<W*.074||span>W*.92||at(0).y<mid.y+.06*span)return null;
 const scale=.364/span, n=globals();
 if(!cal.origin){cal.origin=mid.clone();cal.span=span}
 n.sway.set(clamp((mid.x-cal.origin.x)*scale,-.12,.12),clamp((mid.y-cal.origin.y)*scale,-.056,.062),clamp((span/cal.span-1)*.16,-.057,.06));
 n.tilt=clamp(Math.atan2(R.y-L.y,span),-.18,.18);
 n.depth=clamp((R.z-L.z)*scale*.5,-.078,.078);
 n.width=clamp(span/cal.span,.92,1.08);
 const center=at(0);
 if(ok(2)&&ok(5))center.lerp(at(2).lerp(at(5),.5),.53);
 if(ok(7)&&ok(8))center.lerp(at(7).lerp(at(8),.5),.65);
 const face=center.sub(mid).multiplyScalar(scale);
 n.head.set(clamp(face.x*.64,-.067,.067),clamp((face.y-.176)*.66,-.061,.057),clamp((face.z+.125)*.35,-.052,.048));
 if(ok(2)&&ok(5)){
  const a=at(2),d=at(5);n.headTilt=clamp(Math.atan2((d.y-a.y)*Math.sign(d.x-a.x),Math.abs(d.x-a.x)),-.48,.48);
 }
 // Segmentation constrains head and chest cross sections; sleeves and hands stay seated.
 if(mask){
  const pixels=mask.getAsFloat32Array(),mw=mask.width,mh=mask.height;
  for(let k=0;k<24;k++){
   const y=.32+k*.68/23,head=sm(y,.685,.81);
   const u=clamp(Math.round((1-(mid.x+face.x*head/scale)/W)*mw),0,mw-1);
   const v=clamp(Math.round((1-(mid.y+(y-.624+n.head.y*head)/scale)/H)*mh),0,mh-1);
   if(v<2||v>=mh-2||pixels[v*mw+u]<.52)continue;
   let a=u,b=u;while(a>0&&pixels[v*mw+a]>.52)a--;while(b<mw-1&&pixels[v*mw+b]>.52)b++;
   const w=(b-a)*W/mw*scale,ref=y>.76?.215:.42;
   n.profile[k]=1+(clamp(w/ref,.77,1.27)-1)*(.64*sm(y,.34,.53));
  }
 }
 return n;
}
export const vertex=`
attribute float armWeight,travel;
varying float pathLength;
uniform vec3 head,sway;
uniform float tilt,headTilt,width,depth,profile[24];
uniform bool upper;
uniform float lung;
varying vec3 viewP,rest;varying float level,limb;
void main(){
 pathLength=travel;rest=position;vec3 p=position;level=p.y;limb=0.;
 if(upper){
  float f=smoothstep(.345,.64,p.y),t=smoothstep(.705,.813,p.y);
  float z=clamp((p.y-.32)/.68*23.,0.,22.999);int k=int(z);
  float radius=mix(profile[k],profile[k+1],fract(z));
  p.x*=mix(1.,radius*mix(width,1.,t),f);
  p.z*=mix(1.,radius,.38*f);
  p.z+=depth*position.x/.182*f*(1.-t);
  p.y+=tilt*position.x*f*(1.-t);
  vec2 h=p.xy-vec2(0.,.842);
  float a=t*headTilt;
  p.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*h-h;
  p+=sway*f*mix(.32,.75,t)+head*t*.75;
  // Keep both sleeves and hands in lotus rest pose. Only blend inside the upper chest.
  limb=smoothstep(.025,.35,armWeight);
  float lockArm=max(limb,(1.-smoothstep(.636,.72,level))*smoothstep(.105,.18,abs(position.x)));
  float expand=smoothstep(.345,.59,level)*(1.-smoothstep(.64,.78,level))*lung;
  p.x*=1.+.05*expand;p.z*=1.+.098*expand;
  p.y+=.012*lung*f;
  p=mix(p,position,lockArm);
  p.y+=.011*limb*smoothstep(.31,.399,abs(position.x));
 }
 vec4 q=modelViewMatrix*vec4(p,1.);viewP=q.xyz;gl_Position=projectionMatrix*q;
}`;
