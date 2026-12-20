import * as T from 'three';

// A growing shoot is a succession of rooted strips. Every new section starts
// at a point its parent has already reached, including during reverse growth.
export function prototypeFor(kind){
 const pos=[],base=[],color=[],phase=[],index=[];
 const vec=(a,r,y)=>new T.Vector3(Math.cos(a)*r,y,Math.sin(a)*r);
 const origin=new T.Vector3();
 const green=[.425,.51,.232],dark=[.183,.295,.136],wood=[.31,.225,.148];
 function strip(root,dir,width,arc,start,span,tint,steps=5,stem=false){
  const side=new T.Vector3(-dir.z,0,dir.x).normalize();
  const offset=pos.length/3;
  for(let k=0;k<=steps;k++){
   const f=k/steps,curve=Math.sin(f*Math.PI);
   const p=root.clone().addScaledVector(dir,f);p.y+=arc*curve;
   const w=width*(stem?1-.74*f:.012+Math.pow(curve,.69));
   for(const sign of [-1,1]){
    pos.push(...p.clone().addScaledVector(side,w*sign).toArray());
    base.push(...root.toArray());phase.push(start,span,f);
    color.push(...tint.map(c=>c*(.53+.47*f)*(1+sign*.09)));
   }
   if(k){const i=offset+k*2;index.push(i-2,i-1,i,i,i-1,i+1)}
  }
 }
 if(kind===2||kind===3){
  for(let i=0;i<(kind===2?6:11);i++){
   const a=kind===2?Math.sin(i*8)*1.02:2.4*i;
   const p=vec(i*2.4,.21,0);
   strip(p,vec(a,kind===2?1.06:.89,.45+.42*Math.cos(i*4)**2),kind===2?.044:.142,
    kind===2?.215:.29,.014*i,.31,i%3?green:dark,kind===2?4:7);
  }
 }else if(kind===4){
  const tip=vec(1,.12,.87);
  strip(origin,tip,.016,0,0,.24,dark,4,true);
  for(let i=0;i<6;i++)strip(tip,vec(i*1.047,.152,.067),.061,.029,.245,.125,[.94,.89,.68],3);
 }else if(kind===5){
  for(let i=0;i<8;i++)strip(origin,vec(i*2.4,.23+.052*i,1-i*.065),.026,.14,i*.014,.32,green);
 }else{
  const red=kind===7,seed=kind*1.73;
  for(let j=0;j<4;j++){
   const angle=seed+j*2.4;
   const trunk=vec(angle,j?.23+.04*j:.09,1-j*.135);
   strip(origin,trunk,.014,0,0,.255,wood,7,true);
   for(let i=0;i<6;i++){
    const f=.29+i*.136,a=angle+i*2.4;
    const joint=trunk.clone().multiplyScalar(f),born=.255*f+.01;
    const limb=vec(a,.28-.023*i,.105+.077*Math.sin(a)**2);
    strip(joint,limb,.006,0,born,.115,wood,4,true);
    for(let k=0;k<9;k++){
     const t=.16+.105*k,at=joint.clone().addScaledVector(limb,t);
     const length=(.09+.05*Math.sin(i*31+k)**2)*(1-.28*t);
     strip(at,vec(a+(k%2?1:-1)*(1.3-.67*t),length,length*.42*Math.cos(k)),
      length*.255,length*.26,born+.115*t+.008,.113,
      red?(k%3?[.58,.25,.092]:[.40,.145,.064]):(k%3?dark:green),4);
    }
   }
  }
 }
 const geo=new T.BufferGeometry();
 for(const [name,arr] of Object.entries({position:pos,anchor:base,tint:color,phase}))geo.setAttribute(name,new T.Float32BufferAttribute(arr,3));
 geo.setIndex(index);return geo;
}

export const shootVertex=`
attribute vec3 anchor,tint,phase;
attribute vec2 onset;
uniform float life,wind,clock;
varying vec3 c;
void main(){
 float age=clamp((life-onset.x-phase.x)/phase.y,0.,1.);
 // Tips stay collapsed onto the advancing front until the stem reaches them.
 float reach=phase.z>0.?min(age/phase.z,1.):1.;
 #ifdef BLADE
  vec3 d=position-anchor;
  float fan=age*(.23+.77*age);
  vec3 p=anchor+d*vec3(fan,age,fan);
  p.y+=age*(1.-age)*phase.z*.45;
 #else
  vec3 p=anchor+(position-anchor)*reach;
 #endif
 vec3 world=(instanceMatrix*vec4(p,1.)).xyz;
 float bend=sin(clock*1.47+instanceMatrix[3].x*.8+onset.y*.32);
 world.x+=p.y*p.y*(.009*bend-.029*wind)*min(1.,length(instanceMatrix[1].xyz)*4.);
 vec4 eye=modelViewMatrix*vec4(world,1.);
 c=mix(tint*(.86+.13*sin(onset.y*3.1)+.08*sin(world.x*3.+world.z))*(.82+.18*age),vec3(.16,.22,.26),.53*smoothstep(9.,33.,-eye.z));
 gl_Position=projectionMatrix*eye;
}`;
export const shootFragment=`
varying vec3 c;
void main(){gl_FragColor=vec4(c,1.);}
`;

// A fixed threshold per point on the actual stone, not a projected image.
// Moist pockets colonise first. The edge advances with the shared bank reserve.
export function colonise(scene,terrain,uniforms){
 for(const name of ['Rocks','Ground']){
  const source=terrain.getObjectByName(name);
  const mat=new T.ShaderMaterial({uniforms,defines:name==='Rocks'?{STONE:1}:{},side:T.DoubleSide,
   depthWrite:false,polygonOffset:true,polygonOffsetFactor:-.3,polygonOffsetUnits:-1,
   vertexShader:`varying vec3 world,n;
    void main(){world=(modelMatrix*vec4(position,1.)).xyz;n=normalize(mat3(modelMatrix)*normal);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 world,n;uniform float life;
   float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   float noiseAt(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
   void main(){
    if(world.y<-.338||world.y>4.8||world.z< -32.||length(world.xz)<.83)discard;
    vec2 p=world.xz+world.y*vec2(.31,.68);
    float up=clamp(normalize(n).y,0.,1.);
    float coarse=noiseAt(p*1.34),grain=noiseAt(p*52.);
    float field=.49*coarse+.26*noiseAt(p*5.1)+.14*noiseAt(p*18.)+.11*grain;
    #ifdef STONE
     float threshold=.94-.31*up-.405*min(life,.84)+.35*max(0.,1.-life*6.);
     vec3 tone=mix(vec3(.083,.128,.055),vec3(.44,.49,.216),grain*grain);
    #else
     float threshold=.98-.22*up-.42*min(life,.86)+.33*max(0.,1.-life*4.);
     vec3 tone=mix(vec3(.092,.119,.061),vec3(.257,.31,.137),grain*.65+coarse*.35);
    #endif
    if(field<threshold||up<.13||life<.018)discard;
    float edge=smoothstep(0.,.095,field-threshold);
    gl_FragColor=vec4(tone*(.51+.52*up)*(.71+.29*edge),1.);
   }`
  });
  const mesh=new T.Mesh(source.geometry,mat);
  mesh.matrixAutoUpdate=false;mesh.matrix.copy(source.matrixWorld);mesh.renderOrder=-10;
  scene.add(mesh);
 }
}
