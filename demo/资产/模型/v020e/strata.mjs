// Coordinates describe the upper breaks of the escarpment in the V014
// lens. Patches are angular, leaning slabs. They only exist during setup.
function append(points,triangles){
 const ledges=[
  // x, y, distance, width, lean and bedding tilt
  [.215,.387,94,.022,.10,.26],[.254,.392,86,.030,-.12,-.16],
  [.278,.414,83,.027,-.08,-.24],[.318,.436,80,.024,.19,-.34],
  [.35,.489,90,.023,.27,-.08],[.322,.267,126,.034,.28,.25],
  [.373,.327,149,.037,-.15,.26],[.359,.458,107,.022,-.10,.31],
  [.658,.459,123,.019,.25,.17],[.699,.392,113,.031,.36,.48],
  [.737,.351,104,.034,.22,.34],[.774,.301,136,.039,-.08,.27],
  [.693,.246,172,.021,.32,.31],[.736,.187,156,.022,.34,.15],
 ];
 let seed=0x765c62aa;
 function rand(){return (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296}
 const sides=14;
 function crag(x,y,d,r,lean,pitch){
  const slope=(rand()-.5)*.43;
  const cut=Array.from({length:sides},()=>.86+rand()*.26);
  const strata=[0,.063,.19,.36,.47,.52,.7,.8,.86,.95,.99,1];
  const spin=rand()*.41;
  for(let k=0;k<strata.length;k++){
   const h=strata[k],start=points.length/3;
   const radius=r*([1.29,1.18,1.11,1.08,1.,1.014,.92,.91,.77,.81,.69,.06][k]);
   const slip=(rand()-.5)*r*.072;
   for(let j=0;j<sides;j++){
    const a=j*Math.PI*2/sides+spin;
    const curve=v=>Math.sign(v)*Math.pow(Math.abs(v),.64);
    const w=radius*cut[j]*(.964+.072*rand());
    const run=w*curve(Math.cos(a)),depth=.76*w*curve(Math.sin(a));
    const z=(h-1)*(y+4.)+pitch*run+slope*depth+r*(rand()-.5)*.125;
    points.push(x+run+lean*z+slip,y+z,4.8-d+depth+.04*z);
    const p=start+j,q=start+(j+1)%sides;
    if(k)triangles.push(p-sides,p,q-sides,q-sides,p,q);
    if(k===strata.length-1&&j>=2)triangles.push(start,p,p-1);
   }
  }
 }
 for(const [u,v,d,w,lean,tilt] of ledges){
  const x=(u-.5)*d/.683333,y=1.07+(.591107-v)*d/1.220712,r=w*d/.683333;
  crag(x,y,d,r,lean,tilt);
  // The subordinate, split faces are at different elevations on each shelf.
  for(let j=0;j<2;j++)crag(x+(j===1?1:-1)*r*(.76+.3*rand()),y-r*(.31+.96*rand()),
     d+r*(rand()-.75),r*(.23+.32*rand()),lean+.17*(rand()-.5),tilt+.21*(rand()-.5));
 }
}

// These functions run once on the actual cliff mesh in world coordinates.
// Intersect oblique bedding and near-vertical joints. Closest and second
// closest cell distances give thin recessed fissures instead of noise dots.
const header=`
 vec2 block(vec2 p){
  vec2 cell=floor(p),f=fract(p);
  float a=8.,b=8.,seed=0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
   vec2 l=vec2(i,j);
   float v=hash(cell+l);
   vec2 r=l-f+.15+.70*vec2(v,hash(cell+l+vec2(57.,18.)));
   float d=dot(r,r);
   if(d<a){b=a;a=d;seed=v;}else b=min(b,d);
  }
  return vec2(sqrt(b)-sqrt(a),seed);
 }`;
const finish=`
  vec2 axis=vec2(P.x+.44*P.z,P.y-.24*P.x+.19*P.z);
  vec2 fold=vec2(wall,split)*.47+.19*grain+.078*stone;
  vec2 strata=block(axis*vec2(.316,.176)+fold*.49);
  vec2 slab=block(axis*vec2(.69,.94)+fold*.71);
  float joint=smoothstep(.021,.077,strata.x+.03*(flakes-.5));
  float fine=smoothstep(.005,.067,slab.x);
  float plate=noise(axis*vec2(.49,2.1)+vec2(.41*grain,.26*split));
  float band=smoothstep(.41,.67,plate+.21*(grain-.5));
  float faceV=dot(normalize(.76*faceNormal+.24*n),normalize(vec3(.78,.82,-.14)));
  float fracture=joint*(.57+.43*fine);
  float facet=clamp(.175+.235*faceV+.19*strata.y+.118*slab.y+.081*band+
                  .088*grain+.097*stone+.122*flakes-(.025+.125*wall)*(1.-fracture),.03,1.);
  float sunward=smoothstep(.31,.88,faceV+.22*(strata.y-.5)+.19*ledge);
  float clean=smoothstep(.16,.88,.94*n.y+.37*faceNormal.y+.27*plate);
  float edge=clean*sunward*(.26+.48*joint+.26*fine)*(.19+.48*wall+.33*stone)*(.65+.65*flakes);
  gl_FragColor=vec4(clamp((4.8-P.z-60.)/146.,.005,.99),facet,edge,1.);
`;
export const escarpment={append,header,finish};

export const cliffs=`
 if(gl_FragCoord.x>=limitE && (id==7.||id==0.)){
  vec4 k=texture2D(ridgeE,uv);
  float plane=k.g;
  float farBank=smoothstep(.12,.76,k.r);
  float east=smoothstep(.52,.69,uv.x);
  float gap=exp(-sq((uv.x-.302)*10.7)-sq((uv.y-.58)*9.5));
  float sunRight=exp(-sq((uv.x-.688)*11.3)-sq((uv.y-.547)*8.8));
  float cap=exp(-sq((uv.x-.266)*13.)-sq((uv.y-.614)*16.));
  vec4 higher=texture2D(ridgeE,uv+vec2(.0015,.0031)*(k.b+.49));
  float ridge=smoothstep(.029,.091,higher.r+1.-higher.a-k.r);
  float copper=ridge*smoothstep(.28,.68,plane)*(.11+.89*k.b);
  float edge=(k.b*.86+copper*.81)*(.21+.91*gap+.29*cap+.56*sunRight);
  vec3 face=vec3(.082,.129,.179)+vec3(.37,.365,.333)*(plane-.43);
  face+=vec3(.13,.085,.031)*smoothstep(.56,.89,plane)*gap;
  face+=vec3(1.21,1.062,.824)*edge*(.21+.79*sky)*(.7+.36*sun);
  face+=east*vec3(.078,.15,.221)*(.58+.42*sky)*(.735+.54*sun);
  vec3 mistColor=mix(vec3(.159,.221,.298),vec3(.249,.395,.543),east);
  face=mix(face,mistColor,.19+.58*farBank);
  face+=beam*air.g*(.37+.45*sky)+vec3(.076,.128,.162)*air.r*sunRight*(.38+.62*sky);
  float glade=max(gap+.38*cap,sunRight);
  float amount=(.21+.67*smoothstep(.01,.67,glade))*(.47+.53*sky);
  float guard=smoothstep(.029,.205,c.b+.073-c.r)*(1.-plant);
  lit=mix(lit,face,k.a*guard*amount);
 }`;