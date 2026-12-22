import {earth} from './soil/material.js?rev=9';
import * as T from 'three';
import {BankState} from '../../v016/growth.js';

const url=name=>new URL(name,import.meta.url).href;
async function binary(name){
 const res=await fetch(url(name+'.bin'));
 if(!res.ok)throw Error('缺少前景草网格 '+name);
 return new Float32Array(await res.arrayBuffer());
}
async function combined(name){
 const [left,rim]=await Promise.all([binary(name),binary('rim_'+name)]);
 const all=new Float32Array(left.length+rim.length);
 all.set(left);all.set(rim,left.length);return all;
}
const loader=new T.TextureLoader();
const [blades,rim,edgeRoots,...cards]=await Promise.all([binary('blades'),binary('rim_blades'),binary('edge9'),...['Grass_A','Grass_B','Grass_C'].map(
 name=>Promise.all([combined(name),loader.loadAsync(url(name+'_color.png')),loader.loadAsync(url(name==='Grass_B'?'../../v020a/grass.png':name+'_mask.png'))])
)]);

// Each strip retains its V007 bend, fold, width and local root. Only the
// direction, extension, lighting and breeze vary between neighbouring blades.
// Reuse V007 strips at a finer scale inside the original exclusion boundary.
function shortGrass(data){
 const offsets=[];
 for(let i=0;i<data.length;){
  offsets.push(i);i+=8+(data[i+7]===2?30:63);
 }
 const out=new Float32Array(edgeRoots.length/4*3*71);
 let cursor=0;
 for(let i=0;i<edgeRoots.length;i+=4){
  const [x,y,z,d]=edgeRoots.subarray(i,i+4);
  for(let j=0;j<3;j++){
   const src=offsets[(i*37+j*1777)%offsets.length],n=data[src+7]===2?38:71;
   out.set(data.subarray(src,src+n),cursor);
   out.set([x,y,z,.12+.15*(1-d)+.035*j,j*2.4+x*17,.15+.43*d,.9+.11*d],cursor);
   cursor+=n;
  }
 }
 return out.subarray(0,cursor);
}
function meadow(left,extension){
 const fringe=shortGrass(left);
 // Allocate once at startup. The two populations share one indexed draw.
 const capacity=Math.ceil((left.length+extension.length+fringe.length)/3);
 const verts=new Float32Array(capacity*10),indices=new Uint32Array(capacity*6);
 let v=0,count=0;
 const patch=(x,z,cx,cz,rx,rz)=>Math.hypot((x-cx)/rx,(z-cz)/rz);
 for(const data of [left,extension,fringe]){
  const extra=data===extension;
  let seed=extra?7319:7194;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<data.length;){
   const x=data[i++],y=data[i++],z=data[i++],start=data[i++],angle=data[i++],scale=data[i++],shade=data[i++],width=data[i++];
   if(width!==2&&width!==3)throw Error('V007 草叶截面异常');
   const n=width===2?5:7;
   const edge=Math.min(patch(x,z,-2.4,-.17,.63,.61),patch(x,z,-1.84,.12,.42,.47),
    patch(x,z,-1.31,.47,.33,.24),patch(x,z,-1.93,-.52,.4,.36));
   const field=.5+.25*Math.sin(14*x+5*z)+.25*Math.cos(9*z-17*x);
   const clearing=Math.hypot(x/.99,(z-.045)/.86);
   const border=Math.min(1,Math.max(0,(clearing-1.02)*3.3));
   const tuft=.53+.19*Math.sin(6*x-3*z)+.15*Math.cos(11*z+4*x)+.13*Math.sin(17*x-13*z);
   const vigour=data===fringe ? .82 : extra ? (.25+.54*tuft+.24*field)*(.25+.75*border):Math.max(0,1-edge*.66+.43*(field-.5));
   if(data!==fringe&&rand()>.1+.73*vigour){i+=n*width*3;continue}
   const a=angle+1.75*Math.sin(x*7+z*4)+1.32*Math.cos(z*9-3*x)+(rand()-.5)*3.5;
   const s=Math.sin(a),c=Math.cos(a);
   const drifts=.5+.27*Math.sin(4.9*x-3.1*z+.75*Math.cos(z*8))+.23*Math.sin(9*z+2.8*x);
   const heightFactor=data===fringe?1:.69+.55*drifts;
   const size=heightFactor*scale*(.39+.73*vigour)*(.71+.59*rand());
   const spread=.44+.52*rand();
   if(data!==fringe&&drifts<.26&&field<.48&&spread<.63){i+=n*width*3;continue}
   for(let j=0;j<n;j++)for(let k=0;k<width;k++){
    const dx=data[i++]*size*spread,dy=data[i++]*size,dz=data[i++]*size*spread;
    const id=v/10;
    verts[v++]=x;verts[v++]=y;verts[v++]=z;verts[v++]=c*dx-s*dz;
    verts[v++]=dy;verts[v++]=s*dx+c*dz;verts[v++]=start;verts[v++]=j/(n-1);
    verts[v++]=shade;verts[v++]=a;
    if(j&&k){
     indices[count++]=id-width-1;indices[count++]=id-width;indices[count++]=id;
     indices[count++]=id-width-1;indices[count++]=id;indices[count++]=id-1;
    }
   }
  }
 }
 const g=geometry(verts.slice(0,v));g.setIndex(new T.BufferAttribute(indices.slice(0,count),1));return g;
}
function geometry(data){
 const g=new T.BufferGeometry(),b=new T.InterleavedBuffer(data,10);
 for(const [name,size,offset] of [['position',3,0],['offset',3,3],['params',4,6]])
  g.setAttribute(name,new T.InterleavedBufferAttribute(b,size,offset));
 return g;
}
const lighting=`float sunlight(vec2 pos){
 // Oblique pools of warm sunlight interrupted by fine branch shadows.
 vec2 q=pos;
 float canopy=.45*sin(3.7*q.x+4.3*q.y+.86*sin(6.*q.y))+
              .29*cos(7.4*q.x-5.5*q.y)+.16*sin(13.2*q.y+11.*q.x)+.10*cos(22.*q.x+17.*q.y);
 return smoothstep(-.39,.55,canopy);
}`;
const vertexShader=`
${lighting}
attribute vec3 offset;
attribute vec4 params;
uniform float life,wind,clock;
varying vec2 st;
varying float t,light,variation,sun;
void main(){
 vec3 root=position;
 #ifdef CARD
  st=params.xy;
  float start=params.z;
  t=clamp(offset.y/max(.01,params.w),0.,1.);
  float gain=1.;
 #else
  st=vec2(0.);
  float start=params.x;
  t=params.y;
  float gain=params.z;
 #endif
 float f=smoothstep(start,start+.39,life);
 vec3 p=offset*vec3(f*(.31+.69*f),f,f*(.31+.69*f));
 #ifdef CARD
  p*=.72;
 #endif
 p.y+=.045*t*f*(1.-f);
 float flow=sin(clock*1.55+root.x*4.1+root.z*2.4)+.36*sin(clock*2.15-root.z*5.);
 p.x+=t*t*f*(.004*flow-.021*wind);
 p.z+=t*t*f*.003*sin(clock*1.32+root.x*6.);
 sun=sunlight(root.xz+vec2(.24,-.13)*p.y);
 variation=fract(sin(dot(root.xz,vec2(73.21,31.7)))*2537.12);
 light=gain*(.74+.42*sun+.095*variation);
 gl_Position=projectionMatrix*viewMatrix*vec4(root+p,1.);
}`;
const fragmentShader=`
uniform sampler2D albedo,mask;
varying vec2 st;
varying float t,light,variation,sun;
void main(){
 vec3 c;
 #ifdef CARD
  if(texture2D(mask,st,-.72).r<.43)discard;
  vec3 leaf=texture2D(albedo,st,-.72).rgb;
  c=mix(leaf*vec3(1.16,1.09,.78),vec3(.57,.72,.39),.33)*(.55+.63*t);
 #else
  vec3 tip=mix(vec3(.49,.67,.35),vec3(.83,.82,.52),variation*.66);
  c=mix(vec3(.135,.206,.096),tip,pow(t,1.22));
 #endif
 c*=mix(vec3(.76,.96,1.14),vec3(1.08,1.025,.88),sun);
 c+=vec3(.078,.06,.024)*sun*sun*t*t;
 gl_FragColor=vec4(c*light,1.);
}`;

