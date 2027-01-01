export * from '../v019/center-j.js?rev=5';
export * from '../v021/air.js?rev=1';
import {loadSeated as load} from '../v019/center-j.js?rev=5';
import {styleActor as original} from '../v021/air.js?rev=1';

export const form={value:0};
const buttons=[...document.querySelectorAll('#forms button')];
function choose(i){
 form.value=i;
 buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
}
buttons.forEach((b,i)=>b.onclick=()=>choose(i));
choose(1);

// Smooth lighting normals only. Positions, tracking weights and the pulse path stay intact.
export async function loadSeated(){
 const model=await load();
 for(const mesh of [model.body,model.legs]){
  const g=mesh.geometry;
  g.computeVertexNormals();
  const a=g.attributes.normal.array, ids=g.index.array, sum=new Float32Array(a.length);
  for(let pass=0;pass<5;pass++){
   sum.fill(0);
   for(let i=0;i<ids.length;i+=3){
    const x=3*ids[i],y=3*ids[i+1],z=3*ids[i+2];
    for(let k=0;k<3;k++){
     const v=a[x+k]+a[y+k]+a[z+k];
     sum[x+k]+=v;sum[y+k]+=v;sum[z+k]+=v;
    }
   }
   a.set(sum);g.normalizeNormals();
  }
 }
 return model;
}
function insert(src,key,replacement){
 if(!src.includes(key))throw Error('V024 人物着色器缺少 '+key);
 return src.replace(key,replacement);
}
// Pass the existing pulse uniforms to the final silhouette pass, without a second clock.
export const beat={};
export function styleActor(mat){
 original(mat);
 const {phase,power,intensity,solid}=mat.uniforms;
 Object.assign(beat,{phase,power,intensity,solid});
 mat.uniforms.form24=form;
 mat.vertexShader='varying vec3 softN;\n'+insert(mat.vertexShader,'#include <skinbase_vertex>',`
 #include <skinbase_vertex>
 vec3 objectNormal=normal;
 #include <skinnormal_vertex>
 softN=normalMatrix*objectNormal;`);
 let s='varying vec3 softN;uniform int form24;\n'+mat.fragmentShader;
 s=insert(s,'if(!solid&&phase>=0.)','if(form24==0&&!solid&&phase>=0.)');
 mat.fragmentShader=insert(s,'gl_FragColor=vec4(c,upper&&!solid?1.-mix(h,smoothstep(0.,1.,h),.25):1.);',`
 float a=upper&&!solid?1.-mix(h,smoothstep(0.,1.,h),.25):1.;
 if(!solid && phase>=0. && form24>0 && strength21>0.){
  float gain=strength21;
  vec3 N=softN*inversesqrt(max(1.e-8,dot(softN,softN)));
  float fres=pow(1.-clamp(abs(dot(N,v)),0.,1.),2.);
  float relief=.73+.19*top+.26*rim+.21*edge;
  float gate=smoothstep(0.,.06,phase)*(1.-smoothstep(.72,.98,phase));
  vec3 amber=vec3(1.,.62,.31);
  if(form24==1){
   // Keep the original cloth. Light grazes folds as the body becomes tangible.
   float crest=gate*smoothstep(.09,.39,phase)*(1.-smoothstep(.42,.77,phase));
   c+=gain*crest*fres*vec3(.32,.45,.46);
   a=mix(a,max(a,.19),min(1.,gain*1.6)*crest);
  }else if(form24==2 && upper){
   // The two peaks come directly from BioInput. A broad, slower afterglow
   // sits below the cloth, centred slightly left of the spine.
   vec2 q=(rest.xy-vec2(-.045,.514))/vec2(.126,.147);
   float tissue=exp(-dot(q,q));
   float glow=exp(-9.*(phase-.22)*(phase-.22))*gate;
   float inside=gain*gate*(.84*power+.42*glow)*tissue;
   c+=amber*inside*relief;
   a+=inside*.49*(1.-a);
  }else if(form24==3 && upper){
   // Rest-space coordinates keep the sensation attached when wrists move.
   float x=abs(rest.x);
   float arm=smoothstep(.10,.224,x);
   float along=clamp((.59-level)*1.9+(.05-rest.z)*1.18,0.,1.);
   float hand=arm*smoothstep(.77,.98,along);
   float route=mix(.085+.42*x,.165+.255*along,arm);
   float band=mix(exp(-47.*(level-.535)*(level-.535)),1.,arm);
   float dt=phase-route;
   float env=exp(-dt*dt/(dt<0.?.006:.024));
   float touch=exp(-28.*(phase-.47)*(phase-.47))*hand;
   float energy=gain*gate*(band*env*(.50+.10*hand)+.22*touch);
   c+=mix(amber,vec3(.53,.87,.85),arm*along)*energy*(relief+.39*fres);
   a+=min(1.,energy)*.66*(1.-a);
  }
 }
 gl_FragColor=vec4(c,a);`);
}
