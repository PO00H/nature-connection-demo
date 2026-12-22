import * as T from 'three';
import {Climate} from './climate.mjs';

const val=value=>({value});
export const linen=val(0);
const lightSpace=`
 vec3 sunUV(vec3 p){
  return vec3((p.x-.68*p.y+16.)/120.+.5,(p.z+.135*p.y+45.)/113.+.5,(68.-p.y)/80.);
 }
`;
const fields=`
 uniform sampler2D fleckMap;
 uniform vec4 day,flow;
 float patchAt(vec2 p){
  return texture2D(fleckMap,p/256.).r;
 }
 float cloud(vec2 p){
  return .57*patchAt(p)+.28*patchAt(p*2.41+4.7)+.15*patchAt(p*5.4-7.1);
 }
 float sunbreak(vec2 q){
  return smoothstep(.24,.76,cloud(q+vec2(.025*flow.x,.21*flow.y)));
 }
`;
// Capture only the data needed by the locked camera. Reuse the base target
// before V014's original colour pass. No second copy of the static meshes.
function bake(renderer,scene,base,camera,maps){
 const light=new T.WebGLRenderTarget(1536,1536);
 light.depthTexture=new T.DepthTexture(1536,1536,T.UnsignedIntType);
 const surfaces=new T.Scene(),casters=new T.Scene();
 const shadow=new T.ShaderMaterial({
  vertexShader:lightSpace+`void main(){gl_Position=vec4(2.*sunUV((modelMatrix*vec4(position,1.)).xyz)-1.,1.);}`,
  fragmentShader:'void main(){gl_FragColor=vec4(0.);}',colorWrite:false,side:T.DoubleSide
 });
 const kinds={Elder:1,Twigs:2,Rocks:3,Gravel:4,Ground:5,Lake:6,Cliffs:7};
 function add(target,obj,material){
  const m=new T.Mesh(obj.geometry,material);
  m.matrixAutoUpdate=false;m.matrix.copy(obj.matrixWorld);m.frustumCulled=false;
  target.add(m);
 }
 scene.updateMatrixWorld(true);
 scene.traverse(obj=>{
  const kind=kinds[obj.name];
  if(!obj.isMesh||!kind)return;
  if(kind<=5)add(casters,obj,shadow);
  add(surfaces,obj,new T.ShaderMaterial({
   uniforms:{kind:val(kind),nMap:val(maps[0]),aoMap:val(maps[1]),sunMap:val(light.depthTexture)},
   side:T.DoubleSide,
   vertexShader:`varying vec3 p,n;
    void main(){
     p=(modelMatrix*vec4(position,1.)).xyz;n=mat3(modelMatrix)*normal;
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
   fragmentShader:lightSpace+`
    varying vec3 p,n;uniform sampler2D nMap,aoMap,sunMap;uniform float kind;
    void main(){
     vec2 uv=gl_FragCoord.xy/vec2(2944.,1648.);
     vec3 a=normalize(n),b=texture2D(nMap,uv).xyz*2.-1.;
     b=vec3(b.x,b.z,-b.y);
     if(dot(a,b)>.16&&length(b)>.58)a=normalize(mix(a,b,.74));
     vec3 q=sunUV(p);
     float vis=0.;
     for(int i=0;i<4;i++){
      vec2 o=vec2(float(i%2)-.5,float(i/2)-.5);
      vis+=.25*smoothstep(-.002,.0015,texture2D(sunMap,q.xy+o/1536.).r-q.z+.002);
     }
     float facing=max(0.,dot(a,normalize(vec3(.68,1.,-.135))));
     float bounce=clamp(a.y*.48+.52,0.,1.)*texture2D(aoMap,uv).r;
     gl_FragColor=vec4(facing*(.22+.78*vis),bounce,kind/8.,min(.996,(4.8-p.z)/150.));
    }`
  }));
 });
 renderer.setRenderTarget(light);renderer.clear();renderer.render(casters,camera);
 renderer.setRenderTarget(base);renderer.setClearColor(0x000000,1);renderer.clear();renderer.render(surfaces,camera);
 const info=new T.FramebufferTexture(base.width,base.height);
 info.minFilter=info.magFilter=T.NearestFilter;
 renderer.copyFramebufferToTexture(info,new T.Vector2(0,0));
 renderer.clear();renderer.setRenderTarget(null);
 shadow.dispose();surfaces.children.forEach(m=>m.material.dispose());
 return {info,light};
}

// Integrate low valley mist and sunlight along a finite eye ray. The nearest
// original surface terminates the ray; the sun depth map cuts the light shafts.
const volume=fields+lightSpace+`
 varying vec2 uv0;
 uniform sampler2D geometryMap,sunMap;
 void main(){
  vec2 uv=uv0;
  vec3 dir=vec3((uv.x-.5)*1.4634,(uv.y-.409)*.8192,-1.);
  float z=min(111.,texture2D(geometryMap,uv).a*150.);
  float ds=z/20.;
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  float trans=1.,rays=0.,low=0.;
  float damp=1.-.64*day.x;
  for(int i=0;i<20;i++){
   float t=(float(i)+.29+.4*jitter)*ds;
   vec3 p=vec3(0.,1.07,4.8)+dir*t;
   vec3 q=sunUV(p);
   float sun=smoothstep(-.001,.004,texture2D(sunMap,q.xy).r-q.z);
   float clearing=exp(-.009*pow(abs(q.x*120.-65.),2.))+.48*exp(-.014*pow(abs(q.x*120.-34.),2.));
   // A narrower opening on the sunward side of the crown.
   float slot=q.x*120.-81.+.22*flow.y;
   float shaft=max(0.,1.-abs(slot)*.284);
   clearing+=shaft*shaft*1.97+.44*max(0.,1.-abs(slot-5.6)*.52);
   float pattern=patchAt(vec2(q.x*69.,q.y*19.)+vec2(flow.x*.014,flow.y*.13));
   float shafts=clearing*(.29+.71*smoothstep(.33,.73,pattern));
   float eddy=patchAt(vec2(p.x*.29,p.z*.126-flow.w)+vec2(.11*flow.x,.52*flow.y));
   float floorFog=exp(-abs(p.y-.43)*.84)*smoothstep(3.,15.,t)*(.29+1.22*eddy);
   float density=.0011+.0045*smoothstep(32.,95.,t)+floorFog*(.015*damp+.004*flow.y);
   float layer=1.-exp(-density*ds);
   rays+=trans*sun*shafts*layer;
   low+=trans*floorFog*layer;
   trans*=1.-layer;
  }
  gl_FragColor=vec4(1.-trans,min(1.,rays*5.),min(1.,low*2.),z/111.);
 }`;
const grade=style=>fields+`
 ${style.header||''}
 uniform sampler2D geometryMap,airMap;
 float sq(float x){return x*x;}
 float luma(vec3 c){return dot(c,vec3(.24,.66,.10));}
 vec3 woodland(vec3 c,vec2 uv){
  if(day.w<.5)return c;
  vec4 m=texture2D(geometryMap,uv);
  float z=m.w*150.,id=floor(m.z*8.+.5);
  vec4 air=texture2D(airMap,uv);
  float bank=day.x,wood=day.y,sky=day.z;
  float top=smoothstep(.2,.62,uv.y);
  float green=smoothstep(.008,.063,c.g-max(c.b,c.r*.90));
  float red=smoothstep(.05,.19,c.r-1.34*c.g);
  float plant=max(green,red);

  vec2 p=vec2(uv.x*16.,uv.y*10.);
  float sun=sunbreak(p+vec2(-.25*p.y,.11*p.x));
  float windowLight=exp(-sq((uv.x-.47-.23*(uv.y-.4))*3.2));
  float pool=(.38+.62*windowLight)*(.36+.84*sun);
  float lum=luma(c);
  float give=flow.z;
  float openAir=sky+.13*give*(1.-sky);
  // Cool, low-saturation dry earth. Keep local colour in the first shoots.
  vec3 dry=mix(vec3(lum),c,.72)*vec3(.75,.86,.984);
  vec3 lit=c;
  if(id==1.||id==2.){
   float catches=pow(m.x,1.5)*(.46+1.01*sun);
   float grain=smoothstep(.018,.31,lum);
   float key=(.23+.77*windowLight)*(.13+.77*grain+.28*m.y);
   lit=c*vec3(1.18,1.13,1.04)+key*vec3(.158,.14,.108);
   lit+=vec3(.394,.364,.312)*catches*(.15+.93*grain);
   lit+=vec3(.033,.056,.008)*m.y*(1.-smoothstep(.07,.32,lum));
   // The crown closes over the lower bole; scattered gaps catch the ridges.
   float foot=1.-smoothstep(.39,.66,uv.y);
   float canopy=cloud(p*.78+vec2(3.2-.19*p.y,.08*flow.y));
   float gap=smoothstep(.37,.65,canopy+.18*m.x);
   lit*=.78+.27*gap-.32*foot*(1.-gap);
   lit=mix(dry,lit,wood);
  }else if(id>=3.&&id<=5.){
   float wet=smoothstep(.24,.7,cloud(p*1.73+vec2(-1.9,3.6)));
   float patches=smoothstep(.45,.69,cloud(p*2.46+4.1)+.17*(m.y-.38));
   float moss=patches*smoothstep(.08,.46,m.y)*(.95-.72*plant);
   float sheen=m.x*m.x*wet;
   lit=c*(.88+.46*pool)*vec3(1.11,1.12,.93);
   lit+=vec3(.25,.243,.166)*m.x*(.21+.79*sun)*(.67+lum);
   lit+=vec3(.15,.18,.174)*sheen;
   lit=mix(lit,lit*vec3(.88,1.06,.69)+vec3(.126,.145,.054)*(.48+m.x+lum),moss*.91);
   lit=mix(dry,lit,bank);
  }else{
   lit=mix(dry,c*vec3(1.01,1.09,1.14)+vec3(.023,.043,.061)*windowLight,openAir);
  }
  // Vegetation may be in front of the original dry surface.
  float growth=mix(bank,wood,top);
  vec3 foliage=c*mix(vec3(.92,1.,.97),vec3(1.06,1.04,.94),growth);
  foliage*=.77+.085*growth+pool*(.24+.22*growth);
  foliage+=vec3(.14,.13,.038)*pow(sun,2.)*green*growth*(lum+.18);
  foliage+=vec3(.17,.045,.018)*red*growth;
  // Keep an irregular area of shade between the waist silhouette and the far roots.
  float hollow=exp(-sq((uv.x-.49)*5.4)-sq((uv.y-.38)*10.4));
  foliage*=1.-.52*growth*hollow*(1.-.61*smoothstep(.58,.86,sun));
  foliage=mix(foliage,vec3(luma(foliage)),green*growth*.125);
  lit=mix(lit,foliage,plant);
  float distanceFade=smoothstep(43.,97.,z)*(1.-plant);
  float haze=air.r*(.44+.42*distanceFade)*(1.-.61*plant);
  vec3 fog=mix(vec3(.19,.274,.349),vec3(.4,.586,.811),sky);
  lit=mix(lit,fog,haze);
  float deep=distanceFade*sky*(1.-plant);
  lit*=1.-deep*(.14+.12*cloud(p*.66+4.7));
  lit+=vec3(.132,.176,.201)*air.b*(1.-.72*bank+.32*flow.y);
  vec3 beam=mix(vec3(.119,.182,.241),vec3(.266,.277,.282),sky);
  lit+=beam*air.g*(.43+.59*sky+.19*give)*(1.-.72*plant);
  float rim=smoothstep(.32,.6,abs(uv.x-.5));
  float shade=smoothstep(.43,.73,lum);
  lit*=1.-.22*rim;
  ${style.ground||''}
  return lit/(1.+max(vec3(0.),lit-.7)*(.67+.25*shade));
 }
 vec3 lakeLight(vec3 c,vec2 uv,float depth,float pathLen,float chop,float glint,float field,float shaft){
  if(day.w<.5)return c;
  float water=day.x,shore=1.-smoothstep(4.,16.,depth);
  float gladeSun=sunbreak(vec2(uv.x*11.,uv.y*28.+.35*field));
  float wave=exp(-sq((uv.x-.5)*3.7));
  float key=(.26+.74*gladeSun)*(.41+.59*wave);
  float lift=(.55+.65*shore)*(.91+.17*flow.z);
  vec3 jade=c*vec3(.94,1.061,.93);
  jade+=vec3(.054,.127,.08)*key*lift;
  jade+=vec3(.048,.075,.043)*exp(-pathLen*.78)*(.63+.65*chop);
  jade+=vec3(.71,.69,.44)*glint*glint*(.32*shaft+.22*key);
  vec3 lake=mix(c*vec3(.66,.78,.91),jade,water);
  float veil=(.021+.041*(1.-water)+.044*flow.y)*smoothstep(5.,19.,depth);
  ${style.water||''}
  return lake+vec3(.74,.88,.97)*veil*(.23+field);
 }`;
const foreground=style=>fields+`
 ${style.header||''}
 varying vec2 st;uniform sampler2D pic;
 void main(){
  vec4 c=texture2D(pic,st);
  if(day.w<.5||c.a<.005){gl_FragColor=c;return;}
  float sun=sunbreak(st*vec2(10.,3.1)+vec2(-.22*st.y,1.7));
  float center=exp(-15.*(st.x-.51)*(st.x-.51));
  float edge=smoothstep(.31,.5,abs(st.x-.5));
  float key=(.23+.84*sun)*(.84+.35*center);
  float light=day.x*(.92+.08*flow.z);
  vec3 fresh=c.rgb*vec3(1.075,.96,.83)*(.59+.56*key);
  fresh+=vec3(.052,.043,.021)*c.a*key*key;
  fresh=mix(fresh,vec3(dot(fresh,vec3(.24,.66,.10))),.17);
  vec3 outRgb=mix(c.rgb*vec3(.71,.8,.92),fresh,light);
  ${style.lawn||''}
  gl_FragColor=vec4(outRgb*(1.-.35*edge),c.a);
 }`;
export function setup(renderer,scene,base,camera,maps,style={}){
 const {info,light}=bake(renderer,scene,base,camera,maps);
 const air=new T.WebGLRenderTarget(736,412,{depthBuffer:false});
 let seed=51834;
 const noise=Uint8Array.from({length:65536},()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)>>>24);
 const tex=new T.DataTexture(noise,256,256,T.RedFormat);
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;
 const u={geometryMap:val(info),fleckMap:val(tex),sunMap:val(light.depthTexture),
  day:val(new T.Vector4(0,0,0,1)),flow:val(new T.Vector4(0,0,0,0))};
 const mist=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:u,vertexShader:'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:volume,depthWrite:false,depthTest:false
 }));
 mist.frustumCulled=false;
 const climate=new Climate(),button=document.getElementById('compareAir');
 let on=true,dirty=true,painted=-1,hidden=false;
 if(!style.header)button.onclick=()=>{
  on=!on;dirty=true;
  button.textContent=on?'对比 11':'切回 V020c';
  button.setAttribute('aria-pressed',String(!on));
  document.getElementById('sample').textContent=on?'V020c · 林间初晴':'V020b · 叶影 11';
 };
 function paint(){
  renderer.setRenderTarget(air);renderer.render(mist,camera);renderer.setRenderTarget(null);
 }
 paint();
 return {
  uniforms:{...u,airMap:val(air.texture)},climate,foreground:foreground(style),
  shader:source=>grade(style)+source
   .replace('vec4(bg.rgb,1.)','vec4(woodland(bg.rgb,uv),1.)')
   .replace('vec4(col,1.)','vec4(lakeLight(col,uv,depth,pathLen,chop,glint,field,shaft),1.)'),
  update(x,revision,empty){
   const prev=climate.time;
   // Clean view hides the effect. Resume with the exact same stored light.
   if(empty!==hidden){hidden=empty;dirty=true}
   if(!empty)climate.update(x,revision,false);
   const {time,bank,wood,sky,draw,give,drift}=climate;
   const update=dirty||time<painted||time-painted>=(style.fogInterval?.value??.09)||(time===prev&&time!==painted);
   if(!update)return false;
   const redraw=dirty||on;
   dirty=false;painted=time;
   if(empty)u.day.value.set(0,0,0,on?1:0);
   else u.day.value.set(bank,wood,sky,on?1:0);
   if(empty)u.flow.value.set(0,0,0,0);
   else u.flow.value.set(time,draw,give,drift);
   linen.value=on&&!empty?bank*.72+wood*.28:0;
   if(on)paint();
   return redraw;
  }
 };
}
