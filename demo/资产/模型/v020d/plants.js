import * as T from 'three';
import {garden,stride} from './habitat.mjs';

const vertexShader=`
 attribute vec3 pivot,bed;
 attribute vec4 eventD;
 uniform vec4 season;
 varying vec3 lightN,leaf;
 varying vec2 local;
 varying vec3 site;
 varying float form;
 void main(){
  float t=season.x,life=season.y,draw=season.z,give=season.w;
  float type=eventD.z;
  float g=smoothstep(eventD.x,eventD.x+eventD.y,life);
  vec3 delta=position-pivot;
  vec3 p=pivot+delta*g;
  vec3 n=normal;
  float v=bed.z;
  float seed=eventD.w;
  // The edge of a young leaf stays folded along its midrib. Flattening and
  // rotation follow emergence, with a small secondary response on exhalation.
  if(type==1.||type==2.||type==3.||type==5.||type==7.||type==10.){
   float tip=uv.y;
   float f=1.-g,fold=f*.90;
   if(type==5.)fold+=.19-.17*give;
   p.y+=length(delta.xz)*g*fold;
   p.xz-=delta.xz*g*fold*.61;
   p+=n*(g*tip*.003*draw*sin(t*2.+seed*6.));
   n=normalize(n+vec3(.12,0.,.085)*sin(t*1.33+seed*8.+v)*tip*(.36+draw));
  }
  #ifdef POND
   float buoy=.008*sin(t*1.38+v)+.0045*sin(.74*t+v*5.);
   float f=sin(v*2.3+.92*t);
   p.x+=.010*f*(1.+draw)-sign(p.x)*draw*.023;
   p.z+=.018*cos(t*.84+v)+draw*.041;
   p.y+=buoy+.004*give;
   if(type==4.){
    p.y+=g*uv.y*(.021*(1.-g)+.006*f+.009*give)*(.45+sin(uv.x+v));
    n=normalize(n+vec3(.085,.0,.058)*f*(.31+draw));
   }
   #ifdef REFLECTED
    float h=max(.0,p.y+.35);
    p.y=-.70-p.y-.012;
    p.x+=sin(t*2.4+p.z*5.+p.y*96.)*(.005+.067*h);
    p.y+=.004*cos(19.*p.x+5.4*p.z-t*2.);
   #endif
  #else
   float height=max(.0,p.y+.08);
   float flutter=sin(t*1.42+v+height*1.7)+.37*sin(2.02*t-p.z*3.8+v+height*4.);
   float flex=(.0048+.016*draw)*flutter;
   float bend=(flex-.043*sign(p.x)*draw)*min(1.8,height)*bed.x;
   p.x+=bend;
   p.y-=abs(bend)*.22;
   p.z+=height*bed.x*(.0045*cos(v+.74*t)+.012*draw);
   if(type==10.)p.x+=g*uv.y*(.021+.08*draw)*sin(t*2.+v*9.);
  #endif
  local=uv; lightN=n; form=type;
  site=p;
  leaf=vec3(seed,bed.y,g);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`;
