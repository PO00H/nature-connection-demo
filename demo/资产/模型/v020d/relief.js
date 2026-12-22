import * as T from 'three';

// Eroded outcrops between the existing distant cliff groups. Every row
// describes a peak in screen coordinates, its camera distance in metres,
// projected half-width and the lean of the joint. No added per-frame draws.
function outcrops(extra){
 const mass=[
  [.188,.388,119,.045,-.28],[.238,.445,104,.039,-.11],
  [.271,.434,91,.06,-.16],[.308,.406,85,.043,.21],
  [.28,.474,81,.052,.12],[.342,.49,107,.044,-.28],
  [.357,.391,168,.041,-.22],[.389,.435,146,.044,.15],
  [.647,.46,132,.03,.36],[.691,.417,125,.041,.34],
  [.716,.34,111,.021,.34],[.752,.382,102,.047,.18],
  [.788,.398,95,.031,-.15],[.64,.274,160,.025,.4]
 ];
 let seed=78689;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const points=[],indices=[],segments=22;
 for(const [u,v,z,width,lean] of mass){
  const radius=width*z/.683333,peak=1.07+(.591107-v)*z/1.220712;
  for(let c=0;c<5;c++){
   const x=(u-.5)*z/.683333+(c===0?0:(rnd()-.5)*radius*2.05);
   const centerZ=4.8-z+(c===0?0:(rnd()-.5)*1.8*radius);
   const top=peak-(c===0?0:(.12+.88*rnd())*radius);
   const size=radius*(c===0?.77:.16+.41*rnd());
   const spin=rnd()*6.28,twist=2*rnd()-1;
   const contour=Array.from({length:segments},()=>.87+.28*rnd());
   const rings=[0,.31,.53,.69,.8,.865,.9,.965,.989,1];
   for(let j=0;j<rings.length;j++){
    const f=rings[j],start=points.length/3;
    for(let i=0;i<segments;i++){
     const a=Math.PI*2*i/segments;
     const shape=Math.max(0,1.29-.45*f-(j===7?.12:0)-(j===8?.4:0)-(j===9?.84:0));
     const r=size*shape*contour[i]*(.93+.058*Math.sin(5*a+spin+f*3.2)+.14*rnd());
     const xx=r*Math.sin(a),zz=r*Math.cos(a);
     const h=(top+7)*(f-1)+(.51*twist*xx+.31*zz)+size*shape*(rnd()-.5)*.26;
     points.push(x+xx+lean*h,top+h,centerZ+zz+.16*twist*h);
     if(j>0){
      const A=start+i,B=start+(i+1)%segments;
      indices.push(A-segments,B-segments,A,A,B-segments,B);
     }
    }
   }
  }
 }
 extra?.append(points,indices);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setIndex(indices);g.computeVertexNormals();return g;
}

