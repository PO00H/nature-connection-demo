import * as T from 'three';
const url=name=>new URL(name,import.meta.url).href;
const loader=new T.TextureLoader();
const [assets,mask,leaf]=await Promise.all([
 fetch(url('plants.json')).then(r=>r.json()),loader.loadAsync(url('grass.png')),loader.loadAsync(url('fern.png'))
]);
for(const tex of [mask,leaf])tex.wrapS=tex.wrapT=T.RepeatWrapping;
const vertexShader=`
attribute vec3 timing;
uniform float life,wind,clock;
varying vec2 st;
varying vec3 viewP;
varying float intensity,open;
void main(){
 st=uv;
 float h=clamp(position.y,0.,1.);
 float f=smoothstep(timing.x,timing.x+timing.y,life);
 open=f;
 vec3 p=position;
 p.xz*=mix(.2,1.,f)*sqrt(f);
 p.y*=f;
 vec3 local=(instanceMatrix*vec4(p,1.)).xyz;
 float sway=sin(clock*1.42+timing.z)+.38*sin(clock*2.7+timing.z*.73);
 local.x+=h*h*f*(sway*.004-.022*wind);
 local.z+=h*h*f*.006*sin(clock+timing.z);
 intensity=(.46+.54*h)*(.88+.13*sin(timing.z))*(.86+.14*f);
 viewP=(modelViewMatrix*vec4(local,1.)).xyz;
 gl_Position=projectionMatrix*vec4(viewP,1.);
}`;
const fragmentShader=`
uniform sampler2D tex;
varying vec2 st;
varying vec3 viewP;
varying float intensity,open;
void main(){
 if(open<.025)discard;
 vec4 a=texture2D(tex,st,-.55);
 float alpha=1.;
 #ifdef GRASS
  alpha=.78*smoothstep(.14,.82,a.r)*smoothstep(.025,.22,open);
  if(alpha<.01)discard;
  vec3 c=mix(vec3(.16,.26,.16),vec3(.56,.66,.30),intensity);
 #else
  vec3 c=mix(vec3(.06,.15,.09),vec3(.52,.67,.31),clamp(a.g*1.22,0.,1.));
  c*=.86+.21*abs(normalize(cross(dFdx(viewP),dFdy(viewP))).z);
 #endif
 gl_FragColor=vec4(c*intensity,alpha);
}`;
// Populate the existing 610 x 430 bank patch; positions are V014 camera pixels.
export function plantBank(bank,rocks,root){
 const uniforms={life:{value:0},wind:{value:0},clock:{value:0}};
 let seed=20041;
 const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const groups=[
  [1928,1037,58,5],[1964,1016,39,3],[2022,999,33,2],
  [2144,1073,34,3],[2188,1057,86,5],[2232,1039,33,8],
  [2269,1010,72,4],[2319,990,35,3],[2362,1003,28,2]
 ];
 // Draw the real rock depth into the transparent patch before foliage.
 // The same surface carries a mottled, premultiplied moss wash.
 const cover=new T.Mesh(rocks.geometry,new T.ShaderMaterial({
  side:T.DoubleSide,uniforms,
  vertexShader:` varying vec3 n;
   void main(){vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
    n=normalMatrix*normal;gl_Position=p;}`,
  fragmentShader:`varying vec3 n;uniform float life;
   float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
   void main(){
    vec2 p=gl_FragCoord.xy;vec2 xy=vec2(1830.+p.x,1172.-p.y);
    float d=min(length((xy-vec2(1974.,1037.))/vec2(107.,55.)),
                length((xy-vec2(2247.,1035.))/vec2(174.,67.)));
    float grain=noise(p*.051)*.45+noise(p*.18)*.33+hash(floor(p))*.22;
    float a=smoothstep(.0,.24,life)*smoothstep(.28,.67,grain+.24*life-.34*d);
    float light=clamp(normalize(n).y*.6+.4,.12,1.);
    a*=.74*light;vec3 tint=mix(vec3(.08,.14,.065),vec3(.42,.51,.21),grain*light);
    gl_FragColor=vec4(tint*a,a);
   }`
 }));
 cover.matrixAutoUpdate=false;cover.matrix.copy(rocks.matrixWorld);cover.renderOrder=-5;bank.add(cover);
 for(const kind of ['grass','fern']){
  const grass=kind==='grass',data=assets[kind],geo=new T.BufferGeometry();
  const buffer=new T.InterleavedBuffer(new Float32Array(data.vertices),5);
  geo.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0));
  geo.setAttribute('uv',new T.InterleavedBufferAttribute(buffer,2,3));
  geo.setIndex(data.indices);
  const instances=[];
  for(const [x,y,size,count] of groups){
   if(!grass&&size<50)continue;
   for(let i=0;i<(grass?count:1);i++){
    const u=x+(grass?(rand()-.5)*size:0),v=y+(grass?(rand()-.5)*12:0);
    const site=root(u,v);
    const height=site.scale*size*(grass?.34+.49*rand():.87);
    const m=new T.Matrix4().makeRotationY(rand()*Math.PI*2);
    m.scale(new T.Vector3(height,height,height));
    m.setPosition(site.p.x,site.p.y-site.scale*1.4,site.p.z+site.scale*1.5);
    const delay=Math.abs(u-2080)/1600+rand()*.09;
    instances.push({m,params:[delay+(grass?.025:.065),grass?.38:.42,rand()*6.28]});
   }
  }
  const mat=new T.ShaderMaterial({uniforms:{...uniforms,tex:{value:grass?mask:leaf}},
   transparent:grass,depthWrite:!grass,defines:grass?{GRASS:1}:{},side:T.DoubleSide,vertexShader,fragmentShader});
  const mesh=new T.InstancedMesh(geo,mat,instances.length);
  geo.setAttribute('timing',new T.InstancedBufferAttribute(new Float32Array(instances.flatMap(i=>i.params)),3));
  instances.forEach(({m},i)=>mesh.setMatrixAt(i,m));
  mesh.frustumCulled=false;bank.add(mesh);
 }
 return state=>{
  uniforms.life.value=state.life;uniforms.wind.value=state.wind;uniforms.clock.value=state.time;
 };
}