// One batched mesh. Pick existing blade roots, so even small stems touch the slope.
function wildflowers(grass,uniforms){
 const roots=grass.attributes.position,verts=[],indices=[];
 let seed=3097;
 const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const groups=[[-2.57,.12,6],[-1.81,-.43,4],[-1.24,.59,8],[-.62,1.31,3],
               [1.1,.10,5],[1.75,.87,7],[2.49,-.36,3],[2.76,.42,5]];
 for(const [cx,cz,count] of groups){
  for(let j=0;j<count;j++){
   const x=cx+(rand()-.5)*.47,z=cz+(rand()-.5)*.31;
   let best=Infinity,k=0;
   for(let i=0;i<roots.count;i+=10){
    const d=(x-roots.getX(i))**2+(z-roots.getZ(i))**2;
    if(d<best){best=d;k=i}
   }
   if(best>.016)continue;
   const root=[roots.getX(k),roots.getY(k),roots.getZ(k)];
   const height=.107+.107*rand(),lean=(rand()-.5)*.12,r=.012+.013*rand();
   const birth=.23+.21*rand(),tilt=.22+.54*rand(),warm=rand();
   function vertex(t,dx,dy,dz,petal){
    verts.push(...root,lean,height,birth,t,dx,dy,dz,petal,warm);
    return verts.length/12-1;
   }
   for(let l=0;l<=4;l++){
    const i=vertex(l/4,-.00155,0,0,0);vertex(l/4,.00155,0,0,0);
    if(l)indices.push(i-2,i-1,i,i,i-1,i+1);
   }
   for(let m=0;m<6;m++){
    const a=m*Math.PI/3+warm*4,s=Math.sin(a),c=Math.cos(a);
    const length=r*(.8+.25*rand());
    for(let l=0;l<=4;l++){
     const u=l/4,w=length*(.045+.30*Math.sin(u*2.89));
     const i=verts.length/12;
     for(const sign of [-1,1]){
      const q=length*u*s+w*sign*c;
      vertex(1,length*u*c-w*sign*s,.27*length*u*u-tilt*q,q,l===0?1:2);
     }
     if(l)indices.push(i-2,i-1,i,i,i-1,i+1);
    }
   }
  }
 }
 const geo=new T.BufferGeometry(),buf=new T.InterleavedBuffer(new Float32Array(verts),12);
 for(const [i,name] of ['position','stem','shape','flower'].entries())
  geo.setAttribute(name,new T.InterleavedBufferAttribute(buf,3,i*3));
 geo.setIndex(indices);
 const mesh=new T.Mesh(geo,new T.ShaderMaterial({uniforms,side:T.DoubleSide,
  vertexShader:`
   ${lighting}
   uniform float life,wind,clock;
   attribute vec3 stem,shape,flower;
   varying vec3 rgb;
   void main(){
    float t=shape.x;
    float f=smoothstep(stem.z,stem.z+.226,life);
    float bloom=smoothstep(stem.z+.214,stem.z+.365,life);
    float bend=.006*sin(clock*1.55+position.x*4.1+position.z*2.4)-.021*wind;
    vec3 p=position+vec3((stem.x+bend)*t*t*f,stem.y*t*f,0.);
    p+=vec3(shape.yz,flower.x)*(flower.y<.5?f:bloom);
    vec3 cream=mix(vec3(1.,.97,.83),vec3(.99,.82,.52),flower.z*.76);
    rgb=flower.y<.5?vec3(.29,.39,.12)*(.58+.56*t):mix(vec3(.84,.49,.10),cream,flower.y-1.);
    rgb*=.72+.27*sunlight(position.xz+vec2(.24,-.13)*stem.y);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:'varying vec3 rgb;void main(){gl_FragColor=vec4(rgb,1.);}'
 }));
 mesh.frustumCulled=false;mesh.name='林间小花';return mesh;
}

export function createForeground(renderer,terrain,camera,base,air){
 const state=new BankState(),scene=new T.Scene();
 const uniforms={life:{value:0},wind:{value:0},clock:{value:0}};
 const ground=terrain.getObjectByName('Ground');
 const depth=new T.Mesh(ground.geometry,earth(uniforms.life,base,air?.hydration));
 depth.matrixAutoUpdate=false;depth.matrix.copy(ground.matrixWorld);depth.renderOrder=-1;scene.add(depth);
 function add(geo,albedo,mask){
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,
   defines:albedo?{CARD:1}:{},uniforms:{...uniforms,albedo:{value:albedo},mask:{value:mask}}}));
  mesh.frustumCulled=false;scene.add(mesh);
 }
 const grass=meadow(blades,rim);
 add(grass);
 scene.add(wildflowers(grass,uniforms));
 for(const [data,color,mask] of cards)add(geometry(data),color,mask);
 const patch=new T.WebGLRenderTarget(2944,460,{samples:4});
 patch.viewport.set(0,0,2944,1648);
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  transparent:true,premultipliedAlpha:true,depthWrite:false,depthTest:false,uniforms:{pic:{value:patch.texture},...air?.uniforms},
  vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:air?.foreground??'varying vec2 st;uniform sampler2D pic;void main(){gl_FragColor=texture2D(pic,st);}'
 }));
 quad.frustumCulled=false;
 air?.prime?.(scene,"meadow");air?.prime?.(quad,"screen");
 const color=new T.Color(),viewport=new T.Vector4(),scissor=new T.Vector4();
 return (x,revision,empty)=>{
  state.step(x,revision);
  const patchClock=air?.frame?.grass;
  if(empty||state.life<.04){patchClock?.invalidate();return}
  uniforms.life.value=state.life;uniforms.wind.value=state.wind;uniforms.clock.value=state.time;
  renderer.getViewport(viewport);renderer.getScissor(scissor);renderer.getClearColor(color);
  const alpha=renderer.getClearAlpha(),test=renderer.getScissorTest();
  // Only the offscreen geometry can be reused. Composite fresh light every frame.
  if(!patchClock||patchClock.refresh(state.time,revision,patchClock.period)){
   renderer.setRenderTarget(patch);renderer.setClearColor(0,0);renderer.clear();
   if(air?.breeze)air.breeze.draw(scene,camera,patch.width,patch.height);
   else renderer.render(scene,camera);
   renderer.setRenderTarget(null);
   renderer.setClearColor(color,alpha);
  }
  renderer.setScissorTest(false);
  renderer.setViewport(0,0,patch.width,patch.height);renderer.render(quad,camera);
  renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(test);
 };
}
