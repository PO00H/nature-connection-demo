import * as T from 'three';

// One static draw in depth order. All segments use world-space attachment
// points, including the branch ends on which each young leaf unfolds.
export function planting(rows,blades,uniforms,compactFrom=rows.length,bankLight="",glade=false){
 const offsets=[],upright=[];
 for(let i=0;i<blades.length;){
  if(glade){
   const width=blades[i+7],count=width===2?10:21;
   let peak=0;
   for(let k=i+9;k<i+8+3*count;k+=3)peak=Math.max(peak,blades[k]);
   if(peak>.065&&peak<.17)upright.push([i,peak]);
  }
  offsets.push(i);i+=8+(blades[i+7]===2?30:63);
 }
 // Build once in typed storage to avoid large transient arrays of JS numbers.
 const ranges=[];
 let vertices=new Float32Array(rows.length*30),indices=new Uint32Array(rows.length*12);
 let used=0,faces=0,compact=false,light=1;
 let seed=22010;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const polar=(a,r,h)=>new T.Vector3(r*Math.cos(a),h,r*Math.sin(a));
 function point(root,d,t,start,span,color){
  if(used+12>vertices.length){
   const next=new Float32Array(Math.max(1024,vertices.length*2));next.set(vertices);vertices=next;
  }
  vertices[used++]=root.x;vertices[used++]=root.y;vertices[used++]=root.z;
  vertices[used++]=d.x;vertices[used++]=d.y;vertices[used++]=d.z;
  vertices[used++]=t;vertices[used++]=start;vertices[used++]=span;

  for(let c=0;c<3;c++)vertices[used++]=color[c]*light;
 }
 function quad(i,w){
  if(faces+6>indices.length){
   const next=new Uint32Array(Math.max(512,indices.length*2));next.set(indices);indices=next;
  }
  indices[faces++]=i-w-1;indices[faces++]=i-w;indices[faces++]=i;
  indices[faces++]=i-w-1;indices[faces++]=i;indices[faces++]=i-1;
 }
 function strip(root,d,width,start,span,color,stem=false){
  const side=new T.Vector3(-d.z,0,d.x).normalize();
  const steps=compact?(stem?1:2):5;
  for(let i=0;i<=steps;i++){
   const t=i/steps,fold=Math.sin(t*Math.PI);
   const p=d.clone().multiplyScalar(t);
   if(!stem)p.y+=width*fold*.81;
   const r=width*(stem?1-.74*t:.01+fold**.72);
   for(const sign of [-1,1])point(root,p.clone().addScaledVector(side,r*sign),t,start,span,color);
   if(i)quad(used/12-1,2);
  }
 }
 const bark=[.41,.30,.185],olive=[.49,.64,.28],jade=[.31,.53,.245];
 for(let i=0;i<rows.length;i+=7){
  const [x,y,z,h,a,start,kind]=rows.subarray(i,i+7);
  const center=glade&&Math.abs(x/(4.8-z))<.31;
  compact=i>=compactFrom&&!(center&&kind<=5)&&kind!==8;
  light=compact?(.9+.15*Math.sin(2.2*x-1.6*z)+.09*Math.cos(5*z)):1;
  ranges.push({z,first:faces});
  const root=new T.Vector3(x,y-.004,z);
  if(kind===0||kind===8){
   const highlight=kind===8;
   const pick=rand();
   const [k,peak]=highlight?upright[Math.floor(pick*upright.length)]:[offsets[Math.floor(pick*offsets.length)],1];
   const w=blades[k+7],n=w===2?5:7;
   const stretch=highlight?h/peak:h*(center?(Math.abs(x/(4.8-z))<.037?1.86:1.13):1);
   const breadth=highlight?Math.min(1.8,stretch*.92):h;
   const angle=glade
    ? .74*Math.sin(x*3+z*2)+.44*Math.cos(x*6-z*4)+(a-Math.PI)*.92
    : .5*Math.sin(x*3+z*2)+a*.56-1.75;
   const c=Math.cos(angle),s=Math.sin(angle);
   const tint=rand()<.46?[.66,.74,.35]:olive;
   const across=compact?2:w;
   for(let j=0;j<n;j+=compact?(n-1)/2:1)for(let b=0;b<w;b+=compact?w-1:1){
    const l=k+8+3*(j*w+b);
    const dx=blades[l],dy=blades[l+1],dz=blades[l+2];
    point(root,new T.Vector3((c*dx-s*dz)*breadth,dy*stretch,(s*dx+c*dz)*breadth),j/(n-1),start,.32,tint);
    if(j&&b)quad(used/12-1,across);
   }
  }else if(kind===7){
   // Tussocks: slightly bowed blades, with low outer leaves draping over the water.
   for(let j=0;j<7;j++){
    const dir=a+j*2.4,lean=.19+1.05*rand(),len=h*(.63+.65*rand());
    const side=polar(dir+Math.PI/2,1,0),width=.004+rand()*.006;
    const color=j%3===0?[.66,.73,.35]:[.47,.62,.295];
    for(let m=0;m<=4;m++){
     const t=m/4,offset=polar(dir,len*lean*t*t,len*t*(1.32-.88*lean*t*t));
     for(const sign of [-1,1])point(root,offset.clone().addScaledVector(side,sign*width*(1.-t*t)),t,start+.006*j,.325,color);
     if(m)quad(used/12-1,2);
    }
   }
  }else if(kind===6){
   // Broad leaves spread from the same crown close to the ground.
   for(let j=0;j<7;j++){
    const len=h*(.48+.56*rand());
    strip(root,polar(a+2.4*j,len,len*(.22+.64*rand())),len*(.14+.13*rand()),start+.011*j,.21,j%3?jade:olive);
   }
  }else if(kind===5){
   // Arching fern. Each pair of pinnae starts when the rachis reaches its node.
   for(let j=0;j<(compact?5:7);j++){
    const dir=a+j*2.4,len=h*(.68+.46*rand()),rise=.49+.51*rand();
    let prev=root;
    for(let m=1;m<=8;m++){
     const f=m/8,birth=start+.024*(m-1);
     const tip=root.clone().add(polar(dir,len*f*.84,len*rise*(1.65*f-1.13*f*f)));
     strip(prev,tip.clone().sub(prev),.003,birth,.024,olive,true);
     if(m>1)for(const sign of [-1,1]){
      const size=len*(.045+.22*Math.sin(f*Math.PI));
      strip(tip,polar(dir+sign*(1.31-.52*f),size,size*(.41-.52*f)),
        size*.19,birth+.024,.104,m<5?jade:[.58,.69,.30]);
     }
     prev=tip;
    }
   }
  }else if(kind===4){
   const axis=polar(a,h*.25,h),bud=root.clone().add(axis);
   strip(root,axis,.005,start,.165,olive,true);
   for(let k=0;k<6;k++)strip(bud,polar(a+k*1.047,.029,.012),.011,start+.165,.115,[1,.91,.64]);
  }else{
   const tall=kind===3;
   for(let j=0;j<(compact?(tall?2:4):(tall?3:6));j++){
    const dir=a+j*2.4;
    const axis=polar(dir,h*(tall?.21:.49)*(.54+rand()*.52),h*(j?.48+.48*rand():1));
    strip(root,axis,h*.013,start,.208,bark,true);
    for(let b=0;b<6;b++){
     const t=.32+.13*b,angle=dir+2.39*b;
     const joint=root.clone().addScaledVector(axis,t);
     const limb=polar(angle,h*(.22+.17*rand())*(1-.38*t),h*(.09+.12*rand()));
     const begin=start+.208*t;
     strip(joint,limb,.007*h,begin,.10,bark,true);
     for(let k=0;k<11;k+=compact?2:1){
      const f=.16+.083*k,size=h*(compact?1.29:1)*(tall?.106:.19)*(.64+.66*rand());
      const leaf=polar(angle+((compact?k/2:k)%2?1:-1)*(.5+rand()),size,size*(rand()-.35));
      const tint=kind===2&&rand()<.24?[.69,.565,.235]:rand()<.55?jade:olive;
      strip(joint.clone().addScaledVector(limb,f),leaf,size*(tall?.19:.32),begin+.10*f,.105,tint);
     }
    }
   }
  }
 }
 const g=new T.BufferGeometry(),data=new T.InterleavedBuffer(vertices.slice(0,used),12);
 for(const [i,name] of ['position','delta','growth','tone'].entries())g.setAttribute(name,new T.InterleavedBufferAttribute(data,3,i*3));
 // Preserve deterministic leaf variations while interleaving the two depth-sorted plots.
 const sorted=new (data.count>65535?Uint32Array:Uint16Array)(faces);
 ranges.forEach((r,i)=>{r.end=ranges[i+1]?.first??faces});
 let cursor=0;
 for(const r of ranges.sort((a,b)=>a.z-b.z)){
  for(let i=r.first;i<r.end;i++)sorted[cursor++]=indices[i];
 }
 g.setIndex(new T.BufferAttribute(sorted,1));
 const mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms,defines:{MIST:Boolean(bankLight),GLADE:glade},side:T.DoubleSide,depthWrite:false,
  vertexShader:`
   attribute vec3 delta,growth,tone;
   uniform float life,clock,wind;
   varying vec3 pigment;
   ${bankLight}
   void main(){
    float t=growth.x;
    float age=clamp((life-growth.y)/growth.z,0.,1.);
    float reach=min(1.,age/max(t,.001));
    vec3 p=position+delta*reach;
    float flex=max(0.,delta.y)*reach;
    p.x+=flex*flex*(.018*sin(clock*1.5+p.x*2.+p.z)-.047*wind)*step(.30,growth.z);
    float sun=smoothstep(-.66,.71,.61*sin(p.x*5.+p.z*3.)+.34*cos(p.z*11.-p.x*2.)+.22*sin(16.*p.x+6.*p.z));
    pigment=tone*mix(vec3(.45,.58,.62),vec3(1.05,1.,.85),sun)*(.47+.53*t);
    pigment=mix(pigment,vec3(.17,.23,.29),.13);
    #ifdef MIST
     float lit=glade(p);
     #ifdef GLADE
      float hue=fract(sin(dot(position.xz,vec2(73.21,31.7)))*2537.12);
      vec3 tip=mix(vec3(.44,.589,.265),vec3(.745,.77,.402),.69*hue);
      vec3 green=mix(vec3(.109,.167,.07),tip,pow(t,1.16));
      float blade=step(.30,growth.z);
      vec3 plant=mix(tone*(.41+.55*t),green,blade);
      plant*=mix(vec3(.56,.73,.66),vec3(1.04,1.01,.82),lit)*(.73+.23*sun+.14*hue);
      plant+=vec3(.052,.041,.015)*lit*lit*t*t;
      pigment=mix(plant,haze(plant,p),.31);
     #else
     float fresh=clamp(tone.g*1.35,0.,1.);
     vec3 cool=tone*vec3(.66,1.01,1.36)+vec3(.034,.072,.087);
     vec3 warm=tone*vec3(1.04,1.04,.98)+vec3(.024,.031,.05);
     float back=smoothstep(6.,21.,-p.z);
     vec3 leaf=mix(cool,warm,lit*(.88-.25*back));
     float rootShade=mix(.36,1.04,smoothstep(0.,.94,t));
     float waterEdge=smoothstep(-.33,.02,p.y);

     leaf*=rootShade*(.745+.25*sun+.13*lit)*mix(.71,1.,waterEdge);
     pigment=haze(mix(pigment,leaf,.51+.49*fresh),p);
     #endif
    #endif
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:'varying vec3 pigment;void main(){gl_FragColor=vec4(pigment,1.);}'
 }));
 mesh.frustumCulled=false;mesh.renderOrder=1;
 return mesh;
}
