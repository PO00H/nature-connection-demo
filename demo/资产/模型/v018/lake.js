import {person} from '../v017/person.js?rev=1';
import * as T from 'three';
import {GLTFLoader} from '../v009/lib/GLTFLoader.js';
const path = name=>new URL('../v014/'+name,import.meta.url).href;
const canvas=document.querySelector('canvas'), status=document.querySelector('#status');
const vert=`
varying vec3 viewP; varying vec3 norm; varying vec4 bakeUV;
uniform mat4 bake;
void main(){
 vec4 world=modelMatrix*vec4(position,1.);
 vec4 v=viewMatrix*world;
 viewP=v.xyz;norm=normalMatrix*normal;
 bakeUV=bake*world;
 gl_Position=projectionMatrix*v;
}`;
const frag=`
varying vec3 viewP; varying vec3 norm; varying vec4 bakeUV;
uniform sampler2D pigment,illumination,mist,agx,environment;
uniform vec3 fallback;
uniform bool sky;
vec3 grade(vec3 a){
 vec3 c=pow(clamp(a/3.,0.,1.),vec3(1./3.))*63.;
 vec2 uv=(vec2(64.*c.y,c.z)+vec2(c.x,0.)+.5)/vec2(4096.,64.);
 uv.x-=fract(c.y)/64.;
 return mix(texture2D(agx,uv).rgb,texture2D(agx,uv+vec2(1./64.,0.)).rgb,fract(c.y));
}
void main(){
 vec2 uv=bakeUV.xy/bakeUV.w*.5+.5;
 vec4 al=texture2D(pigment,uv);
 vec3 light=exp2(texture2D(illumination,uv).rgb*9.)-1.;
 vec3 vol=texture2D(mist,uv).rgb;
 float depth=-viewP.z;
 float pathLength=length(viewP)/max(.001,depth);
 float tau=min(2.2,pathLength*(.0057*clamp(depth-15.8,0.,90.)+.008*clamp(depth-73.8,0.,172.)));
 vec3 radiance=al.rgb*al.rgb*(light/32.);
 float dist=exp2(al.a*12.2)*.1;
 float mismatch=min(abs(length(viewP)-dist),abs(depth-dist))/max(.01,dist);
 if(mismatch>.12 && !sky){
  float nl=max(dot(normalize(norm),normalize(vec3(.92,1.73,-1.26))),0.);
  radiance=fallback*(vec3(.06,.08,.11)+vec3(.18,.21,.26)*nl);
 }
 vec3 col=radiance*exp(-tau)+.24*vol*vol;
 if(sky){
  vec3 env=texture2D(environment,uv).rgb;
  col=env*env+.24*vol*vol;
 }
 gl_FragColor=vec4(grade(col),1.);
}`;
async function run(){
 const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,preserveDrawingBuffer:true});
 const scene=new T.Scene(),camera=new T.PerspectiveCamera();
 const tl=new T.TextureLoader();
 const fetchMap=async name=>{
  const t=await tl.loadAsync(path(name+'.png?rev=2'));
  t.colorSpace=T.NoColorSpace;t.generateMipmaps=false;t.minFilter=t.magFilter=T.LinearFilter;
  return {value:t};
 };
 const [meta,model,pigment,illumination,mist,agx,environment]=await Promise.all([
  fetch(path('scene.json')).then(r=>r.json()),
  new GLTFLoader().loadAsync(path('lake.glb'),e=>{if(e.total)status.textContent='读取网格　'+Math.round(e.loaded/e.total*100)+'%'}),
  ...['base','irradiance','scatter','agx','sky'].map(fetchMap)
 ]);
 renderer.setSize(meta.width,meta.height,false);
 camera.near=meta.near;camera.far=meta.far;
 camera.aspect=meta.width/meta.height;camera.fov=T.MathUtils.radToDeg(2*Math.atan(1/meta.projection[1][1]));
 camera.matrixAutoUpdate=false;camera.matrix.set(...meta.matrix.flat());camera.updateMatrixWorld(true);
 camera.projectionMatrix.set(...meta.projection.flat());camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
 const bake={value:new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)};
 const colors={Lake:0x254159,Ground:0x684c38,Legs:0x362f29,Torso:0x362f29,Elder:0x867d69};
 function material(name,sky=false){
  return new T.ShaderMaterial({name,vertexShader:vert,fragmentShader:frag,side:T.DoubleSide,uniforms:{
    bake,pigment,illumination,mist,agx,environment,sky:{value:sky},fallback:{value:new T.Color(colors[name]||0x545352)}
  }});
 }
 let count=0,triangles=0;
 model.scene.traverse(o=>{
  if(!o.isMesh)return;
  const m=meta.layers[o.name];
  if(!m||m.triangles!==o.geometry.index.count/3)throw Error('网格不一致 '+o.name);
  triangles+=m.triangles;count++;o.material=material(o.name);
 });
 if(count!==7)throw Error('场景部件不完整');
 scene.add(model.scene);
 const sky=new T.Mesh(new T.SphereGeometry(350,32,16),material('Distant sky',true));sky.position.copy(camera.position);scene.add(sky);
 if(document.getElementById('water')){
  const {lakeSurface}=await import('./water.js?rev=2');
  await lakeSurface(renderer,scene,camera);
 }else renderer.render(scene,camera);
 const gl=renderer.getContext(),rgb=new Uint8Array(4);
 gl.readPixels(1472,824,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgb);
 if(gl.getError()||!(rgb[0]+rgb[1]+rgb[2]))throw Error('WebGL 绘制未通过校验');
 await person(camera);status.textContent='本地处理 · 不保存影像';
 document.body.classList.add('ready');
}
run().catch(e=>{status.textContent='加载失败 · '+e.message;document.querySelector('#waiting').textContent='无法绘制场景，请检查 WebGL 与本地服务';console.error(e)});