const fragmentShader=`
 varying vec3 lightN,leaf,site;
 varying vec2 local;
 varying float form;
 uniform vec4 season;
 uniform sampler2D grainD,baseD,metricD;
 float fogNoise(vec2 p){return texture2D(grainD,p*(1./256.)).r;}
 void main(){
  float t=season.x,draw=season.z,send=season.w;
  float seed=leaf.x,age=leaf.z;
  vec3 N=normalize(lightN);
  vec3 eye=normalize(vec3(0.,1.07,4.8)-site);
  vec3 sun=normalize(vec3(.64,1.,-.42));
  float back=max(.0,-dot(N,eye));
  float up=N.y;
  float ab=abs(dot(N,sun));
  vec2 q=site.xy*vec2(3.8,2.8)-site.zy*vec2(.73,.41)+vec2(.032*t,.095*draw);
  float blotch=fogNoise(q)+.42*fogNoise(q*2.23)+.17*fogNoise(q*6.87);
  float spot=smoothstep(.68,1.16,blotch);
  float key=spot*(.84+.16*send);
  float u=local.x,v=local.y;
  float flecks=fogNoise(site.xy*115.+site.zy*39.);
  float type=floor(form+.5);
  vec3 c;
  #ifdef POND
   vec2 at=gl_FragCoord.xy/vec2(2944.,1648.);
   if(texture2D(baseD,at).a>.5)discard;
   if(type==4.){
    float ridge=abs(sin(10.*u+.34*sin(5.*v+u*4.)*v));
    float rib=(1.-smoothstep(.01,.17+fwidth(ridge)*.26,ridge))*(1.-smoothstep(.76,1.,v));
    float edge=smoothstep(.915,.991,v);
    vec3 pigment=mix(vec3(.122,.266,.079),vec3(.34,.462,.15),seed);
    pigment+=vec3(.035,.044,.013)*sin(u*14.)*(.3+.7*v);
    pigment+=vec3(.039,.049,.016)*flecks;
    float gloss=pow(max(.001,dot(reflect(-sun,N),eye)),16.);
    float upright=max(.0,dot(N,sun));
    c=pigment*(.71+.68*upright)*(.77+.77*key)*leaf.y;
    c+=vec3(.11,.118,.042)*(.75*rib+.66*edge+.48*(1.-v));
    c+=vec3(.36,.464,.394)*(gloss*(.54+.57*key)+.125*edge);
    c+=vec3(.026,.059,.027);
   }else if(type==5.){
    c=mix(vec3(.87,.683,.309),vec3(.99,.98,.938),smoothstep(.04,.49,v));
    c*=.47+.19*key+.22*ab+.128*v+.07*seed;
    c+=vec3(.075,.094,.129)*(1.-.77*ab);
   }else if(type==6.){
    c=vec3(.991,.75,.147)*(.69+.28*v);
   }else c=vec3(.238,.318,.107)*(.52+.51*ab);
   #ifdef REFLECTED
    float depth=max(.0,-site.y-.35);
    float ripples=.55+.45*sin(site.y*330.+site.x*4.+t*2.);
    if(depth>.033+.19*ripples)discard;
    c=mix(vec3(.032,.068,.049),c*.72,.51+.29*ripples);
    gl_FragColor=vec4(c,(.65-.33*ripples)*exp(-3.6*depth));
    return;
   #endif
  #else
   // Tip light, fine rib, translucent edges and occluded rosette centres.
   float midrib=1.-smoothstep(.015,.096+min(.16,fwidth(u)*.22),abs(u));
   float fine=pow(max(0.,cos((v-.22*abs(u))*46.)),11.);
   float edge=smoothstep(.82,1.,abs(u));
   float translucency=ab*(.57+.43*back);
   float glint=pow(max(.0,dot(reflect(-sun,N),eye)),10.);
   float light=leaf.y*(.72+.56*key+.105*flecks);
   if(type==10.){
    float z=texture2D(metricD,gl_FragCoord.xy/vec2(2944.,1648.)).a*150.;
    if(4.8-site.z>z+1.1)discard;
    c=mix(vec3(.032,.084,.024),vec3(.226,.291,.049),seed);
    c=c*(.54+.78*ab)*light+vec3(.062,.087,.102);
    c+=vec3(.21,.17,.056)*edge*key;
   }else if(type==0.){
    vec3 bark=mix(vec3(.119,.073,.046),vec3(.273,.185,.099),seed);
    c=bark*(.69+max(0.,dot(sun,N))*(.94+key))*(.68+.38*flecks);
    c+=vec3(.103,.076,.04)*key*pow(1.-abs(dot(eye,N)),3.);
   }else if(type==8.){
    c=vec3(.295,.352,.081)*(.64+.42*ab)*light;
   }else if(type==9.){
    float rib=1.-smoothstep(.01,.197,abs(sin(u*8.+.17*sin(v*5.))));
    float pin=pow(.5+.5*cos(v*73.+.7*sin(13.*u)),4.);
    vec3 albedo=mix(vec3(.094,.166,.053),vec3(.349,.396,.125),seed);
    c=albedo*(.49+.69*ab+.18*key)*(.84+.2*flecks);
    c+=vec3(.104,.122,.063)*(.82*rib+.21*pin+.48*smoothstep(.97,1.,v));
    c+=vec3(.088,.096,.076)*(key*.3+glint);
   }else if(type==7.){
    c=mix(vec3(.167,.068,.024),vec3(.432,.252,.089),seed)*(.58+.86*ab)*light;
   }else{
    vec3 base;
    if(type==1.){
     base=mix(vec3(.038,.092,.049),vec3(.216,.257,.063),seed);
     base=mix(base,vec3(.33,.126,.033),smoothstep(.77,.94,seed));
    }else if(type==2.){
     base=mix(vec3(.084,.211,.081),vec3(.312,.411,.130),seed);
    }else{
     base=mix(vec3(.077,.135,.062),vec3(.312,.363,.106),seed);
    }
    c=base*light*(.75+.88*translucency+.15*up+.18*v);
    c+=vec3(.179,.198,.081)*light*(midrib*.54+.18*fine+.58*edge)*(.63+.37*key);
    c+=vec3(.198,.229,.187)*glint*key;
    c+=vec3(.319,.302,.103)*key*key*(.35+.84*edge)*translucency*leaf.y;
    c+=vec3(.039,.052,.019)*(1.-age);
    c+=vec3(.022,.031,.023);
    if(type==1.)c+=vec3(.33,.25,.067)*glint+.026*flecks*translucency;
    c+=vec3(.105,.119,.063)*(1.-abs(dot(eye,N)))*(.29+.61*spot);
   }
   float height=smoothstep(-.035,.255,site.y);
   c*=.56+.44*height;
  #endif
  gl_FragColor=vec4(c,1.);
 }`;
function geometry(data){
 const g=new T.BufferGeometry(),buffer=new T.InterleavedBuffer(data.vertices,stride);
 for(const [key,width,offset] of [['position',3,0],['pivot',3,3],['normal',3,6],['uv',2,9],['eventD',4,11],['bed',3,15]]){
  g.setAttribute(key,new T.InterleavedBufferAttribute(buffer,width,offset));
 }
 g.setIndex(new T.BufferAttribute(data.indices,1));
 return g;
}
export function planting(base,texture,metric,twigs){
 const beds=garden(twigs),lake=geometry(beds.lake);
 const phase={value:new T.Vector4()},tall={value:new T.Vector4()};
 function mesh(g,defines={},season=phase){
  const reflect=!!defines.REFLECTED;
  const obj=new T.Mesh(g,new T.ShaderMaterial({
   vertexShader,fragmentShader,side:T.DoubleSide,defines,transparent:reflect,
   depthWrite:!reflect,depthTest:!reflect,forceSinglePass:true,
   uniforms:{season,grainD:texture,metricD:metric,baseD:{value:base.texture}}
  }));
  obj.frustumCulled=false;
  return obj;
 }
 return {phase,tall,pond:mesh(lake,{POND:1}),mirror:mesh(lake,{POND:1,REFLECTED:1}),
  thicket:mesh(geometry(beds.bush),{},tall),fern:mesh(geometry(beds.fern))};
}
