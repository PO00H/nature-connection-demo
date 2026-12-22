import * as T from 'three';
import {BankState} from '../v016/growth.js';

import {planting} from './planting.js';
const vertex=`
attribute vec4 root;
attribute vec4 shape;
attribute float tint;
uniform float growth,clock,wind;
uniform vec2 scale,horizon;
varying vec3 world,leaf;
void main(){
 float u=position.y,s=position.x;
 float g=smoothstep(shape.z,shape.z+.255,growth);
 float l=root.w*g;
 float a=shape.x,phase=shape.w;
 float t=clock*1.22+root.x*2.1+root.y*1.35;
 vec2 axis=vec2(cos(a),sin(a)),side=vec2(-axis.y,axis.x);
 vec2 current=vec2(.18+.18*sin(t)-.42*wind*sign(root.x),.08*cos(.91*t)-.23*wind);
 float twist=.62*sin(phase+3.*u+.63*t);
 float width=shape.y*sqrt(g)*(.33+.77*sin(2.85*u))*(1.-pow(u,9.));
 vec2 xy=root.xy+l*(axis*(.06*u+.42*u*u)+current*u*u+
         side*.071*sin(6.*u+t+phase)*u)+s*width*(cos(twist)*side+sin(twist)*axis);
 float z=root.z-l*u*(1.-.16*u*u+.08*sin(phase+u*3.+t)*u);
 world=vec3(xy,z);
 // Invert the flat-interface Snell ray. The water shader adds local ripple refraction.
 vec2 q=xy+vec2(0.,4.8),p=q;
 for(int i=0;i<3;i++)p=q-z*.7502*p/sqrt(1.42*1.42+(1.-.7502*.7502)*dot(p,p));
 vec2 uv=vec2(.5,horizon.y)+scale*vec2(p.x,-1.42)/p.y;
 leaf=vec3(u,s,tint*(.83+.17*cos(twist+phase)));
 gl_Position=vec4(2.*uv.x-1.,2.*uv.y*3.-1.,z-1.,1.);
}`;
const fragment=`
uniform sampler2D bed;
varying vec3 world,leaf;
void main(){
 float floorDepth=textureLod(bed,(world.xy+vec2(11.,0.))/vec2(22.,14.),0.).r*2.;
 if(world.z<.028||world.z>floorDepth+.002)discard;
 float light=leaf.z*(.47+.65*leaf.x)*(.8+.2*leaf.y+.31*exp(-45.*leaf.y*leaf.y));
 vec3 green=mix(vec3(.062,.167,.112),vec3(.48,.64,.24),leaf.x*leaf.x);
 // Store depth separately from coverage so antialiased silhouettes stay submerged.
 gl_FragColor=vec4(green.rg*light,world.z*.5,1.);
}`;
export function submerged(renderer,camera,bytes,uniforms,clockCache){
 const {roots,blades}=planting(bytes);
 const geometry=new T.InstancedBufferGeometry(),strip=new T.PlaneGeometry(2,1,2,10);
 strip.translate(0,.5,0);geometry.index=strip.index;geometry.setAttribute('position',strip.attributes.position);
 for(const [key,start,n] of [['root',0,4],['shape',4,4],['tint',8,1]]){
  geometry.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(blades.flatMap(b=>b.slice(start,start+n))),n));
 }
 geometry.instanceCount=blades.length;
 const growth={value:0},clock={value:0},wind={value:0},state=new BankState();
 const {bed,scale,horizon}=uniforms;
 const mat=new T.ShaderMaterial({uniforms:{bed,scale,horizon,growth,clock,wind},vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide});
 const scene=new T.Scene(),mesh=new T.Mesh(geometry,mat);mesh.frustumCulled=false;scene.add(mesh);
 const target=new T.WebGLRenderTarget(2352,440,{samples:4});
 uniforms.meadow={value:target.texture};uniforms.showGrass={value:false};
 const toggle=document.getElementById('weeds');
 toggle.dataset.roots=roots.length;
 toggle.onclick=()=>{
  const on=toggle.getAttribute('aria-pressed')!=='true';
  toggle.setAttribute('aria-pressed',String(on));toggle.textContent=on?'水草已开':'水草已关';
 };
 const bg=new T.Color();
 return (x,revision,empty)=>{
  state.step(x,revision);
  growth.value=state.life;clock.value=x.time;wind.value=state.wind;
  const show=uniforms.showGrass.value=!empty&&growth.value>.001&&toggle.getAttribute('aria-pressed')==='true';
  if(!show){clockCache?.invalidate();return}
  if(clockCache&&!clockCache.refresh(x.time,revision,clockCache.period))return;
  renderer.getClearColor(bg);const alpha=renderer.getClearAlpha();
  renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();
  renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.setClearColor(bg,alpha);
 };
}
