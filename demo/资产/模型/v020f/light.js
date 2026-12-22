import {shade as previous} from '../v020e/patina.js?rev=1';
import {fogInterval} from './signal.mjs';

const header=`
 uniform float bankCut;
 uniform vec4 nearF,middleF,farF,whereF,groveF,palmF,readyF,inlandF;
 uniform vec4 delayF[16];
 float softF(float z){return exp(-z*z);}
 vec4 echoF(float u){
  float t=clamp(u,0.,.9999)*15.;
  int k=int(t);
  return mix(delayF[k],delayF[k+1],fract(t));
 }
`;

// The volume texture already integrates the view ray up to the actual
// surface. Pull the lit strata inwards or let the sun open in the canopy.
// Only local highlights respond, so the entire exposure does not oscillate.
const ground=`
 if(gl_FragCoord.x>=bankCut){
  float tF=groveF.w;
  float rightF=smoothstep(.42,.58,uv.x);
  float sideF=rightF*2.-1.;
  float middleSide=mix(middleF.z,middleF.w,rightF);
  float farSide=mix(farF.z,farF.w,rightF);
  float onBank=softF((uv.y-.372)*9.55);
  float lowF=softF((uv.y-.327-.029*abs(uv.x-.49))*17.);
  float airF=softF((uv.y-.669)*2.69);
  vec2 qF=vec2(uv.x*18.+sideF*middleF.x*.87-.23*tF,uv.y*34.-.18*tF);
  float veilF=cloud(qF+vec2(.21*sun,1.13*uv.x));
  float dapF=smoothstep(.34,.71,.79*veilF+.21*sun);
  float seamF=softF((uv.x-.702)*12.)*softF((uv.y-.334)*26.)*whereF.x
             +softF((uv.x-.223)*10.9)*softF((uv.y-.373)*18.)*whereF.y;
  float pastureF=groveF.x*softF((uv.x-.371)*9.)*softF((uv.y-.36)*16.);
  float baseF=groveF.y*softF((uv.x-.545)*6.5)*softF((uv.y-.482)*10.);
  float memoryF=readyF.x*softF((uv.x-.70)*14.)*softF((uv.y-.336)*30.)
    +readyF.y*softF((uv.x-.222)*10.9)*softF((uv.y-.378)*22.);
  float spotF=seamF+pastureF+.76*baseF+.18*memoryF;
  float ridgeF=clamp(.11+.47*m.x+.21*m.y+.73*plant,.16,1.);
  vec3 greenF=mix(vec3(.15,.27,.158),vec3(.335,.351,.096),bank);
  vec3 dewF=mix(vec3(.149,.286,.268),greenF,.21+.77*middleF.y);
  lit+=dewF*spotF*(.24+.76*dapF)*ridgeF*(.42+.93*lum);
  float windward=middleSide*(.16+.84*middleF.y);
  float shadeF=softF((uv.x-.5)*6.7);
  float wakeF=onBank*(1.-.72*shadeF)*windward;
  lit+=vec3(.129,.132,.027)*wakeF*dapF*ridgeF*(.5+.5*plant);
  // Small, cool curls of moving damp air at the waterline. They settle
  // over the shaded bank and dissolve as warm light travels away.
  float fogBandF=lowF*(1.-.74*shadeF)*(1.-.58*plant);
  float mistF=fogBandF*(.18+.82*dapF)*(.33+air.b+.32*air.r);
  float gatherF=.26*nearF.x+.69*middleF.x+.46*middleSide*middleF.x;
  float lobeF=uv.x-.48-.22*(uv.y-.43);
  float reachF=softF((abs(lobeF)-.22+.042*farF.x)*9.7);
  float eddyF=cloud(vec2(uv.x*19.62+sideF*1.14*farF.x-tF*.116,uv.y*14.59-tF*.088));
  float inhaleF=farF.x*(.3+.88*farSide);
  float valleyF=reachF*softF((uv.y-.559)*5.9)*inhaleF*(.28+.72*eddyF);
  float visibleF=clamp(air.r*1.74+.35*air.b,.07,1.)*(1.-.81*plant);
  lit=mix(lit,vec3(.371,.582,.64),min(.285,mistF*gatherF*.51));
  lit=mix(lit,vec3(.437,.637,.759),min(.205,.31*valleyF*visibleF));
  float shaftF=air.g*airF*(.38+.82*farSide)*(.37+.63*smoothstep(.12,.85,sun+.11*veilF));
  float edgeF=farF.y*(.32+.68*wood);
  float exposureF=edgeF*(.175+.93*groveF.z);
  float boughF=(id==1.||id==2.)?1.:0.;
  float translucenceF=(.22+.78*airF)*dapF;
  vec3 rayF=vec3(.176,.166,.092)*shaftF*(.12*farF.x+.88*exposureF);
  rayF+=vec3(.11,.144,.139)*air.r*farF.x*farSide*airF*(.3+.7*dapF);
  float bladeF=(plant*.87+boughF*(.21+.79*m.x))*(.26+.74*farSide);
  rayF+=vec3(.206,.191,.061)*exposureF*bladeF*translucenceF;
  // Let two existing gaps in the crown catch and release the sunlight.
  // Restrict the open shafts by the baked shadow and depth in the fog pass.
  float axisF=uv.x-.248*(uv.y-.74)+.011*(eddyF-.5)-.005*farF.y;
  float gapF=softF((axisF-.704)*21.)+.32*softF((axisF-.761)*32.)
    +.56*softF((axisF-.314)*26.);
  float travelF=.46+.54*smoothstep(.2,.77,.62*eddyF+.38*dapF);
  float lightF=farF.y*(.29+.86*farSide)*(.42+.58*wood)*travelF;
  float raysF=(.264*air.g+gapF*(.234+.54*air.g)*visibleF)*lightF*airF;
  rayF+=vec3(.91,.836,.614)*raysF;
  float lockF=softF((uv.x-.55)*4.2)*boughF;
  rayF+=vec3(.157,.135,.061)*lockF*m.x*lightF*(.32+.68*dapF);
  lit+=rayF/(1.+3.2*max(vec3(0.),lit-.27));
 }
`;

