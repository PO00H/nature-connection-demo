import * as T from 'three';
import {cut} from './signal.mjs';

// All deformations run on the existing vertices. Signed velocity passes
// from the bank to the canopy on release and in reverse on inhalation.
const header=`
 uniform float activeF;
 uniform vec4 nearF,middleF,farF,readyF,inlandF;
 float leafTimeF(float x,float life,float farBank){
  if(activeF<.5)return life;
  float side=smoothstep(-.89,.89,x);
  float shore=mix(readyF.y,readyF.x,side);
  float pool=mix(readyF.z,readyF.w,side);
  float grove=mix(inlandF.x,inlandF.y,side);
  float localLife=mix(mix(pool,shore,.28),mix(shore,grove,.37),farBank);
  return life+.17*(localLife-inlandF.w)*smoothstep(.04,.23,life)*(1.-smoothstep(.64,.91,life));
 }
 float vigourF(vec4 layer,float x){
  return activeF*mix(layer.z,layer.w,smoothstep(-.7,.7,x));
 }
 float pushF(vec4 layer,float x){
  float side=sign(x);
  float w=vigourF(layer,x);
  return side*(.42*activeF+.81*w)*(.85*layer.y-layer.x);
 }
`;
const byType={
 meadow:[' sun=sunlight(root.xz',`
  float liftF=vigourF(nearF,root.x);
  float phaseF=sin(4.26*root.x+2.25*root.z+2.28*clock);
  float flexF=t*t*f;
  p.x+=flexF*(.016*wind*activeF+(.040+.011*phaseF)*pushF(nearF,root.x));
  p.z+=flexF*liftF*(.019*nearF.x-.016*nearF.y+.007*phaseF);
  p.y+=flexF*liftF*(.011*nearF.y-.008*nearF.x+.004*phaseF);
 `],
 meadowFlower:['    vec3 cream=',`
    p.x+=t*t*f*(.016*wind*activeF+.042*pushF(nearF,position.x));
    p.z+=t*t*f*vigourF(nearF,position.x)*(.013*nearF.x-.018*nearF.y);
 `],
 slope:['    float sun=smoothstep(-.66',`
    float yieldF=flex*flex*step(.30,growth.z);
    float waveF=sin(1.96*clock+.71*position.x+.87*position.z);
    p.x+=yieldF*(.038*activeF*wind+(.156+.058*waveF)*pushF(middleF,position.x));
    p.z+=yieldF*vigourF(middleF,position.x)*(.12*middleF.x-.077*middleF.y);
    p.y+=yieldF*vigourF(middleF,position.x)*(.057*middleF.y+.036*waveF);
 `],
 corolla:['  float gust=',`  float lakeF=.064*activeF*wind+.147*pushF(middleF,foot.x);
 `],
 grove:['  return at+vec3(.022*w',`
  at.x+=h*h*(.032*wind*activeF+.086*pushF(middleF,at.x));
  at.z+=h*h*.035*vigourF(middleF,at.x)*(middleF.x-middleF.y);
 `],
 high:['  return p+f*vec3(breeze',`
  // Apply the identical bend to twigs and their attached leaf axes.
  float reachF=vigourF(farF,p.x);
  p.x+=f*(.03*activeF*wind+(.248+.076*sin(phase))*pushF(farF,p.x));
  p.z+=f*reachF*(.162*farF.x-.135*farF.y);
  p.y+=f*reachF*(.136*farF.y-.054*farF.x+.028*sin(phase*1.4));
 `],
 floating:['  #ifdef POND',`
  #ifdef POND
   // Increase buoyancy at arrival. Project exactly the same displacement
   // into reflected and real leaves before mirroring the surface.
   float hitF=vigourF(nearF,pivot.x);
   float rollF=sin(t*2.19+.77*pivot.x-1.66*pivot.z+seed*.66);
   p.x+=.042*pushF(nearF,pivot.x);
   p.z+=hitF*(.025*draw-.058*give);
   p.y+=hitF*(.008*rollF+.006*give+.117*delta.x*g);
   n=normalize(n+vec3(-.124*hitF,.0,.125*hitF*rollF));
  #else
   vec4 zoneF=type==10.?farF:nearF;
   float turnF=bed.x*min(1.85,max(.0,p.y+.08));
   float leafF=vigourF(zoneF,pivot.x);
   p.x+=turnF*(.036*pushF(zoneF,pivot.x)+.01*leafF*sin(t*1.34+v));
   p.y+=leafF*delta.y*g*(.012*give-.021*draw);
   p.z+=turnF*leafF*(.022*draw-.021*give);
   n=normalize(n+vec3(.102*pushF(zoneF,pivot.x),0.,.072*leafF*draw));
  #endif
 `],
 drift:['  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);',`
  float breezeF=vigourF(farF,centre.x);
  p.x+=(4.8-centre.z)*.017*pushF(farF,centre.x);
  p.y+=(4.8-centre.z)*.012*breezeF*(farF.y-farF.x);
 `]
};

