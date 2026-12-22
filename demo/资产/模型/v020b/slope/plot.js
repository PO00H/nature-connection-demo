import * as T from 'three';
import {BankState} from '../../v016/growth.js';
import {lakeSurface as original} from '../water.js?rev=13';
import {planting} from './plants.js?rev=11';
async function floats(name){
 const r=await fetch(new URL(name,import.meta.url));
 if(!r.ok)throw Error('无法读取岸坡样区 '+name);
 return new Float32Array(await r.arrayBuffer());
}
const params=new URL(import.meta.url).searchParams;
const glade=params.has("glade");
const version=glade?params.get('moss'):null;
const dense=version==='11';
const crown=dense?await import('./canopy.js?rev=4&crown=11'):version==='10'?await import('./canopy.js?rev=3&crown=10'):version==='9'?await import('./canopy.js?rev=1'):null;
const flowers=(version==='8'||crown)?await import('./flowers.js?rev=2'):null;
const bothBanks=version==='7'||Boolean(flowers);
const grove=(version==='6'||bothBanks)?await import('./understory.js?rev=3'):null;
const coast=grove||version==='5'?await import('./shore-moss.js?rev=2'):null;
const moss=coast||version==='4'?await import('./branch-moss.js?rev=3'):
 version==='3'?await import('./root-moss-03.js?rev=2'):
 version==='2'?await import('./root-moss-02.js?rev=1'):
 version==='1'?await import('./root-moss.js?rev=2'):null;
const mist=glade||params.get("mist")==="1";
const middle=mist||params.get('middle')==='1';
const right=middle||params.get('right')==='1';
const edge=right||params.get('edge')==='1';
const [sites,blades,earth,extra,rim,continuation,fill,meadow,margin,focus]=await Promise.all([floats('roots.bin'),floats('../foreground/blades.bin'),
 new T.TextureLoader().loadAsync(new URL('../foreground/soil/brown_mud_03_diff_1k.jpg',import.meta.url).href),
 edge?floats('edge.bin'):null,right?floats('right.bin'):null,middle?floats('middle.bin'):null,
 mist?floats('infill.bin'):null,mist?import('./meadow.js?rev=3'):null,mist?floats('margin.bin?rev=2'):null,glade?floats('focus.bin'):null]);
earth.wrapS=earth.wrapT=T.RepeatWrapping;

