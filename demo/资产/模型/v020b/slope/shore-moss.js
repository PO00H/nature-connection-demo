import * as T from 'three';
import {cushions} from './root-moss-02.js?rev=3';

const response=await fetch(new URL('./shore05.json',import.meta.url));
if(!response.ok)throw Error('岩岸布点读取失败');
const {sites,pads,grit}=await response.json();

// Signed falloff at half resolution. The projected field is shared with the mirror.
// World-space variation breaks the edges without changing the existing lawn.
function field(){
 const w=1472,h=320,values=new Uint8Array(w*h);
 for(const [cx,cy,rx,ry,slope,density,delay] of sites){
  const span=2*(ry+rx*Math.abs(slope));
  for(let y=Math.max(0,Math.floor((cy-624-span)*.5));y<h&&2*y<cy-624+span;y++){
   for(let x=Math.max(0,Math.floor(cx*.5-rx));x<w&&x<cx*.5+rx;x++){
    const dx=2*x+1-cx,dy=2*y+625-cy-slope*dx;
    const falloff=1+.12*density-.68*delay-.57*Math.hypot(dx/rx,dy/ry);
    const i=y*w+x;
    values[i]=Math.max(values[i],Math.min(255,255*falloff));
   }
  }
 }
 const texture=new T.DataTexture(values,w,h,T.RedFormat);
 texture.magFilter=texture.minFilter=T.LinearFilter;texture.needsUpdate=true;
 return texture;
}

export const shader=`
 uniform sampler2D shelf;
 uniform bool shores;
 float grainAt(vec2 p){
  vec2 i=floor(p),s=fract(p);s=s*s*(3.-2.*s);
  vec4 v=dot(i,vec2(51.17,17.71))+vec4(0.,51.17,17.71,68.88);
  vec4 a=fract(sin(v)*1207.341);
  return mix(mix(a.x,a.y,s.x),mix(a.z,a.w,s.x),s.y);
 }
 vec3 weather(vec3 base,vec3 original,vec2 at,vec3 pos,float up,float life){
  if(!shores || (at.x>978. && at.x<2100.) || at.y>1215.)return base;
  vec2 plane=pos.xy+pos.z*vec2(.39,-.64);
  vec3 d=texture2D(soil,plane*.39).rgb;
  float fleck=texture2D(soil,plane*3.7).g;
  float dust=texture2D(soil,plane*12.).r;
  float pores=grainAt(plane*72.);
  float rain=grainAt(plane*8.);
  vec2 offset=(vec2(d.r,texture2D(soil,plane.yx*.74).r)-.42)*33.+vec2(10.,14.)*(rain-.5);
  float bed=texture2D(shelf,(at+offset-vec2(0.,624.))/vec2(2944.,640.)).r;
  float bank=smoothstep(2120.,2230.,at.x)*smoothstep(860.,940.,at.y);
  float line=at.y-1123.+.409*(at.x-2200.);
  float silt=bank*(1.-smoothstep(24.,77.,abs(line+offset.y)));
  float damp=smoothstep(.07,.37,life);
  float age=smoothstep(.18,.91,life);
  float colonyScore=bed+.35*(pores-.5)+.43*(rain-.5)+.54*(d.r-.42)+.66*(fleck-.41)+.52*(dust-.44)+.16*up;
  float cover=smoothstep(.13,.48,bed)*smoothstep(.68,.94,colonyScore+age*.25)*age;
  float humidity=smoothstep(.14,.64,bed)*damp;
  float farRock=smoothstep(16.,36.,-pos.z);
  float sun=clamp(.78*up+.76*original.g+.27*(d.g-.38),0.,1.);
  vec3 velvet=mix(vec3(.076,.108,.044),vec3(.315,.391,.133),sun)
     *(.17+.39*fleck+.42*dust+.43*pores+.18*rain)+.25*original;
  #ifdef ROCK
   vec3 dampStone=base*vec3(.69,.76,.79)+vec3(.013,.019,.005);
   base=mix(base,dampStone,humidity*.73);
   velvet=mix(velvet,vec3(.075,.113,.101)+.29*original,.39*farRock);
  #else
   float stain=damp*silt*clamp(.77+.67*(fleck-.35),0.,1.);
   vec3 earth=base*vec3(.39,.59,.77)+vec3(.043,.054,.039)*(.17+d.r+dust+.51*pores);
   base=mix(base,earth,stain);
   cover*=.77;
  #endif
  return mix(base,velvet,cover*(.89-.27*farRock));
 }`;

export function shore(scene,uniforms,root,compare=true){
 uniforms.shelf={value:field()};uniforms.shores={value:true};
 const items=pads.map(a=>({p:new T.Vector3().fromArray(a),n:new T.Vector3().fromArray(a,3),
  radius:a[6],start:a[7],k:a[8]}));
 const mat=cushions(items,uniforms);
 // Draw the low colonies before the taller grass, preserving its silhouette.
 mat.renderOrder=.6;
 const chips=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.ShaderMaterial({
  uniforms,depthWrite:false,
  vertexShader:`
   uniform float life;varying vec3 col;
   void main(){
    vec3 v=position*smoothstep(.09,.48,life);
    vec3 n=normalize(mat3(instanceMatrix)*normal);
    float seed=fract(instanceMatrix[3].x*74.321);
    col=mix(vec3(.079,.076,.062),vec3(.28,.285,.25),seed)*(.73+.46*max(n.y,0.));
    gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(v,1.);
   }`,
  fragmentShader:'varying vec3 col;void main(){gl_FragColor=vec4(col,1.);}'
 }),grit.length);
 const chip=new T.Object3D();
 grit.forEach(([x,y,z,nx,ny,nz,r,k],i)=>{
  chip.position.set(x,y,z);
  chip.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(nx,ny,nz));
  chip.rotateY(k*6.28);chip.scale.set(r,.39*r,(.47+.36*k)*r);
  chip.updateMatrix();chips.setMatrixAt(i,chip.matrix);
 });
 chips.renderOrder=.5;
 scene.add(chips,mat);
 if(!compare)return;
 const button=document.getElementById('compareMoss');
 button.onclick=()=>{
  const on=!uniforms.shores.value;
  uniforms.shores.value=chips.visible=mat.visible=on;
  button.textContent=on?'对比 04':'切回 05';
  button.setAttribute('aria-pressed',String(!on));
  document.getElementById('sample').textContent=on?'V020b · 岩苔 05':'V020b · 苔藓 04';
  root.userData.dirty=true;
 };
}