function kind(a){
 if(a.eventD)return 'floating';
 if(a.foot&&a.cycle||a.startAt&&a.endAt)return 'high';
 if(a.foot&&a.timing)return 'corolla';
 if(a.foot&&(a.flex||a.tint))return 'grove';
 if(a.growth&&a.tone&&a.delta)return 'slope';
 if(a.stem&&a.flower)return 'meadowFlower';
 if(a.offset&&a.params)return 'meadow';
 if(a.centre&&a.traits&&a.uv)return 'drift';
}
export function breeze(renderer,u,pass=null){
 const active={value:pass?1:0},seen=new WeakSet();
 const gate=pass?.cut??cut,toggle=pass?.active??active;
 const saved=new T.Vector4(),windowRect=new T.Vector4();
 const motion={
  value:0,interval:.055,
  get pixel(){return gate.value},
  prepare(root){
   root.traverse(obj=>{
    const m=obj.material,a=obj.geometry?.attributes;
    if(!m?.isShaderMaterial||!a||seen.has(m))return;
    const type=kind(a);
    if(!type)return;
    const [needle,base]=byType[type];
    const code=pass?.vertex(type,base)??base;
    let src=m.vertexShader;
    if(!src.includes(needle))throw Error('植被接口与原场景不一致 '+type);
    src=src.replace(needle,'if(activeF>.5){'+code+'}\n'+needle);
    // Adjust only local emergence, never stem attachment or the dry pass.
    if(type==='meadow')src=src.replace('start+.39,life)','start+.39,leafTimeF(root.x,life,0.))');
    if(type==='meadowFlower')src=src.replaceAll(',life);',',leafTimeF(position.x,life,0.));');
    if(type==='slope')src=src.replace('(life-growth.y)','(leafTimeF(position.x,life,1.)-growth.y)');
    if(type==='floating')src=src.replace('eventD.x+eventD.y,life);',
      'eventD.x+eventD.y,leafTimeF(pivot.x,life,type==10.?1.:0.));');
    if(type==='corolla')src=m.vertexShader.replace(needle,code+needle)
      .replace('-.092*wind;','-.092*wind+lakeF;');
    if(type==='high'&&a.cycle)src=src.replace('  float roll=shape.z',`
     ripple*=1.+.71*vigourF(farF,foot.x);
     float roll=shape.z`).replace('  st=position.xy;',`
     rgb+=vec3(.229,.204,.072)*t*sun*vigourF(farF,foot.x)*farF.y;
     st=position.xy;`);
    m.vertexShader=header+src;
    Object.assign(m.uniforms,{activeF:active,nearF:u.nearF,middleF:u.middleF,farF:u.farF,readyF:u.readyF,inlandF:u.inlandF});
    pass?.prepare(m,type,a);
    seen.add(m);
   });
  },
  // Render one version normally. Only the interactive divider needs two
  // clipped submissions of the moving sets, with a shared depth target.
  draw(object,camera,width=2944,patchHeight=0){
   const x=Math.round(gate.value*width/2944);
   if(x===0||x===width){
    toggle.value=x===0?1:0;renderer.render(object,camera);return;
   }
   renderer.getScissor(saved);
   const enabled=renderer.getScissorTest();
   if(patchHeight)windowRect.set(0,0,width,patchHeight);
   else windowRect.copy(saved);
   const l=windowRect.x,r=l+windowRect.z,t=windowRect.y,h=windowRect.w;
   renderer.setScissorTest(true);
   try{
    if(x>l){
     toggle.value=0;renderer.setScissor(l,t,Math.min(r,x)-l,h);renderer.render(object,camera);
    }
    if(x<r){
     toggle.value=1;renderer.setScissor(Math.max(l,x),t,r-Math.max(l,x),h);renderer.render(object,camera);
    }
   }finally{
    renderer.setScissor(saved);renderer.setScissorTest(enabled);
   }
  }
 };
 return motion;
}