const lawn=`
 if(gl_FragCoord.x>=bankCut){
  float east=smoothstep(.42,.58,st.x);
  float passing=mix(nearF.z,nearF.w,east);
  float band=sin(8.41*st.x+4.23*st.y-.75*groveF.w);
  float lawnPatch=sunbreak(vec2(st.x*13.2+nearF.x*.62*(east*2.-1.),st.y*3.62+.45*band));
  float blade=smoothstep(.016,.132,c.g-.85*c.r)*c.a;
  float age=smoothstep(.03,.33,day.x);
  float w=passing*lawnPatch*age*(.51+.49*band);
  outRgb+=w*blade*(nearF.y*vec3(.143,.126,.025)+nearF.x*vec3(.027,.049,.037));
 }
`;
export const shade={...previous,fogInterval,header:previous.header+header,
 ground:previous.ground+ground,lawn:previous.lawn+lawn};

// Couple transport with the actual reflective normal before ray tracing.
// The 16 taps encode the last 1.5 seconds of both directional envelopes.
const wake=`
 vec3 pearlF=vec3(0.);
 if(gl_FragCoord.x>=bankCut){
  float east=smoothstep(.436,.564,uv.x);
  vec2 palm=mix(palmF.xy,palmF.zw,east);
  vec2 home=vec2(clamp(palm.x,.33,.67),clamp(1.-palm.y,.176,.233));
  vec2 to=uv-home;
  vec2 run=to*vec2(3.58,7.65)+vec2(.063*bend.y,.045*bend.x);
  float dist=length(run);
  float jitter=.11*(field-.5)+.057*(tiny-.5);
  float reach=dist+jitter;
  vec4 fromHand=echoF(reach);
  vec4 toHand=echoF(1.-reach);
  float giving=mix(fromHand.x,fromHand.y,east);
  float taking=mix(toHand.z,toHand.w,east);
  float coast=(1.-smoothstep(.842,1.22,dist))*(1.-.88*shore);
  float glass=smoothstep(.17,.76,.58*field+.42*chop);
  float phase=reach*19.1+2.37*bend.y+1.26*sin(p.x*3.61+p.y);
  float wakeOut=phase-groveF.w*6.33;
  float wakeIn=phase+groveF.w*7.15;
  float crestOut=max(.0,cos(wakeOut)),crestIn=max(.0,cos(wakeIn));
  float rippleF=coast*(.44+.78*field)*(giving*sin(wakeOut)-taking*sin(wakeIn));
  slope+=run/max(.08,dist)*rippleF*1.44;
  float fan=coast*(.31+.69*glass);
  float bright=glass*smoothstep(.49,.911,.72*chop+.38*tiny);
  float glitter=.5+.5*sin(11.14*p.x+36.4*p.y+t*2.74);
  vec3 gilded=vec3(.95,.793,.391),silk=vec3(.427,.856,.917);
  vec3 reflected=gilded*giving*crestOut*crestOut+silk*taking*crestIn*crestIn;
  pearlF=fan*reflected*(.128+.65*bright*(.32+.68*glitter));
  float residue=whereF.z*softF((uv.x-.302)*15.)+whereF.w*softF((uv.x-.652)*16.);
  pearlF+=vec3(.105,.133,.053)*residue*bright*softF((uv.y-.243)*25.);
  // Skim the back of the water with the same low fog as the distant bank.
  float thin=softF((uv.y-.296)*36.)*smoothstep(.031,.115,abs(uv.x-.5));
  pearlF+=vec3(.073,.132,.156)*thin*taking*(.32+field);
 }
`;
export function ripple(source){
 const normal=' vec3 N=normalize',final=' gl_FragColor=vec4(col,1.);';
 if(!source.includes(normal)||!source.includes(final))throw Error('湖水法线接口已更改');
 return source.replace(normal,wake+normal).replace(final,' col+=pearlF;\n'+final);
}