// V014 already contains the V007 ridges, but the view bake merged the
// more distant faces into the haze. Recover their relief once, in the same
// camera, without storing another mesh or running rock noise each frame.
export function cliffPass(renderer,scene,camera,extra){
 const src=scene.getObjectByName('Cliffs');
 const detail=new T.WebGLRenderTarget(1472,824);
 const shader=new T.ShaderMaterial({
  side:T.DoubleSide,
  vertexShader:`varying vec3 P,N;void main(){
   vec4 world=modelMatrix*vec4(position,1.);
   P=world.xyz;N=mat3(modelMatrix)*normal;
   gl_Position=projectionMatrix*viewMatrix*world;
  }`,
  fragmentShader:`
  varying vec3 P,N;
  float hash(vec2 p){
   vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
   a+=dot(a,a.yzx+19.19);
   return fract((a.x+a.y)*a.z);
  }
  float noise(vec2 p){
   vec2 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(hash(q),hash(q+vec2(1,0)),f.x),
              mix(hash(q+vec2(0,1)),hash(q+1.),f.x),f.y);
  }
  ${extra?.header??""}
  void main(){
   vec3 n=normalize(N);
   // Constant camera-space texel density even along grazing cliffs.
   vec2 st=gl_FragCoord.xy;
   vec2 q=mat2(.91,.39,-.39,.91)*st*.083+vec2(.041,.021)*P.z;
   float wall=noise(q*.22);
   float split=noise(q*.72+wall*1.34);
   float grain=noise(q*2.21+split);
   float stone=noise(q*vec2(4.3,2.57)+grain*2.1);
   float flakes=noise(st*.67+stone*1.37+split);
   float seam=abs(.65*split+.24*stone+.11*flakes-.5);
   float ledge=wall*.27+split*.23+grain*.22+.18*stone+.10*flakes;
   vec3 faceNormal=normalize(cross(dFdx(P),dFdy(P)));
   n=normalize(mix(n,faceNormal,.49)+vec3(1.14*split+stone-.99,grain+flakes-1.,0.)*.21);
   float facing=dot(n,normalize(vec3(.69,.89,-.24)));
   float warm=smoothstep(-.015,.67,facing+ledge*.49-.21);
   float crown=smoothstep(.31,.8,n.y+.29*ledge);
   float sun=noise((P.xy-vec2(.69,-.2)*P.y)*.074+P.zy*.035);
   float relief=clamp(ledge*.29+.481*warm+.17*sun+.119*flakes-.063*(1.-smoothstep(.0,.038,seam)),0.,1.);
   gl_FragColor=vec4(clamp((4.8-P.z-50.)/220.,.0,1.),relief,crown*(.26+.42*ledge+.32*flakes),1.);
   ${extra?.finish??""}
  }`
 });
 const terrain=new T.Mesh(src.geometry,shader);
 terrain.matrixAutoUpdate=false;terrain.matrix.copy(src.matrixWorld);terrain.frustumCulled=false;
 const rock=new T.Mesh(outcrops(extra),shader),valley=new T.Scene();
 valley.add(terrain,rock);
 const previous=renderer.getRenderTarget(),bg=renderer.getClearColor(new T.Color()),a=renderer.getClearAlpha();
 renderer.setRenderTarget(detail);renderer.setClearColor(0,0);renderer.clear();renderer.render(valley,camera);
 renderer.setClearColor(bg,a);renderer.setRenderTarget(previous);
 shader.dispose();rock.geometry.dispose();
 // The colour texture is the only part retained beyond setup.
 const cache=new T.FramebufferTexture(detail.width,detail.height);
 cache.magFilter=cache.minFilter=T.LinearFilter;
 renderer.setRenderTarget(detail);renderer.copyFramebufferToTexture(cache,new T.Vector2(0,0));
 renderer.setRenderTarget(previous);detail.dispose();
 return cache;
}
export const shade={
 header:`uniform float limitD; uniform sampler2D reliefD;`,
 ground:`
 if(gl_FragCoord.x>=limitD){
  float lightPhase=mix(bank,wood,top);
  float inPool=smoothstep(.44,.92,sun+.17*m.x);
  float opening=smoothstep(.21,.62,luma(lit));
  // Darker bases to the crown and trunk. Retain small highlights on the
  // upper surfaces and keep the bark's original ridge shadows legible.
  if(id==1.||id==2.){
   float foot=1.-smoothstep(.39,.67,uv.y);
   float woodKey=.69+.10*opening+.14*inPool-.137*foot;
   float edgeLight=m.x*m.x*inPool*(.7+.3*windowLight);
   lit=mix(lit,lit*vec3(1.,1.025,.975)*woodKey+vec3(.12,.103,.076)*edgeLight,wood*(1.-plant));
   // Broken lichen stains gather on protected bends, not across the polished ridges.
   vec2 bark=vec2(p.x+.39*sin(.93*p.y),p.y-.32*p.x);
   float grain=cloud(bark*vec2(29.,16.));
   float soak=.57*cloud(bark*vec2(2.12,1.51)+.47*grain)+.43*grain;
   float stain=smoothstep(.673,.79,soak+.16*m.y+.075*foot-.18*m.x);
   vec3 wet=lit*vec3(.62,.78,.50)+vec3(.025,.044,.008)*grain;
   lit=mix(lit,wet,stain*wood*(1.-plant)*(.54+.34*foot));
  }
  // Separate the occluded bank from the angled planes that receive direct sun.
  if(id>=3.&&id<=5.){
   float within=smoothstep(.14,.346,uv.y);
   float poolKey=smoothstep(.49,.91,sun+.16*m.x+.085*m.y);
   float light=.629-.18*hollow+.29*poolKey+.16*opening+.056*m.x;
   lit*=mix(1.,light,within*bank*(1.-plant));
   lit+=vec3(.102,.093,.065)*within*m.x*poolKey*bank*(1.-plant);
  }
  bool cliff=id==7.||id==0.;
  if(cliff){
   vec4 r=texture2D(reliefD,uv);
   float recede=smoothstep(.09,.84,r.x);
   float airy=windowLight*(.42+.58*sun);
   float sunward=smoothstep(.53,.91,r.y)*smoothstep(.22,.74,r.b+.17*r.g);
   vec3 valley=mix(vec3(.035,.064,.078),vec3(.208,.304,.411),recede);
   valley+=(r.g-.41)*mix(vec3(.218,.238,.25),vec3(.163,.20,.22),recede);
   valley+=vec3(.32,.305,.261)*sunward*(.15+.63*airy)*(1.-.76*recede);
   valley+=vec3(.084,.094,.089)*r.b*r.b*airy;
   float openingLeft=exp(-sq((uv.x-.30)*13.)-sq((uv.y-.588)*13.));
   float upperSlope=smoothstep(.29,.74,r.y+.16*r.b);
   valley*=.63+.40*windowLight;
   valley+=vec3(.092,.135,.184)*upperSlope*(1.-recede);
   float ledgeLight=smoothstep(.4,.71,r.y+.195*r.z);
   valley+=vec3(.66,.55,.39)*ledgeLight*openingLeft*(.049+r.b)*(.49+.82*sun);
   valley+=vec3(.071,.081,.089)*smoothstep(.49,.82,r.y)*(.71+.39*sun);
   float hazeDepth=smoothstep(.25,.55,r.x);
   valley=mix(valley,lit*.84,.94*hazeDepth);
   valley=mix(valley,vec3(.178,.261,.362),.25*(1.-openingLeft)*(.28+.72*windowLight));
   valley+=beam*air.g*(.37+.72*sky+.16*give);
   valley+=vec3(.09,.127,.17)*air.r*windowLight;
   float mask=smoothstep(.04,.21,c.b+.091-c.r)*r.a*(.32+.68*windowLight);
   // Blue skylight fills the joint shadows. Keep only a few exposed rims
   // on the right-facing edges where the next ridge falls away.
   float shadeLeft=(1.-smoothstep(.33,.51,uv.x))*sky;
   vec4 farSide=texture2D(reliefD,uv+vec2(.0017,.0051)*(.17+1.52*r.b));
   float crownLight=smoothstep(.016,.065,farSide.r+1.-farSide.a-r.r);
   float glint=crownLight*smoothstep(.44,.83,r.g*.32+.95*r.b)*openingLeft;
   float cracks=cloud(p*vec2(22.,14.)+r.g*.6);
   glint*=.17+.83*smoothstep(.41,.73,cracks+.13*r.g);
   glint+=.66*smoothstep(.58,.91,r.b*.88+r.g*.25)*openingLeft*(.43+.57*cracks);
   vec3 west=mix(lit*.37+valley*.62,vec3(.103,.127,.192),.372);
   west+=vec3(.674,.574,.411)*glint*(.57+.64*sun);
   vec3 east=(lit*.37+valley*.62)*(1.-.136*sky*windowLight);
   lit=mix(lit,mix(east,west,shadeLeft),mask*(.35+.65*sky)*(1.-plant));
  }
  float mid=smoothstep(.22,.34,uv.y)*(1.-smoothstep(.5,.7,uv.y));
  float groveShade=.71-.17*mid-.086*hollow+.145*opening+.194*inPool;
  lit*=mix(1.,groveShade,lightPhase*plant*(1.-.65*red));
  lit*=1.-.125*smoothstep(.29,.5,abs(uv.x-.5))*lightPhase;
  // Gentle highlight shoulder rather than a global exposure cut.
  lit/=1.+.33*max(vec3(0.),lit-.54)*lightPhase;
 }`,
 water:`
 if(gl_FragCoord.x>=limitD){
  float side=smoothstep(.21,.49,abs(uv.x-.5));
  float shallows=smoothstep(.15,.245,uv.y);
  float gleamZone=smoothstep(.39,.82,gladeSun+.21*field)*wave;
  lake*=mix(vec3(1.),vec3(.97,.99,.946)*(1.+.18*gleamZone-.21*side-.135*shallows),water);
  lake+=vec3(.094,.11,.049)*gleamZone*water*(.39+.73*chop);
 }`,
 lawn:`
 if(gl_FragCoord.x>=limitD){
  float edgeShade=smoothstep(.205,.47,abs(st.x-.5)+.058*(1.-st.y)+.10*(.46-sun));
  float sunPatch=smoothstep(.37,.83,sun);
  float lightKey=.945+.089*sunPatch-edgeShade*(.33-.19*sunPatch);
  outRgb*=mix(vec3(1.),vec3(1.,.984,.953)*lightKey,day.x);
 }`
};
