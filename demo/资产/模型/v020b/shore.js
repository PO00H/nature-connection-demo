import {prototypeFor,shootVertex,shootFragment,colonise} from './nursery.js?rev=5';
import * as T from 'three';
import {BankState} from '../v016/growth.js';

const url=file=>new URL(file,import.meta.url).href;
const texture=new T.TextureLoader();
const [sites,models,grass,fern]=await Promise.all([
 fetch(url('roots.bin?rev=5')).then(r=>r.arrayBuffer()).then(buf=>new Float32Array(buf)),
 fetch(url('../v020a/plants.json')).then(r=>r.json()),
 ...['grass','fern'].map(k=>texture.loadAsync(url('../v020a/'+k+'.png')))
]);
const vertexShader=`
attribute vec2 onset;
uniform float life,wind,clock;
varying vec2 st;
varying float light,depth,opening;
void main(){
 st=uv;
 float h=clamp(position.y,0.,1.);
 opening=smoothstep(onset.x,onset.x+.43,life);
 vec3 p=position*vec3(.4+.6*opening,1.,.4+.6*opening)*opening;
 vec3 w=(instanceMatrix*vec4(p,1.)).xyz;
 float breeze=sin(clock*1.4+w.x*.9+w.z*.4+onset.y*.24);
 w.x+=h*h*opening*(.006*breeze-.025*wind);
 vec4 eye=modelViewMatrix*vec4(w,1.);
 depth=-eye.z;
 light=(.38+.62*h)*(.83+.16*sin(onset.y));
 gl_Position=projectionMatrix*eye;
}`;
const fragmentShader=`
uniform sampler2D map;
varying vec2 st;
varying float light,depth,opening;
void main(){
 vec3 a=texture2D(map,st,-.48).rgb;
 float alpha=1.;
 #ifdef GRASS
  alpha*=.82*smoothstep(.11,.78,a.r);
  vec3 c=mix(vec3(.15,.23,.14),vec3(.57,.65,.33),light);
 #else
  vec3 c=mix(vec3(.09,.16,.095),vec3(.50,.64,.32),min(1.,a.g*1.26));
 #endif
 if(alpha<.012)discard;
 float mist=smoothstep(8.,26.,depth);
 gl_FragColor=vec4(mix(c*light,vec3(.16,.22,.26),.55*mist),alpha);
}`;

// Restore only the affected colour rows. Keep the original static depth buffer
// intact so terrain, rocks and tree occlude both views without redrawing them.
function strip(renderer,target,camera,y,height){
 const cached=new T.FramebufferTexture(target.width,height);
 renderer.setRenderTarget(target);
 renderer.copyFramebufferToTexture(cached,new T.Vector2(0,y));
 renderer.setRenderTarget(null);
 const viewport=new T.Vector4(),scissor=new T.Vector4();
 const restore=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{image:{value:cached}},depthWrite:false,depthTest:false,
  vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:'varying vec2 st;uniform sampler2D image;void main(){gl_FragColor=texture2D(image,st);}'
 }));
 restore.frustumCulled=false;
 return foliage=>{
  renderer.getViewport(viewport);renderer.getScissor(scissor);
  const scissorTest=renderer.getScissorTest();
  renderer.setRenderTarget(target);
  renderer.setScissor(0,y,target.width,height);renderer.setScissorTest(true);
  renderer.setViewport(0,y,target.width,height);
  renderer.render(restore,camera);
  renderer.setViewport(0,0,target.width,target.height);
  if(foliage)renderer.render(foliage,camera);
  renderer.setRenderTarget(null);
  renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);
 };
}

export function createShore(renderer,base,camera,mirror,mc,terrain){
 const land=strip(renderer,base,camera,0,1190);
 const reflection=strip(renderer,mirror,mc,116,780);
 const scene=new T.Scene(),state=new BankState();
 const common={life:{value:0},wind:{value:0},clock:{value:0}};
 colonise(scene,terrain,common);
 const groups=Array.from({length:9},()=>[]);
 for(let i=0;i<sites.length;i+=7)groups[sites[i+6]].push(sites.subarray(i,i+7));
 for(const [kind,rows] of groups.entries()){
  const isGrass=kind===0;
  let geo;
  if(kind<2){
   const model=models[isGrass?'grass':'fern'];
   geo=new T.BufferGeometry();
   const buf=new T.InterleavedBuffer(new Float32Array(model.vertices),5);
   geo.setAttribute('position',new T.InterleavedBufferAttribute(buf,3,0));
   geo.setAttribute('uv',new T.InterleavedBufferAttribute(buf,2,3));
   geo.setIndex(model.indices);
  }else geo=prototypeFor(kind);
  const onset=new Float32Array(rows.length*2);
  geo.setAttribute('onset',new T.InstancedBufferAttribute(onset,2));
  const mat=kind>=2?new T.ShaderMaterial({vertexShader:shootVertex,fragmentShader:shootFragment,defines:kind===2||kind===3||kind===5?{BLADE:1}:{},uniforms:common,side:T.DoubleSide,depthWrite:false}):new T.ShaderMaterial({vertexShader,fragmentShader,defines:isGrass?{GRASS:1}:{},
   uniforms:{...common,map:{value:isGrass?grass:fern}},transparent:isGrass,depthWrite:false,side:T.DoubleSide});
  mat.forceSinglePass=true;
  const batch=new T.InstancedMesh(geo,mat,rows.length);
  rows.forEach(([x,y,z,h,angle,delay],i)=>{
   // Keep the original V007 plant height and facing.
   const size=h;
   const m=new T.Matrix4().makeRotationY(angle).scale(new T.Vector3(size,size,size));
   batch.setMatrixAt(i,m.setPosition(x,y-.012*h,z));
   onset.set([delay+(kind===1?.045:0),angle],i*2);
  });
  batch.name="plants-"+kind;batch.renderOrder=kind;batch.frustumCulled=false;scene.add(batch);
 }
 let visible=false,lastMirror=-1,previous;
 return (x,revision,empty)=>{
  state.step(x,revision);
  const active=!empty&&state.life>.001;
  if(!active&&!visible)return empty?0:state.life;
  common.life.value=state.life;common.wind.value=state.wind;common.clock.value=state.time;
  land(active?scene:null);
  if(active!==visible||revision!==previous||state.time-lastMirror>=.2){
   reflection(active?scene:null);lastMirror=state.time;
  }
  visible=active;previous=revision;
  return empty?0:state.life;
 };
}
