import * as T from 'three';
import {createField,streamSize} from './drift.mjs?rev=1';

const common=`
 attribute vec4 centre,turn,traits;
 uniform sampler2D geometryMap,airMap;
 uniform vec4 day;
 varying vec3 colour;
 varying float opacity;
 vec3 lightAt(vec4 clip,float z){
  vec2 uv=clip.xy/clip.w*.5+.5;
  float distanceToScene=texture2D(geometryMap,uv).a*150.;
  float clear=smoothstep(-.28,1.64,distanceToScene-z);
  float shaft=texture2D(airMap,uv).g;
  float flash=sin(21.*uv.x-13.*uv.y+traits.w*.15);
  float key=clamp(.14+.71*shaft+.61*pow(max(.0,flash),3.),0.,1.);
  return vec3(clear,key,smoothstep(8.,47.,z));
 }
`;
const bladeVertex=common+`
 varying vec2 st;
 varying float face,shine,blur;
 void main(){
  float yaw=turn.x,pitch=turn.y,roll=turn.z;
  float v=uv.x,w=uv.y;
  float ca=cos(yaw),sa=sin(yaw),cb=cos(pitch),sb=sin(pitch);
  vec3 L=vec3(ca*cb,sb,sa*cb);
  vec3 lateral=vec3(-ca*sb,cb,-sa*sb);
  vec3 S=lateral*cos(roll)+cross(L,lateral)*sin(roll);
  vec3 N=cross(L,S);
  float curve=sin(3.14159*v);
  float arch=.084+.043*traits.y+.057*traits.z;
  float fold=.058*w*w+.081*abs(w);
  float width=.232*traits.y;
  float lean=.068*sin(3.73*v+traits.w);
  float offset=width*position.y;
  vec3 p=centre.xyz+turn.w*(1.16-.095*smoothstep(5.,34.,4.8-centre.z))*(L*(v-.5)+S*(offset+lean)+
    N*(arch*curve-abs(offset)*fold*2.+offset*(v-.41)*traits.z));
  vec3 n=normalize(N-S*(.43*w+.31*(v-.5)*traits.z)-L*(3.14159*cos(v*3.14159)*arch));
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  float z=4.8-p.z;
  vec3 light=lightAt(gl_Position,z);
  float hue=traits.x;
  vec3 pigment=mix(vec3(.075,.145,.034),vec3(.448,.505,.104),smoothstep(.08,.76,hue));
  if(hue>.725)pigment=mix(vec3(.572,.402,.084),vec3(.488,.119,.043),smoothstep(.79,.97,hue));
  vec3 V=normalize(cameraPosition-p);
  vec3 sun=normalize(vec3(.49,.85,-.46));
  float incidence=dot(n,sun);
  float back=max(0.,-incidence*sign(dot(n,V)));
  float glint=pow(max(0.,dot(reflect(-sun,n),V)),18.);
  face=abs(dot(n,V));shine=light.y;
  float scatter=.22+.77*abs(incidence)+.23*back;
  vec3 lit=pigment*(.17+(.35+light.y*1.28)*scatter)*(.71+.29*day.z);
  lit+=vec3(.19,.213,.058)*back*back*light.y;
  lit+=vec3(.82,.75,.53)*glint*(.34+.66*light.y);
  lit+=vec3(.016,.022,.017);
  colour=mix(lit,vec3(.116,.181,.212),light.z*.55);
  blur=1.-smoothstep(3.,9.,z);
  opacity=centre.w*light.x*(.73+.23*face)*(.948+.052*light.y);
  st=uv;
 }`;
const bladeFragment=`
 varying vec3 colour; varying vec2 st;
 varying float opacity,face,shine,blur;
 void main(){
  float w=abs(st.y);
  float vein=1.-smoothstep(.022,.079+fwidth(st.y)*.28,w);
  float rim=smoothstep(.73,1.,w);
  float secondary=pow(max(0.,cos(54.*(st.x-.225*w-.04*w*w))),8.);
  float alpha=(1.-smoothstep(.88-.47*blur,1.,w)*(.36+.53*blur))*opacity;
  vec3 c=colour+vec3(.161,.147,.047)*(.72*vein+.4*rim+.27*secondary)*(.28+.72*shine);
  c+=vec3(.16,.133,.062)*rim*(1.-face)*shine;
  gl_FragColor=vec4(c,alpha);
 }`;
const moteVertex=common+`
 varying float tilt;
 void main(){
  gl_Position=projectionMatrix*viewMatrix*vec4(centre.xyz,1.);
  vec3 light=lightAt(gl_Position,4.8-centre.z);
  float glint=pow(light.y,1.28);
  float size=turn.w*(1.-.27*light.z);
  gl_PointSize=max(2.1,size*(1.16+.88*glint+.18*traits.z));
  float warm=.29+.55*day.z;
  colour=mix(vec3(.66,.793,.852),vec3(1.,.908,.647),warm);
  opacity=centre.w*light.x*(.244+1.02*glint)*(1.-.22*light.z);
  tilt=.28*traits.z+.24*sin(turn.y);
 }`;
