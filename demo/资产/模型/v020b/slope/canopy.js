import * as T from 'three';
import {sprout,window09,progress} from './buds.mjs?rev=1';
import {patchGeometry} from './root-moss-03.js?rev=2';

const meta=await fetch(new URL('../../v014/scene.json',import.meta.url));
if(!meta.ok)throw Error('巨树芽点载入失败');
const anchors=(await meta.json()).anchors;

const expandedView=new URL(import.meta.url).searchParams.has('crown');
const deep=new URL(import.meta.url).searchParams.get('crown')==='11';
const generator=expandedView?await import('./crown10.mjs?rev=3'):null;
const dapple=deep?await import('./dapple11.js?rev=1'):null;
export const box=deep?[0,906,2944,742]:expandedView?[0,1256,2944,392]:window09;

const growth=`
 uniform float clock,wind,life;
 varying vec3 rgb;
 // Identical displacements for both sides of each joint, zero at dry wood.
 vec3 sway(vec3 p,float f){
  float phase=clock*1.33+.64*p.x+.42*p.z;
  float breeze=.017*sin(phase)+.008*sin(phase*1.87+.8);
  return p+f*vec3(breeze-wind*.041,.41*breeze-.012*wind,wind*.065);
 }
`;
const woody=growth+`
 attribute vec3 startAt,endAt;
 attribute vec4 times;
 attribute float radius;
 void main(){
  if(life<=times.x){gl_Position=vec4(2.,2.,2.,1.);return;}
  float advance=smoothstep(times.x,times.y,life);
  vec3 a=sway(startAt,times.z),b=sway(endAt,times.w);
  vec3 dir=normalize(b-a);
  vec3 u=normalize(cross(dir,abs(dir.y)>.94?vec3(1,0,0):vec3(0,1,0)));
  vec3 side=u*position.x+cross(dir,u)*position.z;
  float t=position.y*advance;
  vec3 p=mix(a,b,t)+side*max(.013,radius)*advance*(1.-.28*t);
  vec3 twig=mix(vec3(.092,.079,.055),vec3(.21,.274,.084),1.-smoothstep(.009,.032,radius));
  rgb=twig*(.78+.4*side.y-.21*side.x)+vec3(.017,.023,.038);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`;

const leaf=growth+`
 attribute vec3 foot,direction;
 attribute vec4 shape,cycle;
 varying vec2 st;
 varying float sun;
 void main(){
  if(life<=cycle.x){gl_Position=vec4(2.,2.,2.,1.);return;}
  float t=position.y,side=position.x;
  float seed=cycle.w;
  float age=smoothstep(cycle.x,cycle.y,life);
  float extend=smoothstep(0.,.78,age);
  float open=smoothstep(.17+.1*t,1.,age);
  vec3 base=sway(foot,cycle.z);
  vec3 axis=normalize(direction+vec3(0.,.71*(1.-extend),0.));
  vec3 right=normalize(cross(axis,vec3(0.,1.,0.)));
  vec3 up=cross(right,axis);
  float ripple=sin(clock*2.+foot.x*1.32+foot.y*.96+seed*4.);
  float roll=shape.z+(.027+.115*wind)*ripple;
  vec3 span=right*cos(roll)+up*sin(roll);
  vec3 face=up*cos(roll)-right*sin(roll);
  float len=shape.x*mix(.20,1.,extend)*smoothstep(0.,.14,age);
  float curve=mix(2.37,.36+.26*seed,open);
  // Arc-length parameterisation of the curling midrib. Leaf halves peel apart.
  vec3 spine=(axis*sin(curve*t)+face*(1.-cos(curve*t)))*len/curve;
  float fold=mix(1.38,.24+.18*seed,open);
  float width=shape.y*position.z*(.40+.60*open)*smoothstep(0.,.15,age);
  vec3 p=base+spine+width*(span*side*cos(fold)+face*abs(side)*sin(fold));
  p.y-=len*t*t*(.23+.41*seed)*extend;
  p+=len*t*t*vec3(-.079*wind,.047*ripple,.114*wind+.045*ripple*wind);
  float facing=abs(dot(face,normalize(vec3(-.53,1.,-.69))));
  float edge=1.-smoothstep(.22,.91,age);
  sun=clamp(shape.w*(.72+.32*facing)+.075*side,0.,1.);
  vec3 deep=mix(vec3(.031,.078,.053),vec3(.105,.168,.064),seed);
  vec3 green=mix(vec3(.185,.355,.088),vec3(.374,.512,.134),seed);
  vec3 backlit=vec3(.72,.773,.309);
  vec3 c=mix(deep,green,sun*sun);
  c=mix(c,backlit,smoothstep(.67,1.,sun)*(.23+.46*t));
  c=mix(c,vec3(.346,.47,.116),edge*(.22+.38*sun));
  c*=.72+.32*t+.084*side;
  c+=vec3(.075,.107,.045)*facing*sun*sun*t;
  rgb=mix(c,vec3(.195,.278,.348),.115+.065*(1.-sun));
  st=position.xy;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`;