// Cache only the colour rectangle. Neither pass writes depth, so the original
// terrain, gravel and boulders still occlude the plot on every update.
function rectangle(renderer,target,camera,rect,uniforms,exclude=null){
 const [x,y,w,h]=rect;
 const cache=new T.FramebufferTexture(w,h);
 renderer.setRenderTarget(target);
 renderer.copyFramebufferToTexture(cache,new T.Vector2(x,y));
 renderer.setRenderTarget(null);
 const restore=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{pic:{value:cache}},depthWrite:false,depthTest:false,
  vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 st;uniform sampler2D pic;void main(){
    ${dense&&rect===crown.box?`if(gl_FragCoord.y<1210. || (gl_FragCoord.y<1256. && gl_FragCoord.x>1490. && gl_FragCoord.x<2010.))discard;`:''}
    ${exclude?`if(gl_FragCoord.y>${exclude[1]}. && gl_FragCoord.x>${exclude[0]}. && gl_FragCoord.x<${exclude[0]+exclude[2]}.)discard;`:''}
    gl_FragColor=texture2D(pic,st);}`
 }));
 restore.frustumCulled=false;
 const vp=new T.Vector4(),sc=new T.Vector4();
 return scene=>{
  const test=renderer.getScissorTest();renderer.getViewport(vp);renderer.getScissor(sc);
  renderer.setRenderTarget(target);
  renderer.setScissor(x,y,w,h);renderer.setScissorTest(true);renderer.setViewport(x,y,w,h);
  renderer.render(restore,camera);
  if(scene){
   uniforms.cached.value=cache;uniforms.box.value.set(x,y,w,h);
   renderer.setViewport(0,0,target.width,target.height);
   if(uniforms.zoneMotion)uniforms.zoneMotion.draw(scene,camera,target.width);
   else renderer.render(scene,camera);
  }
  renderer.setRenderTarget(null);renderer.setViewport(vp);renderer.setScissor(sc);renderer.setScissorTest(test);
 };
}
function createPlot(renderer,terrain,base,camera,mirror,mc,prime){
 const scene=new T.Scene(),state=new BankState();
 const uniforms={life:{value:0},clock:{value:0},wind:{value:0},cached:{value:null},box:{value:new T.Vector4()},soil:{value:earth}};
 const motion=prime?.breeze;
 if(motion)uniforms.zoneMotion=motion;
 const tree=terrain.getObjectByName('Elder');
 const extension=moss?.rootAndBranch?.(tree,uniforms,terrain,!coast);
 const patch=extension?.root??moss?.rootPatch(tree,uniforms,terrain);
 // Keep the two refresh windows disjoint even when the elder stops growing.
 // Branch tips end at x=1988. The outer red fan can reach x=2023.
 const upper=extension?.box.slice();
 if(bothBanks)upper[2]=2010-upper[0];
 const high=extension&&rectangle(renderer,base,camera,upper,uniforms);
 if(extension)scene.add(extension.reflection);
 if(patch)scene.add(patch);
 coast?.shore(scene,uniforms,patch,!grove);
 grove?.understory(scene,uniforms,patch,bothBanks,!flowers);
 const land=rectangle(renderer,base,camera,coast?[0,310,2944,grove?900:720]:mist?[0,310,2944,596]:middle?[0,365,2944,541]:[700,428,right?2040:edge?806:714,455],uniforms,coast?upper:null);
 const water=rectangle(renderer,mirror,mc,middle?[0,160,2048,crown?390:362]:[478,175,right?1430:edge?578:518,180],uniforms);
 for(const name of (mist?['Ground','Rocks','Gravel']:['Ground','Rocks'])){
  const source=terrain.getObjectByName(name);
  const material=new T.ShaderMaterial({uniforms,defines:{GRAVEL:name==='Gravel',ROCK:name==='Rocks',EDGE:edge,RIGHT_BANK:right,MIDDLE:middle,MIST:mist,GLADE:glade},
   side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetUnits:-1,polygonOffsetFactor:-.2,
   vertexShader:`varying vec3 world,n;
    void main(){world=(modelMatrix*vec4(position,1.)).xyz;n=mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 world,n;uniform float life;uniform vec4 box;uniform sampler2D cached,soil;
   ${coast?.shader??''}
   #ifdef MIST
    uniform sampler2D contact;
    uniform float clock;
    ${meadow?.bankLight??''}
   #endif
   void main(){
    vec2 p=world.xz;
    float r=length((p-vec2(-3.21,-12.92))/vec2(2.12,2.69));
    #ifdef EDGE
     float t=clamp((p.x+2.07)/1.78,0.,1.);
     float bank=12.58+.38*sin(4.*p.x)-.23*t;
     float along=abs(p.x+1.36)/1.20;
     float across=abs(-p.y-bank)/(.54+1.21*(1.-t));
     r=min(r,length(vec2(along*along,across))*.94);
    #endif
    #ifdef RIGHT_BANK
     // Project the world point into the original view even in the reflection pass.
     vec2 q=vec2(1472.,974.14)+2011.73*vec2(world.x,1.07-world.y)/(4.8-world.z);
     if(p.x>0.){
      #ifndef MIDDLE
      if(q.x<2140.||q.x>2715.||p.y> -7.5||p.y< -13.8)discard;
      #endif
      vec2 a=q-vec2(2328.,1129.),b=q-vec2(2444.,1094.),d=q-vec2(2553.,1038.);
      a.y+=.16*a.x;b.y+=.16*b.x;d.y+=.16*d.x;
      r=min(length(a/vec2(121.,41.)),min(length(b/vec2(127.,39.)),length(d/vec2(128.,63.))));
      r=min(r,length((q-vec2(2234.,1149.))/vec2(95.,34.)));
      r=min(r,length((q-vec2(2433.,1122.))/vec2(54.,48.)));
      r=min(r,length((q-vec2(2540.,1093.))/vec2(48.,55.)));
     }
    #endif
    #ifdef MIDDLE
     if(p.y> -3.8||world.y<-.3505)discard;
     if(p.y< -28.5||q.y<773.){
      ${coast?`
       if(!shores || (q.x>978. && q.x<2100.))discard;
       vec3 stone=texture2D(cached,(gl_FragCoord.xy-box.xy)/box.zw).rgb;
       gl_FragColor=vec4(weather(stone,stone,q,world,max(0.,normalize(n).y),life),1.);
       return;`:'discard;'}
     }
     float apron=smoothstep(774.,881.,q.y)*(1.-smoothstep(24.,28.5,-p.y));
     // Keep the original glowing rock independent of the new shelf.
     apron*=smoothstep(.74,1.16,length((q-vec2(2060.,1068.))/vec2(166.,109.)));
     float added=apron*smoothstep(.015,.62,normalize(n).y);
     r=min(r,1.09-.78*added);
    #else
     if(r>1.1||world.y<-.341)discard;
    #endif
    vec3 old=texture2D(cached,(gl_FragCoord.xy-box.xy)/box.zw).rgb;
    #ifdef GRAVEL
     gl_FragColor=vec4(mix(old,haze(old,world),apron*${glade?'.23':'1.'}),1.);
     return;
    #endif
    vec3 mud=texture2D(soil,p/1.3).rgb;
    float up=max(0.,normalize(n).y);
    float shade=.5+.24*sin(p.x*6.-p.y*3.)+.19*cos(p.y*9.+p.x*4.)+.07*sin(41.*p.y+32.*p.x);
    float edge=1.-smoothstep(.74,1.09,r+.17*(shade-.5));
    #ifdef EDGE
     if(p.x<0.)edge*=1.-smoothstep(-.95,-.30,p.x+.13*(shade-.5));
    #endif
    #ifdef RIGHT_BANK
     if(p.x>0.){
      float fleck=texture2D(soil,p*.72).r;
      float distanceToEdge=r+.42*(.5-shade)+.48*(.38-fleck);
      edge=(1.-smoothstep(.38,1.1,distanceToEdge))*smoothstep(2140.,2220.,q.x);
     }
    #endif
    #ifdef MIDDLE
     float pockets=.5+.25*sin(2.21*p.x+1.73*p.y)+.15*cos(4.3*p.y-3.2*p.x)+.1*sin(7.4*p.x);
     edge=max(edge,added*(.55+.38*pockets));
    #endif
    float age=life-.115*r+.10*(shade-.5);
    vec3 c=old;
    #ifndef ROCK
     vec3 damp=mud*mix(vec3(1.08,.97,.81),vec3(.69,.55,.415),smoothstep(.17,.5,age));
     c=mix(old,damp*(.61+.42*up),.76*smoothstep(.025,.32,age));
    #endif
    float grain=texture2D(soil,p*2.).r;
    float colony=shade*.36+grain*.49+up*.29+.41*min(age,.72);
    #ifdef RIGHT_BANK
     if(p.x>0.)colony-=.084;
    #endif
    c=mix(c,vec3(.25,.345,.13)*(.55+.69*grain)*(.52+.48*up),
          smoothstep(.75,.88,colony)*smoothstep(.06,.24,age));
    #ifdef MIDDLE
     #ifdef ROCK
      // Keep the original veins and shaded facets visible through broken moss patches.
      vec2 ridge=vec2(p.x+.41*p.y,world.y-.55*p.y);
      float detail=texture2D(soil,ridge*1.75).g;
      float filaments=texture2D(soil,ridge*.52).r;
      float fringe=smoothstep(.36,.66,.25*shade+.54*filaments+.43*detail+.12*up);
      edge*=fringe*.81*smoothstep(.12,.73,up);
      c*=.74+1.8*old;
     #endif
     edge*=smoothstep(.02,.17,life);
     float farBank=smoothstep(13.8,26.,-p.y);
     float diffuse=clamp(dot(old,vec3(.28,.6,.12))*3.2,.34,.96);
     c=mix(c,mix(c*(.55+.46*diffuse),vec3(.125,.164,.19),.47*farBank),added);
    #endif
    #ifdef MIST
     float roots=texture2D(contact,vec2(p.x+16.,-p.y)/32.).r;
     float lit=glade(world);
     float grip=roots*smoothstep(.10,.51,life)*smoothstep(.29,.78,up);
     vec3 moss=mix(vec3(.142,.204,.138),vec3(.369,.429,.221),lit)*(.7+.83*grain);
     float mossiness=smoothstep(.61,.93,colony+.19*roots+.09*grain);
     #ifdef ROCK
      mossiness*=smoothstep(.06,.65,up)*fringe;
      moss*=clamp(.56+2.8*old,.6,1.3);
     #else
      mossiness=max(mossiness,.79*grip);
     #endif
     c=mix(c,moss,mossiness*smoothstep(.08,.42,age)*.84);
     c*=1.-.32*grip;
     float wetLine=smoothstep(-.34,-.19,world.y+.042*(grain-.45));
     vec3 mudRim=mix(vec3(.119,.119,.088),vec3(.265,.251,.183),clamp(grain+.28*shade,0.,1.));
     vec3 ground=mix(old,c,max(edge,.86*grip)*mix(.19,1.,wetLine));
     #ifndef ROCK
      ground=mix(ground,mudRim*(.85+.36*lit),(.81-.31*grip)*(1.-wetLine)*smoothstep(.02,.25,life));
     #endif
     #ifdef GLADE
      // Preserve the brown substrate between discrete, slope-following moss colonies.
      float moisture=smoothstep(.03,.36,age);
      vec3 humus=mud*vec3(.76,.58,.425)*(.54+.38*lit+.35*grain);
      vec3 tuft=mix(vec3(.101,.145,.058),vec3(.32,.385,.145),lit)*(.7+.73*grain);
      float mat=smoothstep(.69,.9,.34*shade+.34*grain+.20*pockets+.16*roots+.105*up);
      #ifdef ROCK
       ground=mix(old,tuft*(.48+2.33*old),moisture*fringe*mat*smoothstep(.19,.81,up)*apron);
      #else
       vec3 baseSoil=mix(humus*.77,humus,wetLine);
       vec3 understory=mix(baseSoil,tuft,mat*smoothstep(.14,.47,age)*.92);
       ground=mix(old,understory*(1.-.27*grip),moisture*apron*.93);
      #endif
      ${coast?'ground=weather(ground,old,q,world,up,life);':''}
      gl_FragColor=vec4(mix(ground,haze(ground,world),.23*apron),1.);
     #else
      gl_FragColor=vec4(mix(ground,haze(ground,world),apron),1.);
     #endif
    #else
     gl_FragColor=vec4(mix(old,c,edge),1.);
    #endif
   }`
  });
  const surface=new T.Mesh(source.geometry,material);
  surface.matrixAutoUpdate=false;surface.matrix.copy(source.matrixWorld);scene.add(surface);
 }
 // Append the new seed batch so the established grass keeps its exact variations.
 const batches=[sites,extra,rim,continuation,fill,margin,focus].filter(Boolean);
 const boundary=sites.length+(extra?.length??0)+(rim?.length??0);
 const rows=new Float32Array(batches.reduce((n,b)=>n+b.length,0));
 let offset=0;
 for(const batch of batches){rows.set(batch,offset);offset+=batch.length}
 if(fill){
  const tex=new T.DataTexture(meadow.contactMap(rows),1024,1024,T.RedFormat);
  tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
  uniforms.contact={value:tex};
 }
 scene.add(planting(rows,blades,uniforms,boundary,meadow?.bankLight,glade));
 flowers?.bloom(scene,rows,uniforms,patch,meadow.bankLight,!crown);
 const foliage=crown?.canopy(terrain,uniforms,patch,scene,rectangle(renderer,base,camera,crown.box,uniforms),renderer,prime);
 prime?.(scene);
 let drawn=false,last=-1,rev,lastTime=-1,skipped=-1,paintedCut=-1;
 return (x,revision,empty)=>{
  state.step(x,revision);
  const active=!empty&&state.life>.02;
  if(!active&&!drawn)return;
  if(patch?.userData.dirty){lastTime=last=-1;patch.userData.dirty=false;}
  if(motion&&paintedCut!==motion.pixel){paintedCut=motion.pixel;lastTime=last=-1;skipped=-1}
  if(middle&&active&&drawn&&revision===rev&&state.time===lastTime&&!foliage?.pending)return;
  // On 11 the leaf shadows cross the branch and distant bank caches.
  // Refresh them together, including one final pass when breathing pauses.
  if(dense&&active&&drawn&&rev===revision&&state.time>lastTime&&state.time-lastTime<(motion?.interval??.055)&&skipped!==state.time){
   skipped=state.time;return;
  }
  skipped=-1;lastTime=state.time;
  uniforms.life.value=state.life;uniforms.wind.value=state.wind;uniforms.clock.value=state.time;
  if(extension)extension.reflection.visible=false;
  land(active?scene:null);
  const changed=extension?.update(active,high,dense);
  const newLeaves=foliage?.update(active);
  if(active!==drawn||revision!==rev||state.time-last>=.2){
   if(foliage)foliage.mirror.visible=foliage.visible;
   water(active?scene:null);
   if(foliage)foliage.mirror.visible=false;
   last=state.time;
  }
  drawn=active;rev=revision;
  const lower=coast?[0,906,2944,changed?350:grove?304:124]:changed;
  if(dense&&newLeaves)return crown.box;
  return newLeaves?[lower,crown.box]:lower;
 };
}
export function lakeSurface(renderer,scene,camera){
 return original(renderer,scene,camera,createPlot,mist);
}