const moteFragment=`
 varying vec3 colour; varying float opacity,tilt;
 void main(){
  vec2 p=gl_PointCoord*2.-1.;
  p.y=(p.y+p.x*tilt)*1.39;
  float w=dot(p,p);
  gl_FragColor=vec4(colour,opacity*exp(-1.94*w)*(1.-smoothstep(.62,1.,w)));
 }`;

function streamGeometry(data,leaf){
 const geo=leaf?new T.InstancedBufferGeometry():new T.BufferGeometry();
 const buffer=leaf?new T.InstancedInterleavedBuffer(data,streamSize):new T.InterleavedBuffer(data,streamSize);
 buffer.setUsage(T.DynamicDrawUsage);
 for(const [i,name] of ['centre','turn','traits'].entries())
  geo.setAttribute(name,new T.InterleavedBufferAttribute(buffer,4,i*4));
 if(leaf){
  const p=[],uv=[],index=[];
  for(let j=0;j<=10;j++)for(let i=0;i<5;i++){
   const t=j/10,w=i/2-1,id=j*5+i;
   const f=Math.sin(Math.PI*t)**.81*(1.17-.31*t);
   p.push(t,w*(.006+f*(.95+.05*Math.sin(i*7.+j*6.78))),0);
   uv.push(t,w);
   if(i&&j)index.push(id-6,id-1,id,id-6,id,id-5);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(index);geo.instanceCount=data.length/streamSize;
 }else geo.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0));
 return {geo,buffer};
}

function drawables(air){
 const field=createField(),scene=new T.Scene();
 const {geometryMap,airMap,day}=air.uniforms;
 const uniforms={geometryMap,airMap,day};
 function add(data,blade){
  const {geo,buffer}=streamGeometry(data,blade);
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
   depthTest:false,side:T.DoubleSide,forceSinglePass:true,
   vertexShader:blade?bladeVertex:moteVertex,fragmentShader:blade?bladeFragment:moteFragment});
  const mesh=blade?new T.Mesh(geo,material):new T.Points(geo,material);
  mesh.name=blade?'风中折叶':'林隙浮尘';mesh.frustumCulled=false;
  scene.add(mesh);
  return buffer;
 }
 const points=add(field.motes,false),leaves=add(field.blades,true);
 air.prime(scene,'screen');
 return {scene,sample(){
  field.sample(air.climate);
  points.needsUpdate=leaves.needsUpdate=true;
 }};
}

// The top 742 rows used to remain untouched between canopy updates.
// Keep one clean copy before the wind pass so a faster-moving leaf never
// leaves a duplicate silhouette. The lower shore is redrawn every frame.
export function wind(renderer,camera,air,boundary){
 const {scene,sample}=drawables(air);
 const width=2944,split=906,height=1648;
 const cache=new T.FramebufferTexture(width,height-split);
 cache.minFilter=cache.magFilter=T.NearestFilter;
 const from=new T.Vector2(0,split);
 const restore=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{sky:{value:cache}},depthTest:false,depthWrite:false,
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:'uniform sampler2D sky;void main(){gl_FragColor=texelFetch(sky,ivec2(gl_FragCoord.xy)-ivec2(0,906),0);}'
 }));
 restore.frustumCulled=false;air.prime(restore,'screen');
 const button=document.getElementById('wind');
 let on=true,show=false,redraw=false,dirty=false,previous=-1;
 button.onclick=()=>{
  on=!on;dirty=true;button.setAttribute('aria-pressed',String(on));
 };
 const update=air.update,before=air.beforeGrass,after=air.afterGrass;
 air.update=(x,revision,empty)=>{
  const change=update(x,revision,empty);
  const next=on&&!empty&&boundary.value<width;
  const refresh=dirty||change||next!==show;
  show=next;dirty=false;
  return refresh;
 };
 air.beforeGrass=top=>{
  redraw=!!top;
  before(top);
 };
 air.afterGrass=()=>{
  after();
  if(!show)return;
  const x=boundary.value,t=air.climate.time,advance=t!==previous;
  if(redraw)renderer.copyFramebufferToTexture(cache,from);
  else if(advance){
   renderer.setScissor(x,split,width-x,height-split);
   renderer.render(restore,camera);
  }
  if(advance||redraw){sample();previous=t}
  renderer.setScissor(x,0,width-x,advance||redraw?height:split);
  if(air.breeze)air.breeze.draw(scene,camera);
  else renderer.render(scene,camera);
  renderer.setScissor(0,0,width,split);
 };
}