function blade(steps){
 const g=new T.BufferGeometry(),points=[],indices=[];
 for(let i=0;i<=steps;i++){
  const t=i/steps,w=Math.pow(Math.sin(t*Math.PI),.78)*(1.17-.42*t);
  for(const side of [-1,0,1]){
   const j=points.length/3;
   points.push(side,t,w);
   if(side!==-1&&i)indices.push(j-4,j-3,j,j-4,j,j-1);
  }
 }
 g.setIndex(indices);g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 return g;
}
function batch(template,rows,attributes,uniforms,vertexShader,fragmentShader){
 const g=new T.InstancedBufferGeometry();
 g.index=template.index;g.setAttribute('position',template.attributes.position);
 for(const [k,f] of Object.entries(attributes)){
  const first=f(rows[0]),width=typeof first==='number'?1:first.length;
  const a=new Float32Array(rows.length*width);
  if(width===1){
   for(let i=0;i<rows.length;i++)a[i]=f(rows[i]);
  }else{
   for(let i=0;i<rows.length;i++)a.set(f(rows[i]),i*width);
  }
  g.setAttribute(k,new T.InstancedBufferAttribute(a,width));
 }
 g.instanceCount=rows.length;
 const mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide,depthWrite:false}));
 mesh.frustumCulled=false;return mesh;
}
function shoots(uniforms,{stems,leaves},expanded){
 const group=new T.Group();
 const petioles=batch(new T.CylinderGeometry(1,1,1,expanded?3:5,1,true).translate(0,.5,0),stems,{
  startAt:s=>s.a,endAt:s=>s.b,times:s=>[s.start,s.end,s.wa,s.wb],radius:s=>s.width
 },uniforms,woody,'varying vec3 rgb;void main(){gl_FragColor=vec4(rgb,1.);}');
 const blades=batch(blade(expanded?3:7),leaves,{
  foot:l=>l.base,direction:l=>l.dir,shape:l=>[l.length,l.width,l.roll,l.light],
  cycle:l=>[l.start,l.end,l.flex,l.seed]
 },uniforms,leaf,`
  varying vec3 rgb;
  varying vec2 st;
  varying float sun;
  void main(){
   float mid=(1.-smoothstep(.0,.115,abs(st.x)))*(1.-st.y);
   float rim=smoothstep(.72,1.,abs(st.x))*sun*sun;
   float ribs=sin((st.y-.16*abs(st.x))*35.);
   mid+=.13*ribs*(1.-abs(st.x))*sun;
   gl_FragColor=vec4(rgb+vec3(.082,.105,.038)*(mid+.89*rim),1.);
  }`);
 petioles.renderOrder=4;blades.renderOrder=5;
 group.add(petioles,blades);
 return group;
}

