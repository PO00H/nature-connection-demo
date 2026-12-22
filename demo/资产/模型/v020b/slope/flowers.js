import * as T from 'three';
import {wildflowers} from './wildflowers.mjs?rev=1';

// One shared stalk, two basal leaves, eight cupped petals and a small disk.
// Position encodes the local longitudinal coordinate, side and part index.
function corolla(){
 const vertices=[],indices=[];
 function strip(part,steps){
  let previous;
  for(const [t,width] of steps){
   const index=vertices.length/3;
   for(const sign of [-1,1])vertices.push(t,sign*width,part);
   if(previous!==undefined)indices.push(previous,previous+1,index,index,index+1,previous+1);
   previous=index;
  }
 }
 for(let part=0;part<2;part++)strip(part,[[0,1],[.25,.91],[.52,.83],[.77,.72],[1,.68]]);
 for(let part=2;part<=3;part++)strip(part,[[0,.03],[.4,1],[.73,.72],[1,.01]]);
 for(let j=0;j<8;j++)strip(4+j,[[.04,.064],[.48,.203],[.81,.242],[1,.108]]);
 const core=vertices.length/3;
 vertices.push(0,0,12);
 for(let j=0;j<8;j++){
  vertices.push(Math.cos(j*Math.PI/4),Math.sin(j*Math.PI/4),12);
  indices.push(core,core+1+j,core+1+(j+1)%8);
 }
 const g=new T.InstancedBufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 g.setIndex(indices);
 return g;
}

const vertexShader=lightCode=>`
 attribute vec3 foot;
 attribute vec4 form,timing;
 uniform float life,wind,clock;
 varying vec3 pigment;
 vec3 stemAt(float t){
  float phase=timing.w*6.28318;
  float gust=.018*sin(1.75*clock+foot.x*1.2+foot.z)-.092*wind;
  vec3 bend=vec3(form.z+form.x*gust,0.,.17*form.x*sin(phase));
  return foot+vec3(.035*form.x*sin(3.14159*t+phase)*t,t*form.x,0.)+bend*t*t;
 }
 ${lightCode}
 void main(){
  float t=position.x,side=position.y,part=position.z;
  float seed=timing.w,red=form.w,r=form.y;
  float extent=smoothstep(timing.x,timing.y,life);
  float flower=smoothstep(timing.y-.045,timing.y+.136,life);
  vec3 p;
  if(part<2.){
   vec3 axis=part<1.?vec3(1.,0.,0.):vec3(0.,0.,1.);
   p=stemAt(t*extent)+axis*(side*r*.085*extent);
   pigment=mix(vec3(.068,.093,.033),vec3(.38,.47,.177),t*.91);
  }else if(part<4.){
   float a=seed*6.283+part*2.7;
   vec3 axis=vec3(cos(a),0.,sin(a));
   float base=part<3.?.31:.56;
   float size=smoothstep(base,base+.23,extent)*r;
   p=stemAt(min(base,extent))+size*(axis*t*1.76+vec3(0.,t*(1.95-t),0.)+
    vec3(-axis.z,.18,axis.x)*side*.29);
   pigment=mix(vec3(.1,.155,.04),vec3(.34,.471,.141),t);
  }else{
   vec3 head=stemAt(extent);
   float a=seed*13.5;
   vec3 axis=normalize(vec3(.47*sin(a)+form.z,.85+.16*cos(a),.21+.78*seed));
   vec3 u=normalize(cross(axis,vec3(0.,0.,1.))),v=cross(axis,u);
   float bud=smoothstep(.65,1.,extent);
   vec3 ochre=mix(vec3(.91,.678,.224),vec3(.43,.192,.056),red);
   if(part<12.){
    float phi=part*.785398+a;
    float curl=sin(part*37.+seed*94.);
    float open=smoothstep(timing.y-.042+.026*curl,timing.y+.115+.016*curl,life);
    vec3 ray=u*cos(phi)+v*sin(phi),across=cross(axis,ray);
    float lift=mix(.68,.15+.175*curl,open)*t+.117*sin(3.14159*t)+.22*abs(side);
    p=head+r*bud*(axis*lift+ray*(t*(.19+.81*open)*(1.+.12*curl))+across*side*(.43+.57*open));
    vec3 ivory=mix(vec3(.657,.63,.441),vec3(1.,.986,.932),smoothstep(.08,.74,t));
    vec3 crimson=mix(vec3(.37,.027,.052),vec3(.864,.135,.136),smoothstep(.10,.82,t));
    pigment=mix(vec3(.235,.30,.086),mix(ivory,crimson,red),.24+.76*open)*(.96+.095*curl+.13*side);
   }else{
    p=head+r*bud*((u*t+v*side)*.234+axis*(.22-.09*length(position.xy)));
    pigment=mix(vec3(.21,.247,.06),ochre,flower);
   }
  }
  float sun=glade(foot);
  float light=(.69+.31*sun)*(.80+.28*timing.z);
  pigment*=mix(vec3(.84,.893,.956),vec3(1.,.972,.851),sun)*light;
  pigment=mix(pigment,haze(pigment,p),.49);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`;

export function bloom(scene,rows,uniforms,root,bankLight,compare=true){
 const items=wildflowers(rows),g=corolla();
 const add=(key,n,fn)=>g.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(items.flatMap(fn)),n));
 add('foot',3,({i})=>[rows[i],rows[i+1],rows[i+2]]);
 add('form',4,a=>[a.height,a.radius,a.lean,a.red]);
 add('timing',4,a=>[a.onset,a.bloom,(a.seed*73.7)%1,a.seed]);
 g.instanceCount=items.length;
 const field=new T.Mesh(g,new T.ShaderMaterial({
  uniforms,side:T.DoubleSide,depthWrite:false,
  vertexShader:vertexShader(bankLight),
  fragmentShader:'varying vec3 pigment;void main(){gl_FragColor=vec4(pigment,1.);}'
 }));
 field.frustumCulled=false;field.renderOrder=1.2;
 scene.add(field);
 if(!compare)return;
 const button=document.getElementById('compareMoss');
 button.onclick=()=>{
  const on=field.visible=!field.visible;
  button.textContent=on?'对比 07':'切回 08';
  button.setAttribute('aria-pressed',String(!on));
  document.getElementById('sample').textContent=on?'V020b · 野花 08':'V020b · 林缘 07';
  root.userData.dirty=true;
 };
}
