import * as T from 'three';
import {grove} from './grove.mjs?rev=2';

const bend=`
 uniform float clock,wind,life;
 varying vec3 color;
 vec3 breeze(vec3 at,float h){
  float w=sin(clock*1.22+at.x*1.3+at.z*.7);
  return at+vec3(.022*w-.048*wind,.004*w,.008*w)*h*h;
 }`;
const woodShader=bend+`
 attribute vec3 foot,tip,flex;
 attribute vec4 sizes;
 void main(){
  float f=smoothstep(sizes.z,sizes.w,life);
  vec3 axis=normalize(tip-foot);
  vec3 u=normalize(cross(axis,abs(axis.y)>.94?vec3(0,0,1):vec3(0,1,0)));
  vec3 v=cross(u,axis);
  float t=position.y*f;
  vec3 radial=u*position.x+v*position.z;
  vec3 p=breeze(mix(foot,tip,t),mix(flex.x,flex.y,t))+radial*mix(sizes.x,sizes.y,t)*f;
  color=mix(vec3(.069,.056,.048),vec3(.29,.19,.105),.16*flex.z+.65*max(radial.y+.44*radial.x,0.));
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`;
const leafShader=bend+`
 attribute vec3 foot,axis;
 attribute vec4 shape,tint;
 void main(){
  float f=smoothstep(shape.y,shape.z,life);
  float seed=tint.x,light=tint.y,red=tint.w;
  float phase=clock*2.3+seed*38.+foot.x*1.4;
  float flutter=sin(phase)*(.025+.14*wind);
  float t=position.y,span=position.x;
  vec3 side=normalize(cross(axis,vec3(0,1,0)));
  vec3 n=normalize(cross(side,axis));
  float roll=tint.z+flutter;
  vec3 edge=side*cos(roll)+n*sin(roll);
  float l=length(axis);
  vec3 delta=axis*t;
  delta.y+=l*t*(.63*(1.-f)+.36*(1.-t)-t*(.18+.32*seed)+flutter);
  delta+=edge*shape.x*span*smoothstep(.12,.89,f);
  delta+=n*abs(span)*shape.x*(.28+.29*(1.-f));
  vec3 p=breeze(foot,shape.w)+delta*f;
  float folded=.79+.17*span+.10*(1.-abs(span));
  float ray=.56+.34*n.y+.23*edge.y+.24*axis.x/l;
  float lit=clamp(light*ray*(.53+.61*seed)*(.78+.39*t),0.,1.);
  vec3 green=mix(vec3(.058,.097,.053),vec3(.34,.445,.16),lit*lit);
  vec3 copper=mix(vec3(.143,.062,.049),vec3(.695,.235,.13),lit*lit);
  copper+=vec3(.064,.078,.033)*(1.-seed)*lit;
  float shade=.9+.1*sin(foot.x*7.7+foot.z*4.1+foot.y*3.8);
  vec3 hue=mix(green*shade,copper,red)+vec3(.083,.078,.036)*t*lit;
  float depth=smoothstep(14.,31.,-foot.z);
  color=mix(hue*folded,vec3(.108,.149,.17),.088+.44*depth);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`;

function batch(data,model,attrs,vertexShader,uniforms){
 const g=new T.InstancedBufferGeometry();
 g.index=model.index;g.setAttribute('position',model.attributes.position);
 let start=0;
 for(const [name,n] of Object.entries(attrs)){
  const arr=new Float32Array(data.length*n);
  for(let i=0;i<data.length;i++)for(let j=0;j<n;j++)arr[i*n+j]=data[i][start+j];
  g.setAttribute(name,new T.InstancedBufferAttribute(arr,n));
  start+=n;
 }
 g.instanceCount=data.length;
 const mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms,vertexShader,depthWrite:false,
  side:T.DoubleSide,fragmentShader:'varying vec3 color;void main(){gl_FragColor=vec4(color,1.);}'}));
 mesh.frustumCulled=false;
 return mesh;
}
function blade(red){
 const g=new T.BufferGeometry(),p=[],indices=[];
 const rim=red?[[.54,.24],[.37,.35],[1,.56],[.4,.53],[.63,.81],[.21,.67]]:
  [[.54,.18],[1,.44],[.75,.7],[.35,.87]];
 p.push(0,0,0,0,.49,0,0,1,0);
 for(const side of [-1,1]){
  let a=0;
  for(const [x,y] of rim){
   const b=p.length/3;
   p.push(x*side,y,0);
   indices.push(a,b,1);a=b;
  }
  indices.push(a,2,1);
 }
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(indices);
 return g;
}

export function understory(scene,uniforms,root,both=false,compare=true){
 const left=grove(),right=both?grove('right'):{wood:[],leaves:[]};
 // Non-overlapping projected banks. Keep the original left instances at the
 // front of each buffer so the comparison only changes three draw counts.
 const group=new T.Group(),batches=[];
 function add(a,b,model,attrs,shader,order){
  const mesh=batch(a.concat(b),model,attrs,shader,uniforms);
  mesh.renderOrder=order;
  group.add(mesh);
  batches.push({geometry:mesh.geometry,before:both?a.length:0,after:a.length+b.length});
 }
 add(left.wood,right.wood,new T.CylinderGeometry(1,1,1,5,1,true).translate(0,.5,0),
  {foot:3,tip:3,sizes:4,flex:3},woodShader,.71);
 for(const red of [0,1]){
  const match=a=>a[13]===red;
  add(left.leaves.filter(match),right.leaves.filter(match),blade(red),
   {foot:3,axis:3,shape:4,tint:4},leafShader,.72+red*.01);
 }
 scene.add(group);
 if(!compare)return;
 const button=document.getElementById('compareMoss');
 const current=both?'07':'06',previous=both?'06':'05';
 let on=true;
 button.onclick=()=>{
  on=!on;
  for(const b of batches)b.geometry.instanceCount=on?b.after:b.before;
  button.textContent=on?'对比 '+previous:'切回 '+current;
  button.setAttribute('aria-pressed',String(!on));
  document.getElementById('sample').textContent='V020b · '+(on||both?'林缘 ':'岩苔 ')+(on?current:previous);
  root.userData.dirty=true;
 };
}