// Wet bark on this fork only. Sample the untouched surface in the local cache.
function bark(tree,uniforms,expanded,full){
 const geometry=patchGeometry(tree,full?[0,0,2944,620]:expanded?[0,0,2944,390]:[1970,4,2490,366]);
 const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
  uniforms,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-.2,polygonOffsetUnits:-1,
  vertexShader:`varying vec3 p,N;void main(){ N=normal;
   p=(modelMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`,
  fragmentShader:`varying vec3 p,N;uniform sampler2D cached;uniform vec4 box;
   uniform float life;
   void main(){
    float falloff=1.-smoothstep(2.3,5.8,length((p-vec3(21.,22.8,-53.))*vec3(.92,1.,.63)));
    float damp=(${full?"1.-smoothstep(535.,620.,1648.-gl_FragCoord.y)":expanded?"1.-smoothstep(344.,389.,1648.-gl_FragCoord.y)":"falloff"})*smoothstep(.12,.39,life);
    if(damp<.003)discard;
    vec3 old=texture2D(cached,(gl_FragCoord.xy-box.xy)/box.zw).rgb;
    float dappling=.5+.25*sin(dot(p,vec3(4.1,2.7,6.1)))+.25*sin(dot(p,vec3(8.1,-4.5,.4)));
    vec3 wood=old*vec3(.81,.85,.73)+vec3(.013,.018,.004);
    wood*=1.-.32*dappling*smoothstep(.39,.78,life);
    ${expanded?`
    vec3 n=normalize(N);
    float grooves=dot(p,vec3(6.4,1.83,4.9))+sin(4.8*p.y+3.5*p.x);
    float rough=.52+.19*sin(grooves*3.)+.12*cos(grooves*6.+2.5*p.z)+.16*sin(p.y*29.+grooves);
    ${full?`
    float curl=dot(p,vec3(.47,.86,.13))+.19*sin(p.x*3.2+p.z*2.6);
    float flank=dot(n,vec3(.71,-.36,.46))+.072*sin(curl*4.)+.034*sin(curl*11.);
    rough=.47+.17*sin(18.*flank+curl)+.085*cos(47.*flank+curl*2.4)+.072*sin(23.*curl+5.*flank);
    `:''}
    float sun=max(0.,dot(n,normalize(vec3(-.56,1.,.19))));
    vec3 ridge=vec3(.061,.076,.089)+vec3(.22,.24,.26)*rough*(.25+sun);
    wood=mix(wood,ridge,.74-.18*dappling);`:''}
    gl_FragColor=vec4(mix(old,wood,damp),1.);
   }`
 }));
 mesh.matrixAutoUpdate=false;mesh.matrix.copy(tree.matrixWorld);
 return mesh;
}
// Trace the V014 Twigs fork in the same calibrated view as the bud coordinates.
// Each knot stores projected x/y, world z and radius in metres. The ridge curls
// around the existing wood, well below the moving terminal shoots.
function flutes(uniforms,collars){
 const sections=[
  [[1740,343,-55.84,.22],[1732,318,-55.24,.37],[1754,304,-54.67,.42],
   [1749,276,-54.34,.4],[1761,253,-54.1,.33],[1744,236,-53.86,.38],
   [1733,213,-53.82,.31],[1740,193,-53.56,.26],[1720,165,-53.37,.22],
   [1710,137,-53.24,.16],[1717,118,-53.09,.11],[1705,100,-52.99,.025]],
  [[1735,327,-55.3,.24],[1759,311,-54.9,.36],[1764,296,-54.68,.34],
   [1746,271,-54.42,.265],[1738,254,-54.12,.284],[1744,232,-53.81,.162],
   [1751,216,-53.78,.17],[1736,195,-53.71,.082],[1722,163,-53.51,.016]],
  [[1917,263,-56.97,.215],[1922,242,-56.12,.35],[1905,227,-55.82,.36],
   [1915,203,-55.53,.29],[1902,190,-55.24,.26],[1905,165,-55.17,.21],
   [1918,152,-54.76,.19],[1915,130,-54.63,.15],[1934,115,-54.36,.103],
   [1936,91,-54.22,.084],[1956,63,-54.01,.035]],
  [[1912,256,-56.79,.21],[1902,236,-56.29,.29],[1911,216,-55.8,.22],
   [1899,199,-55.66,.17],[1901,188,-55.52,.14],[1914,169,-55.12,.086],[1911,150,-54.85,.015]],
  [[1182,361,-58.93,.28],[1160,342,-58.47,.43],[1161,328,-58.54,.4],
   [1133,312,-58.39,.31],[1132,282,-58.27,.33],[1113,271,-57.99,.24],
   [1117,254,-57.62,.201],[1093,232,-57.31,.18],[1095,217,-57.21,.103],[1078,207,-57.19,.028]],
  [[2329,320,-51.5,.24],[2318,295,-50.96,.38],[2290,288,-51.7,.36],
   [2287,274,-52.16,.38],[2282,256,-52.44,.28],[2257,244,-52.91,.29],
   [2249,220,-53.14,.25],[2228,212,-53.16,.175],[2218,191,-53.09,.142],
   [2218,173,-53.08,.122],[2192,160,-53.13,.09],[2176,130,-53.18,.049],[2150,111,-53.22,.006]],
  [[2329,318,-51.18,.34],[2309,305,-50.97,.29],[2304,278,-51.65,.33],
   [2289,268,-52.23,.27],[2266,268,-52.64,.16],[2255,249,-52.85,.19],
   [2231,242,-52.95,.122],[2222,227,-53.11,.111],[2209,219,-53.21,.073],[2199,204,-53.54,.018]],
  [[2295,288,-51.95,.19],[2274,281,-52.5,.24],[2264,255,-52.71,.18],
   [2269,238,-52.56,.139],[2257,210,-52.43,.083],[2251,192,-52.46,.008]]
 ];
 // Broaden the branch union along the elder grain, with staggered shoulders.
 if(collars){
  const base=[
   [[1708,375,-54.92,.18],[1720,351,-55.13,.47],[1738,334,-55.3,.56]],
   [[1765,371,-54.96,.1],[1751,349,-55.08,.39],[1745,334,-55.23,.44]],
   [[1937,303,-56.1,.19],[1929,279,-56.02,.52],[1918,261,-56.22,.58]],
   [[1897,287,-56.47,.18],[1902,265,-56.37,.46]],
   [[1219,379,-58.4,.2],[1194,369,-58.36,.58]],
   [[2372,306,-50.02,.22],[2349,314,-50.18,.46],[2324,310,-50.62,.59]],
   [[2350,330,-50.39,.21],[2323,319,-50.6,.51]],
   [[2320,301,-51.52,.29]]
  ];
  sections.forEach((knots,i)=>knots.splice(0,1,...base[i]));
  sections.push(
   [[623,506,-54.18,.19],[597,497,-53.83,.52],[581,484,-53.28,.51],
    [560,470,-52.93,.37],[556,450,-52.78,.39],[532,433,-52.38,.287],
    [524,407,-52.28,.222],[495,389,-52.28,.18],[482,358,-52.18,.1],[465,341,-52.18,.036]],
   [[559,464,-53.02,.24],[554,446,-52.98,.29],[576,439,-53.77,.2],
    [582,429,-54.26,.148],[606,425,-54.9,.08],[621,422,-55.08,.023]],
   [[2257,391,-55.8,.14],[2267,374,-55.29,.19],[2291,354,-54.94,.22],
    [2324,353,-54.63,.158],[2336,348,-54.76,.107],[2348,348,-55.02,.042]]
  );
 }
 const centers=[],points=[],uv=[],indices=[];
 for(const knots of sections){
  const path=new T.CatmullRomCurve3(knots.map(([x,y,z])=>
   new T.Vector3((x-1472)*(4.8-z)/2011.73,1.07+(974.14-y)*(4.8-z)/2011.73,z)));
  const n=(knots.length-1)*6;
  let side=new T.Vector3(0,0,1);
  for(let i=0;i<=n;i++){
   const t=i/n,p=path.getPoint(t),d=path.getTangent(t);
   const cross=new T.Vector3().crossVectors(d,side).normalize();
   side=new T.Vector3().crossVectors(cross,d);
   const k=Math.min(knots.length-2,Math.floor(i/6));
   const r=T.MathUtils.lerp(knots[k][3],knots[k+1][3],i/6-k);
   for(let j=0;j<=12;j++){
    const a=Math.PI*j/6,w=a+4*t+.37*Math.sin(t*23);
    const h=r*(1+.18*(1-t)*(1-t))*(1+.125*Math.cos(4*w)+.055*Math.sin(7*w+15*t));
    const q=p.clone().addScaledVector(side,h*Math.cos(a)).addScaledVector(cross,h*Math.sin(a));
    const v=points.length/3;
    centers.push(...p.toArray());points.push(...q.toArray());uv.push(a,t);
    if(i&&j)indices.push(v-14,v,v-1,v-14,v-13,v);
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute("center",new T.Float32BufferAttribute(centers,3));g.setIndex(indices);g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
 return new T.Mesh(g,new T.ShaderMaterial({
  uniforms,depthWrite:false,side:T.FrontSide,
  vertexShader:`varying vec2 st;varying vec3 N;
   attribute vec3 center;uniform float life;
   void main(){st=uv;N=normal;float f=smoothstep(.116+.015*uv.y,.234+.096*uv.y,life);
    gl_Position=projectionMatrix*viewMatrix*vec4(mix(center,position,f),1.);}`,
  fragmentShader:`varying vec2 st;varying vec3 N;uniform float life;uniform sampler2D cached;uniform vec4 box;
   void main(){
    float w=st.x+4.*st.y+.37*sin(st.y*23.);
    float grain=.48+.24*cos(4.*w)+.13*sin(13.*w+st.y*12.)+.14*sin(31.*w+st.y*77.);
    float lit=max(0.,dot(normalize(N),normalize(vec3(-.56,1.,.19))));
    vec3 timber=vec3(.071,.093,.114)+vec3(.24,.26,.28)*(.245+lit)*grain;
    float foot=1.-smoothstep(.0,.32,st.y);
    timber+=vec3(.026,.032,.039)*foot*(.58+grain+.46*lit);
    ${collars?`
    float transition=1.-smoothstep(.02,.48,st.y);
    float fleck=.13*sin(46.*w+st.y*254.)+.17*cos(21.*w-st.y*113.);
    timber*=1.+.36*fleck;
    timber+=vec3(.024,.026,.028)*transition*(.64+grain+lit);
    timber+=vec3(.05,.048,.044)*lit*lit*(.5+grain+fleck);
    vec3 old=texture2D(cached,(gl_FragCoord.xy-box.xy)/box.zw).rgb;
    float fade=1.-smoothstep(.0,.29,st.y);
    timber=mix(timber,old,fade*.94);
    `:''}
    gl_FragColor=vec4(timber,1.);
   }`
 }));
}
export function canopy(terrain,uniforms,patch,scene,draw,renderer,prime){
 // The static terrain is cleared after baking. Keep only the twig buffers
 // and world transform required by a lazily requested comparison.
 const source=terrain.getObjectByName('Twigs');
 const twigs={geometry:source.geometry,matrixWorld:source.matrixWorld};
 const stage={value:0};
 let last=0,painted=-1,pending=false;
 function build(data,expanded,full=false){
  const layer=new T.Scene(),u={...uniforms,life:stage};
  const sprays=shoots(u,data,expanded);
  layer.add(bark(twigs,uniforms,expanded,full),sprays);
  if(expanded)sprays.add(flutes(u,full));
  const light=full?dapple.leafShadows(renderer,terrain.getObjectByName('Elder'),sprays.children[1],u):null;
  if(light)layer.add(light.receiver);
  const reflection=sprays.clone();reflection.visible=false;
  if(full)reflection.remove(reflection.children[2]);
  prime?.(layer);
  return {layer,reflection,light};
 }
 let study=deep?null:build(sprout(anchors),false);
 let crown=null;
 function make(version){
  const data=generator.crown10(anchors,version);
  const g=twigs.geometry;
  const links=generator.supports(g.attributes.position.array,g.index.array,data.stems);
  data.stems.push(...links);
  return build(data,true,version===11);
 }
 if(generator)crown=make(deep?11:10);
 const mirror=new T.Group();scene.add(mirror);mirror.visible=false;
 const button=document.getElementById('compareMoss');
 let enabled=true,visible=false;
 if(button)button.onclick=()=>{
  enabled=!enabled;
  if(deep&&!study)study=make(10);
  button.textContent=deep?(enabled?'对比 10':'切回 11'):crown?(enabled?'对比 09':'切回 10'):(enabled?'对比 08':'切回 09');
  button.setAttribute('aria-pressed',String(!enabled));
  document.getElementById('sample').textContent=deep?(enabled?'V020b · 叶影 11':'V020b · 树冠 10'):crown?
   (enabled?'V020b · 树冠 10':'V020b · 展叶 09'):(enabled?'V020b · 展叶 09':'V020b · 野花 08');
  patch.userData.dirty=true;painted=-1;
 };
 return {mirror,get pending(){return pending},get visible(){return visible},update(active){
  const now=uniforms.clock.value,settle=now===last;
  pending=false;
  stage.value=progress(stage.value,uniforms.life.value,now-last);
  last=now;
  const current=enabled?(crown||study):(crown?study:null);
  const on=active&&!!current&&uniforms.life.value>.12;
  if(!on&&!visible)return false;
  // Paint the skipped fraction once when the clock stops for a comparison.
  if(!deep&&crown&&on&&visible&&!settle&&painted>=0&&now>=painted&&now-painted<.055){
   pending=true;return false;
  }
  visible=on;painted=now;
  if(on&&mirror.children[0]!==current.reflection){
   mirror.clear();mirror.add(current.reflection);current.reflection.visible=true;
  }
  if(on)current.light?.render();
  draw(on?current.layer:null);
  return true;
 }};
}
