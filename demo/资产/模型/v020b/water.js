import {submerged} from '../v018/submerged.js?rev=2';
import {spirit} from '../v019/spirit.js?rev=3';
import {breathInput} from '../v015/breath.js?rev=5';
import {createBank} from '../v016/bank.js?rev=2';
import {createForeground} from './foreground/grass.js?rev=9';
import * as T from 'three';
const $=s=>document.getElementById(s);
const water=`
varying vec2 uv0;
uniform sampler2D base,reflection,bed;
uniform float clarity;
uniform sampler2D meadow;
uniform bool showGrass;
uniform highp sampler2DArray heights;
uniform float energy,time,breath,frames,beats[10],exh;
uniform vec2 horizon,scale;
float hash2(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise2d(vec2 p){
 vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
 return mix(mix(hash2(a),hash2(a+vec2(1,0)),b.x),mix(hash2(a+vec2(0,1)),hash2(a+1.),b.x),b.y);
}
float bell(float x){return exp(-x*x);}
float sampleFrame(vec2 uv,float frameNo){
 vec3 q=vec3(uv,floor(frameNo));
 return mix(texture(heights,q).r,texture(heights,q+vec3(0,0,1)).r,fract(frameNo));
}
float level(vec2 uv){
 float a=sampleFrame(uv,frames);
 return mix(a,sampleFrame(uv,mod(frames+31.,62.)),.5+.5*cos(frames*.1013417));
}
void main(){
 vec2 uv=uv0;
 vec4 bg=texture2D(base,uv);
 if(bg.a>.5){gl_FragColor=vec4(bg.rgb,1.);return;}
 float depth=1.42*scale.y/(horizon.y-uv.y);
 vec2 p=vec2((uv.x-.5)*depth/scale.x,depth-4.8);
 vec2 delta=p-vec2(0.,1.15);
 float d=length(delta);
 float t=time;
 float wind=.73+.34*breath;
 vec2 drift=vec2(t*.14,-t*.09);
 vec2 bend=vec2(noise2d(p*.77+drift),noise2d(p*.53-drift))-.5;
 vec2 st=(p-vec2(0.,7.)+bend*.44)/vec2(22.,13.9)+.5;
 vec2 ex=vec2(.00455,0.),ey=vec2(0.,.0072);
 vec2 sim=vec2(level(st+ex)-level(st-ex),level(st+ey)-level(st-ey));
 vec2 u=p+ .21*bend;
 float field=noise2d(p*.52+drift);
 float chop=noise2d(u*vec2(2.8,12.)+vec2(t*.49,t*1.34));
 float tiny=noise2d(u*vec2(6.,21.)-drift*6.);
 vec2 slope=sim*15./(1.+abs(sim)*12.);
 slope+=vec2(noise2d(u*vec2(4.,6.)-drift*4.)-.5,chop-.5)*1.35;
 slope+=vec2(bend.y,tiny-.5)*.84;
 slope*=wind*(.53+.83*field);
 float r=0.,crest=0.;
 float path=d+.34*bend.x+.19*bend.y+.045*(tiny-.5);
 for(int i=0;i<10;i++){
  float age=t-beats[i];
  if(age>4.8)continue;
  float q=path-(3.15+.12*sin(beats[i]*3.))*age;
  float amp=exp(-.69*age)*smoothstep(0.,.29,age)*(.32+.9*field);
  r+=sin(11.*q)*bell(q/.51)*amp;
  crest+=bell(q/.19)*amp;
 }
 float big=path-2.04*(t-exh);
 float swell=bell(big/1.05)*exp(-.3*(t-exh));
 slope+=delta/max(d,.01)*(r*1.48+swell*sin(big*4.)*1.85);
 vec2 e=vec2(.004,.003);
 float shore=.25*(texture2D(base,uv+e).a+texture2D(base,uv-e).a+texture2D(base,uv+vec2(e.x,-e.y)).a+texture2D(base,uv+vec2(-e.x,e.y)).a);
 vec3 N=normalize(vec3(-.026*slope.x,1.,.012*slope.y));
 vec3 V=normalize(vec3(-p.x,1.42,depth));
 vec3 R=reflect(-V,N);
 vec2 lookup=vec2(.5,.15)+scale*vec2(1.,.55)*R.xy/max(.1,-R.z);
 float blur=.82+1.13*abs(chop-.5)+.57*length(slope);
 vec3 env=textureLod(reflection,lookup,blur).rgb;
 float fres=.021+.979*pow(1.-clamp(dot(N,V),0.,1.),5.);
 vec3 deep=mix(vec3(.049,.108,.113),vec3(.074,.158,.169),.38+.38*field+.22*breath);
 vec3 col=sqrt(mix(deep*deep,env*env,min(.96,fres*1.13)));
 // Trace a refracted view ray through the measured lake bed (Blender Z up).
 vec3 ray=refract(-V,normalize(mix(vec3(0.,1.,0.),N,.57)),.7502);
 vec2 dir=vec2(ray.x,-ray.z)/max(.1,-ray.y);
 vec2 bedScale=1./vec2(22.,14.);
 vec2 origin=(p+vec2(11.,0.))*bedScale;
 float z=0.;
 vec2 sampleBed=textureLod(bed,origin,.5).rg;
 for(int i=0;i<6;i++){
  z+=max(0.,sampleBed.r*2.-z)*.73;
  sampleBed=textureLod(bed,origin+dir*z*bedScale,.48).rg;
 }
 float pathLen=z/max(.1,-ray.y);
 vec2 bottom=p+dir*z;
 float silt=noise2d(bottom*2.2)*.56+.44*noise2d(bottom*7.4);
 float flecks=noise2d(bottom*46.);
 vec3 sand=mix(vec3(.225,.218,.175),vec3(.455,.393,.297),silt);
 vec3 bedLight=sand*pow(sampleBed.g,1.65)*1.96*(.78+.37*flecks);
 bedLight*=1.+.14*(chop+field-.86);
 vec3 attenuation=exp(-pathLen*vec3(.96,.63,.54));
 vec3 below=mix(deep,bedLight,attenuation);
 if(showGrass){
  vec2 offset=vec2(slope.x*.0018,slope.y*.0013)*min(1.,z*2.3);
  vec4 blade=texture2D(meadow,(uv+offset)*vec2(1.,3.));
  float dz=blade.b*2./max(.001,blade.a);
  float visible=blade.a*smoothstep(.001,.03,dz)*(1.-smoothstep(z+.006,z+.045,dz));
  vec3 leaf=mix(deep,vec3(blade.rg,blade.g*.45)/max(.001,blade.a)*(.97+.32*field+.23*chop),exp(-dz*vec3(.93,.52,.48)));
  below=mix(below,leaf,visible);
  pathLen=mix(pathLen,dz/max(.1,-ray.y),visible);
 }
 float transmission=clarity*exp(-pathLen*(1.-clarity)*1.15);
 vec3 clearWater=sqrt(mix(below*below,env*env,fres*(.27+.62*smoothstep(.18,1.28,pathLen))));
 col=mix(col,clearWater,transmission);
 float shaft=bell((R.x-.298)/.164)+.37*bell((R.x+.24)/.106);
 float glint=smoothstep(.36,1.3,slope.y+.44*tiny);
 col+=vec3(.75,.84,.87)*shaft*(.036+.224*glint+.05*breath)*(.54+.76*field);
 col+=vec3(.49,.73,.77)*(.29*crest+.14*swell)*(.16+smoothstep(.16,.79,chop));
 col+=vec3(.24,.37,.43)*(.039*slope.y+.042*tiny);
 float gleam=bell((uv.x-.7+.004*slope.y)/.044)*bell((uv.y-.278)/.024);
 col+=energy*gleam*vec3(.16,.226,.08)*(.3+.64*chop);
 #ifdef SHALLOWS
  // A shallow, irregular band of wet sediment; keep the main lake and foreground unchanged.
  float bank=smoothstep(4.9,6.7,p.y)*smoothstep(.01,.35,energy);
  float shoal=2.*textureLod(bed,origin,0.).r;
  float wet=bank*(1.-smoothstep(.008,.055+.098*silt,shoal));
  vec3 sediment=mix(vec3(.10,.112,.082),vec3(.254,.242,.176),clamp(.66*silt+.39*flecks,0.,1.));
  vec3 shallows=mix(sediment,textureLod(reflection,lookup,blur+.44).rgb,.22+.29*field);
  col=mix(col,shallows,wet*(.65+.19*chop)*(.55+.45*clarity));
  col*=1.-mix(.29,.045,bank)*shore;
 #else
  col*=1.-.29*shore;
 #endif
 gl_FragColor=vec4(col,1.);
}`;
export async function lakeSurface(renderer,scene,camera,createPlot,tidal=false){
 const bank=createBank(scene,camera);
 const draw=spirit(scene,camera),controller=breathInput();
 const maps=await Promise.all(['normal','ao'].map(async key=>{
  const t=await new T.TextureLoader().loadAsync(new URL('../v014/'+key+'.png',import.meta.url).href);
  t.colorSpace=T.NoColorSpace;t.generateMipmaps=false;t.minFilter=T.LinearFilter;return t;
 }));
 const size=renderer.getSize(new T.Vector2());
 const base=new T.WebGLRenderTarget(size.x,size.y);
 const mirror=new T.WebGLRenderTarget(2048,1024);
 const plane=scene.getObjectByName('Lake');
 const mc=camera.clone();mc.matrix.copy(camera.matrix);mc.matrix.elements[13]=-1.77;
 mc.updateMatrixWorld(true);mc.projectionMatrix.copy(camera.projectionMatrix);
 const proj=camera.projectionMatrix.elements;
 mc.projectionMatrix.elements[5]*=.55;mc.projectionMatrix.elements[9]=.7;
 mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert();
 mirror.texture.generateMipmaps=true;mirror.texture.minFilter=T.LinearMipmapLinearFilter;
 const mask=new Uint8Array(await (await fetch(new URL('../v012/wear.bin',import.meta.url))).arrayBuffer());
 if(mask.length!==131072)throw Error('磨损数据不完整');
 const wear=new T.DataTexture(mask,256,256,T.RGFormat);
 wear.wrapS=wear.wrapT=T.MirroredRepeatWrapping;wear.generateMipmaps=true;
 wear.magFilter=T.LinearFilter;wear.minFilter=T.LinearMipmapLinearFilter;wear.needsUpdate=true;
 const reflected={value:true};
 scene.traverse(o=>{
  if(!o.isMesh||o===plane)return;
  const mat=o.material;
  mat.uniforms.bakedN={value:maps[0]};mat.uniforms.bakedAO={value:maps[1]};
  mat.uniforms.wear={value:wear};mat.uniforms.wood={value:o.name==="Elder"};mat.uniforms.mirrored=reflected;
  mat.uniforms.worn={value:['Elder','Gravel','Rocks','Ground'].includes(o.name)};
  mat.vertexShader='varying vec3 pos;'+mat.vertexShader.replace('bakeUV=bake','pos=world.xyz;bakeUV=bake');
  mat.fragmentShader='varying vec3 pos;uniform sampler2D wear,bakedN,bakedAO;uniform bool mirrored,worn,wood;'+mat.fragmentShader.replace('vec2 uv=bakeUV','if(mirrored&&!sky&&pos.y<-.349)discard;vec2 uv=bakeUV')
   .replace('gl_FragColor=vec4(grade(col),1.);',`
   vec3 c=grade(col);
   float shaft=exp(-pow(abs(uv.x-.46-.24*uv.y)*6.,2.));
   float side=smoothstep(.23,.64,abs(uv.x-.5));
   if(worn){
    vec3 n=normalize(norm);
    vec3 normalPass=texture2D(bakedN,uv).xyz*2.-1.;
    float occlusion=texture2D(bakedAO,uv).r;
    vec3 baked=vec3(normalPass.x,normalPass.z,-normalPass.y);
    if(!mirrored&&length(baked)>.62&&dot(n,baked)>.1)n=normalize(mix(n,baked,.68));
    float edge=min(1.,length(fwidth(n))*1.35);
    c*=mix(.79,1.047,smoothstep(.09,.98,occlusion));
    vec2 coord=wood?pos.xy*vec2(.59,.29):pos.xz*1.56;
    coord+=.09*vec2(sin(coord.y*4.+coord.x),cos(coord.x*3.));
    vec2 sample1=texture2D(wear,coord).rg;
    vec2 sample2=texture2D(wear,coord.yx*1.73+.32).rg;
    float pit=wood?min(1.,sample1.r*6.+sample2.r*2.):min(1.,sample1.g*2.+sample2.g);
    vec3 seed=fract(floor(uv.xyx*vec3(2944.,1648.,2944.))*vec3(.1031,.103,.0973));
    seed+=dot(seed,seed.yzx+33.33);
    float grain=fract((seed.x+seed.y)*seed.z);
    float key=max(dot(n,normalize(vec3(.67,.89,-.33))),0.);
    float sun=key*key*(.26+.74*shaft);
    c*=.897+.074*grain-.098*pit+.23*sun;
    c+=vec3(.16,.138,.095)*(edge*(.23+.57*grain)+pit*.12)*(.21+.86*key)*exp(-depth*.009);
    c+=vec3(1.,.847,.625)*sun*(wood?.221:.117)*(.56+.44*grain);
   }
   float lit=smoothstep(.143,.395,max(c.r,c.b));
   if(worn)c+=vec3(.98,.846,.64)*lit*lit*(.066+.145*shaft);
   float ray=uv.x-.26*uv.y;
   float shafts=exp(-pow(abs(ray-.469)*31.,2.))+.5*exp(-pow(abs(ray-.524)*65.,2.));
   c+=vec3(.118,.159,.198)*shafts*smoothstep(46.,92.,depth)*smoothstep(.25,.75,uv.y);
   float haze=smoothstep(12.,76.,depth)*exp(-abs(pos.y-3.5)*.091);
   c=mix(c,vec3(.33,.43,.54),haze*(.135+.14*shaft));
   c+=vec3(.25,.35,.49)*shaft*smoothstep(51.,100.,depth)*.22;
   c*=1.-.28*side;
   if(mirrored)c=mix(c,vec3(.39,.52,.64),.034+.24*smoothstep(18.,98.,depth));
   gl_FragColor=vec4(c,1.);`);
  mat.needsUpdate=true;
 });
 plane.visible=false;renderer.setRenderTarget(mirror);renderer.render(scene,mc);
 plane.visible=true;reflected.value=false;
 plane.material=new T.MeshBasicMaterial({side:T.DoubleSide,opacity:0,transparent:false});
 plane.material.onBeforeCompile=s=>s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','gl_FragColor=vec4(0.);');
 const air=document.getElementById('compareAir')?
  (await import('../v020c/air.js?rev=1')).setup(renderer,scene,base,camera,maps):null;
 renderer.setRenderTarget(base);renderer.render(scene,camera);renderer.setRenderTarget(null);
 const plot=createPlot?.(renderer,scene,base,camera,mirror,mc,air?.prime);
 const foreground=createForeground(renderer,scene,camera,base.texture,air);
 const bytes=new Uint8Array(await (await fetch(new URL('../v012/height.bin',import.meta.url))).arrayBuffer());
 if(bytes.length!==220*139*64)throw Error('水面高度数据不完整');
 const tex=new T.DataArrayTexture(bytes,220,139,64);tex.format=T.RedFormat;tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
 const rawBed=new Uint8Array(await (await fetch(new URL('../v012/bed.bin?2',import.meta.url))).arrayBuffer());
 if(rawBed.length!==1536*960*2)throw Error('湖床数据不完整');
 const bed=new T.DataTexture(rawBed,1536,960,T.RGFormat);
 bed.generateMipmaps=true;bed.magFilter=T.LinearFilter;bed.minFilter=T.LinearMipmapLinearFilter;bed.needsUpdate=true;
 const val=value=>({value});
 const un={energy:val(0),bed:val(bed),clarity:val(.68),base:val(base.texture),reflection:val(mirror.texture),heights:val(tex),frames:val(0),breath:val(0),time:val(0),exh:val(-100),beats:val(new Float32Array(10).fill(-100)),horizon:val(new T.Vector2(.5,(1.-proj[9])/2)),scale:val(new T.Vector2(proj[0]/2,proj[5]/2))};
 const frame=air?.frame;
 const reeds=submerged(renderer,camera,rawBed,un,frame?.reeds);
 const slider=$('clarity');
 try{const saved=localStorage.getItem('lake.v012.clarity');if(saved!==null)slider.value=saved}catch{}
 function adjust(){
  un.clarity.value=slider.valueAsNumber/100;
  $('percent').value=slider.value+'%';
  slider.setAttribute('aria-valuetext',slider.value+'%');
 }
 slider.oninput=adjust;adjust();
 slider.onchange=()=>{try{localStorage.setItem('lake.v012.clarity',slider.value)}catch{}};
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({defines:{SHALLOWS:tidal},vertexShader:'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:air?air.shader(water):water,uniforms:air?{...un,...air.uniforms}:un,depthTest:false,depthWrite:false}));
 quad.frustumCulled=false;
 const post=new T.Scene();post.add(quad);
 renderer.render(post,camera);
 // The static shore and its reflection are now in two targets.
 // Release the WebGL copies of the source meshes and camera maps.
 const used=new Set();
 scene.traverse(obj=>{
  if(!obj.isMesh)return;
  obj.geometry.dispose();
  for(const u of Object.values(obj.material.uniforms||{}))if(u.value?.isTexture)used.add(u.value);
  obj.material.dispose();
 });
 used.forEach(t=>t.dispose());
 scene.clear();
 renderer.autoClear=false;
 let prev=1,idx=0;
 window.addEventListener('lakepulse',e=>{
  const phase=e.detail;
  if(phase<0)un.beats.value.fill(-100);
  else if(phase<prev)un.beats.value[idx++%10]=un.time.value;
  prev=phase<0?1:phase;
 });
 let last=0,seen=-1,rev=0;
 function tick(now){
  requestAnimationFrame(tick);
  if(!document.body.classList.contains('ready'))return;
  if(frame? !frame.due(now):now-last<31)return;
  frame?.begin();
  if(frame?.resume){last=0;frame.resume=false}
  const dt=last?Math.min(.3,(now-last)*.001):0;last=now;
  const t=un.time.value+=dt;
  un.frames.value=(t*17)%62;
  const empty=$('actor').hidden;
  controller.step(air?.pace?.(dt,controller.x,empty)??dt,empty);
  const {x,revision}=controller;
  if(revision!==rev){un.exh.value=-100;seen=-1;rev=revision}
  if(seen!==x.serial){if(x.phase==='out')un.exh.value=t;seen=x.serial}
  un.breath.value=x.lung;
  un.energy.value=empty?0:(x.vitality??(1-Math.exp(-12*x.E)));
  const repaint=air?.update(x,revision,empty);
  frame?.end(0);
  window.dispatchEvent(new CustomEvent('lakebreath',{detail:x}));
  draw(x,empty);
  frame?.end(1);
  reeds(x,revision,empty);
  frame?.end(2);
  const upperRect=plot?.(x,revision,empty);
  frame?.end(3);

  // Restore the water and both foreground samples before drawing the new frame.
  renderer.setViewport(0,0,size.x,size.y);
  renderer.setScissorTest(true);
  const redrawTop=repaint||(air?.beforeGrass&&upperRect);
  if(redrawTop&&frame){
   renderer.setScissor(0,0,size.x,size.y);renderer.render(post,camera);
  }else if(redrawTop){
   renderer.setScissor(0,906,size.x,size.y-906);renderer.render(post,camera);
  }else if(upperRect){
   if(Array.isArray(upperRect[0])){
    // The canopy is above the shoreline. Leave the rest of the sky cached.
    for(const rect of upperRect){renderer.setScissor(...rect);renderer.render(post,camera)}
   }else{renderer.setScissor(...upperRect);renderer.render(post,camera)}
  }
  renderer.setScissor(0,0,size.x,906);
  if(!redrawTop||!frame)renderer.render(post,camera);
  frame?.end(4);
  air?.beforeGrass?.(redrawTop);
  frame?.end(5);
  foreground(x,revision,empty);
  frame?.end(6);
  air?.afterGrass?.();
  frame?.end(7);
  bank(renderer,x,empty,revision,frame?.bank);
  frame?.end(8);
 }
 requestAnimationFrame(tick);
}
