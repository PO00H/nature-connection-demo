import * as T from 'three';
import {rootPatch as first} from './root-moss.js?rev=2';

// Centre, radii and relative delay in V014 camera pixels. Open channels between ridges.
const shelves=[
 [1386,760,23,7,.21],[1438,784,38,11,.14],[1476,792,19,7,.26],
 [1512,765,22,9,.11],[1545,775,38,15,.0],[1572,783,19,10,.12],
 [1520,813,28,7,.27],[1594,810,42,13,.06],[1637,829,18,8,.23],
 [1610,788,18,8,.27],[1686,874,30,12,.16],[1707,909,15,7,.30]
];
const field=shelves.map(([x,y,w,h,d])=>
 'delta=q-vec2('+x+'.,'+y+'.);delta.y-=delta.x*tilt;a=min(a,length(delta/vec2('+w+'.,'+h+'.))*.56+'+d.toFixed(3)+');').join('\n');
const noise=`
 float hash(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
 }
 float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
`;
export const mossBed=(field,limit,fade)=>`
 varying vec3 world,slope;
 uniform float life;
 uniform vec4 box;
 uniform sampler2D cached,soil;
 ${noise}
 void main(){
  vec2 p=vec2(1472.,974.14)+2011.73*vec2(world.x,1.07-world.y)/(4.8-world.z);
  if(life<.075||${limit})discard;
  vec2 st=world.xy+world.z*vec2(.31,.53);
  float tuft=noise(st*5.),fine=noise(st*18.),grain=noise(st*39.);
  float tilt=.18+.0052*max(p.x-1588.,0.);
  vec2 q=p+vec2(9.*(tuft-.5),7.*(noise(st*2.)-.5)+2.*(fine-.5));
  float a=4.;vec2 delta;
  ${field}
  vec3 n=normalize(slope);
  float age=smoothstep(.10,.99,life);
  float contour=a+.34*(tuft-.5)+.27*(fine-.5)+.15*(grain-.5)-.12*n.y;
  float fade=${fade};
  float wet=fade*smoothstep(.08,.42,life)*(1.-smoothstep(.52,.97,contour-.27*age));
  if(wet<.002)discard;
  vec3 bark=texture2D(cached,(gl_FragCoord.xy-box.xy)/box.zw).rgb;
  float grit=texture2D(soil,st*.47).r;
  float edge=.71*age-.10-contour;
  float grip=fade*smoothstep(-.12,.07,edge)*smoothstep(.21,.48,life);
  float light=clamp(1.26*bark.g+.23*n.y+.19*tuft+.21*grain+.12*grit,0.,1.);
  vec3 humid=bark*mix(vec3(1.),vec3(.85,.79,.72),wet);
  humid+=vec3(.016,.009,.004)*wet*(.3+fine);
  humid*=1.-.21*smoothstep(-.20,.0,edge)*wet;
  vec3 velvet=mix(vec3(.058,.082,.038),vec3(.30,.372,.141),light*light);
  gl_FragColor=vec4(mix(humid,velvet+.23*bark,.84*grip),1.);
 }
`;
// Cast against the cropped Elder mesh only once. Buffer one instanced draw for both passes.
function pads(patch,uniforms){
 const ray=new T.Raycaster(),eye=new T.Vector3(0,1.07,4.8),dir=new T.Vector3();
 const items=[];
 let seed=27813;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 patch.updateMatrixWorld(true);
 const normalMatrix=new T.Matrix3().getNormalMatrix(patch.matrixWorld);
 for(const [cx,cy,w,h,delay] of shelves){
  for(let i=0;i<w*h*.168;i++){
   const az=rand()*6.283,r=rand()**.62*1.18;
   const x=cx+w*r*Math.cos(az),y=cy+h*r*Math.sin(az)+(x-cx)*(.18+.0052*Math.max(cx-1588,0));
   if(y<754||y>934)continue;
   ray.set(eye,dir.set(x-1472,974.14-y,-2011.73).normalize());
   const hit=ray.intersectObject(patch,false)[0];if(!hit)continue;
   const n=hit.normal.clone().applyNormalMatrix(normalMatrix);
   if(n.y<-.32||n.dot(dir)>-.045)continue;
   const meters=(4.8-hit.point.z)/2011.73;
   const radius=(1.72+rand()**1.9*9.05)*(1.18-.53*r)*meters;
   const start=.24+.28*r+delay*.66+rand()*.08;
   items.push({p:hit.point,n,radius,start,k:rand(),d:hit.distance});
  }
 }
 items.sort((a,b)=>b.d-a.d);
 return cushions(items,uniforms);
}
export function cushions(items,uniforms){
 const dome=new T.SphereGeometry(1,10,5,0,Math.PI*2,0,Math.PI*.63);
 const g=new T.InstancedBufferGeometry();g.index=dome.index;
 g.setAttribute('position',dome.attributes.position);
 for(const [name,get] of [['foot',o=>o.p.toArray()],['axis',o=>o.n.toArray()],['data',o=>[o.radius,o.start,o.k]]])
  g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(items.flatMap(get)),3));
 g.instanceCount=items.length;
 const mat=new T.ShaderMaterial({uniforms,depthWrite:false,
 vertexShader:`
  attribute vec3 foot,axis,data;
  uniform float life;
  varying vec3 at,normalV;
  varying float crown,seed;
  void main(){
   float f=smoothstep(data.y,data.y+.245,life);
   vec3 u=normalize(cross(axis,abs(axis.y)>.93?vec3(0,0,1):vec3(0,1,0)));
   vec3 v=cross(u,axis);
   seed=data.z;
   vec3 q=position;
   float bump=1.+.21*sin(7.*q.x+seed*21.)*cos(8.*q.z+seed*34.);
   vec3 p=foot+data.x*f*bump*(u*q.x+v*q.z*(.56+.33*seed)+axis*q.y*(.25+.28*seed));
   crown=q.y;
   normalV=normalize(axis*(q.y+.3)+u*q.x*.62+v*q.z*.71);
   at=p;
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`,
 fragmentShader:`
  varying vec3 at,normalV;
  varying float crown,seed;
  uniform sampler2D cached;uniform vec4 box;
  ${noise}
  void main(){
   vec2 st=at.xy+at.z*vec2(.28,.49);
   float leaf=noise(st*54.),fleck=noise(st*22.);
   if(crown+.7*leaf<.47)discard;
   vec3 bark=texture2D(cached,(gl_FragCoord.xy-box.xy)/box.zw).rgb;
   float rim=max(0.,dot(normalize(normalV),normalize(vec3(.42,.79,.25))));
   float damp=noise(st*1.7);
   float light=clamp(.175+rim*.36+.76*bark.g+.10*seed+.22*(fleck-.5)+.36*(leaf-.5)+.23*(damp-.45),0.,1.);
   vec3 color=mix(vec3(.069,.113,.058),mix(vec3(.285,.423,.165),vec3(.457,.495,.174),damp),light*light);
   gl_FragColor=vec4(color*(.73+.27*smoothstep(.0,.86,crown))+.17*bark,1.);
  }`
 });
 const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;mesh.renderOrder=3;
 return mesh;
}
export function rootPatch(tree,uniforms,terrain,extensionOnly=false){
 const original=first(tree,uniforms);
 const under=original.clone();
 under.material=original.material.clone();under.material.uniforms=uniforms;
 under.material.fragmentShader=mossBed(field,'p.y<744.||p.y>955.','smoothstep(744.,757.,p.y)*(1.-smoothstep(927.,951.,p.y))');
 const newGrowth=new T.Group();newGrowth.add(under,pads(under,uniforms));
 if(extensionOnly)return newGrowth;
 const group=new T.Group();group.add(original,newGrowth);original.visible=false;
 const button=document.getElementById('compareMoss');
 button.onclick=()=>{
  original.visible=!original.visible;newGrowth.visible=!original.visible;
  button.textContent=original.visible?'切回 02':'对比 01';
  button.setAttribute('aria-pressed',String(original.visible));
  document.getElementById('sample').textContent=original.visible?'V020b · 苔藓 01':'V020b · 苔藓 02';
  group.userData.dirty=true;
 };
 return group;
}
