import {shade as previous,ripple as lake} from '../v020f/light.js';
import {windCode} from './signal.mjs';

// The separator belongs to this edition only. The same fragments see the
// previous water, shade and exposure on the left, with no extra colour pass.
function reference(src){
 const gate='if(gl_FragCoord.x>=bankCut){';
 if(!src.includes(gate))throw Error('V020f 湖岸光照接口已更新');
 return src.replace(gate,'if(gl_FragCoord.x<edgeG){');
}

const ground=`
 else{
  float tG=groveF.w;
  float sideG=smoothstep(.424,.576,uv.x);
  float wingG=abs(uv.x-.5),dirG=2.*sideG-1.;
  float roughG=cloud(uv*vec2(21.,17.)+vec2(-.104,.035)*tG);
  float reachG=bankG(uv)+.042*(roughG-.5);
  vec2 waveG=frontG(reachG,sideG);
  float outG=waveG.x,inG=waveG.y;
  float heightG=smoothstep(.31,.76,uv.y);
  float onShoreG=softF((uv.y-.363-.064*wingG)*9.46);
  // A rolling break in the canopy travels along two unequal forest windows.
  // Its bright edge catches the sunlit side of leaves and the ribs of bark.
  float breadthG=mix(.124,.222,smoothstep(.27,.63,uv.y));
  float dxG=wingG-breadthG-.16*(uv.y-.53)*dirG;
  float gladeG=softF(dxG*7.15);
  vec2 cloudsG=vec2(uv.x*16.4+dirG*(.46*inG-.38*outG)-.15*tG,
                   uv.y*22.8+.32*inG-.51*outG+.42*roughG);
  float grainG=cloud(cloudsG);
  float dapG=smoothstep(.264,.731,.67*grainG+.18*sun+.15*roughG);
  float streakG=.28+.72*dapG;
  float boughG=(id==1.||id==2.)?1.:0.;
  float faceG=clamp(.086+.46*m.x+.238*m.y+.74*plant,.09,1.);
  float localG=.27+.70*gladeG+.18*onShoreG;
  float sunG=(.24+.68*heightG)*(.42+.58*wood);
  float catchG=faceG*streakG*localG*(.45+.78*lum);
  float openingG=(.42+.58*bank)*onShoreG+sunG;
  float hueG=.35+.71*plant+.28*boughG;
  vec3 litG=vec3(.402,.321,.113)*outG*openingG*catchG*hueG;
  litG+=vec3(.111,.255,.257)*inG*catchG*(.58+hueG*.62);
  // Preserve V020f's local charges in the rock, meadow and tree roots.
  float memoryG=(whereF.x+.16*readyF.x)*softF((uv.x-.704)*14.)*softF((uv.y-.336)*28.)
   +(whereF.y+.16*readyF.y)*softF((uv.x-.223)*11.)*softF((uv.y-.376)*20.)
   +groveF.x*softF((uv.x-.374)*9.)*softF((uv.y-.36)*16.)
   +.7*groveF.y*softF((uv.x-.545)*7.)*softF((uv.y-.478)*11.);
  litG+=mix(vec3(.108,.232,.192),vec3(.281,.316,.091),bank)*memoryG*streakG*faceG;
  // Use transmittance and occlusion from the existing depth-terminated fog.
  // Shafts brighten in the gaps while the moving veil skims the shaded bank.
  float axisG=uv.x-.251*(uv.y-.74)+.016*(roughG-.5);
  float shaftG=softF((axisG-.701)*21.)+.276*softF((axisG-.769)*34.)
                +.69*softF((axisG-.302)*23.)+.16*softF((axisG-.255)*44.);
  float visibilityG=clamp(air.r*1.72+.37*air.b,.067,1.)*(1.-.81*plant);
  float curtainG=(.21+.79*gladeG)*(.34+.66*grainG)*visibilityG;
  float sourceG=(.54+.46*streakG)*(.53+.47*wood);
  float beamsG=sourceG*(.224*air.g+shaftG*(.29+.57*air.g)*visibilityG);
  litG+=vec3(1.,.883,.576)*outG*beamsG*(.34+.66*heightG);
  litG+=vec3(.185,.338,.39)*inG*(curtainG*.72+beamsG*.6);
  // The gap just above the roots is shaded even at full growth. A little
  // sideways scatter follows the trunk relief while leaving the bark visible.
  float elbowG=softF((uv.y-.535)*5.33)+.64*softF((uv.y-.687)*6.41);
  float wellG=softF((dxG+.066*(grainG-.5))*9.43);
  float foldG=elbowG*(.19+.81*wellG)*(.27+.73*dapG);
  float notchG=clamp(.64*visibilityG+.45*faceG+.17*(1.-plant),.19,1.);
  vec3 limbG=vec3(.137,.124,.068)*outG+vec3(.072,.156,.174)*inG;
  litG+=limbG*foldG*notchG;
  litG+=vec3(.074,.161,.179)*inG*heightG*curtainG;
  float seamG=softF((uv.y-.323-.056*wingG+.024*(roughG-.5))*23.);
  float lowG=seamG*(.61+.21*air.b)*(.24+.76*dapG)*(.29+.71*gladeG);
  litG+=lowG*(vec3(.137,.261,.28)*inG+vec3(.163,.137,.067)*outG);
  // Diffuse shade at the trailing edge keeps the disturbance legible even
  // without the warm/cool hues. Protect dark wood and bright sky highlights.
  float shadeG=localG*(1.-dapG)*(.123*outG+.24*inG);
  lit=lit*(1.-shadeG)+litG/(1.+3.7*max(vec3(0.),lit-.25));
 }
`;
const lawn=`
 else{
  float eastG=smoothstep(.43,.57,st.x);
  float maskG=sunbreak(st*vec2(11.32,3.74)+vec2(1.12,-.41*st.x));
  vec2 waveG=frontG(lawnG(st)+.044*(maskG-.5),eastG);
  float bladeG=smoothstep(.017,.114,c.g-.84*c.r)*c.a;
  float ageG=smoothstep(.046,.32,day.x);
  float daylightG=(.3+.7*maskG)*(.67+.51*sun);
  float leanG=ageG*bladeG*(.33+.67*smoothstep(.032,.157,abs(st.x-.5)));
  outRgb*=1.-leanG*(1.-maskG)*(.195*waveG.y+.096*waveG.x);
  outRgb+=daylightG*leanG*(waveG.x*vec3(.302,.242,.063)+waveG.y*vec3(.106,.203,.163));
 }
`;

export const shade={...previous,header:previous.header+windCode+'uniform float edgeG;',
 ground:reference(previous.ground)+ground,lawn:reference(previous.lawn)+lawn};

// Ripples act on the normal before the ray is reflected and refracted. The
// horizontal shards come from the existing chop, never a projected ring.
const wake=`
 else{
  float eastG=smoothstep(.44,.56,uv.x);
  float dirG=eastG*2.-1.;
  vec2 palmG=mix(palmF.xy,palmF.zw,eastG);
  vec2 homeG=clamp(vec2(palmG.x,1.-palmG.y),vec2(.33,.178),vec2(.67,.226));
  vec2 dG=uv-homeG;
  vec2 runG=dG*vec2(1.175,3.66);
  float spanG=lakeG(dG);
  float distG=spanG+.042*(field-.5)+.019*bend.x+.009*(tiny-.5);
  vec2 waveG=frontG(min(.465,distG),eastG);
  float coastG=(1.-smoothstep(.389,.565,spanG))*(1.-.79*shore);
  float acrossG=dirG*dG.x;
  float pathG=acrossG-(1.77+.41*bend.y)*dG.y+.016*bend.x;
  float arcG=softF(pathG/(.048+.171*spanG));
  float outG=waveG.x*coastG*(.54+.46*arcG)*(.534+.466*smoothstep(.045,.155,spanG));
  float inG=waveG.y*coastG*(.258+.742*arcG)*(.78+.22*smoothstep(.026,.104,spanG));
  float eddyG=1.87*bend.y+1.33*sin(2.81*p.x+1.23*p.y+.71*bend.x);
  float phaseG=distG*46.7+eddyG+.85*(chop-.5);
  float crestOutG=phaseG-groveF.w*14.28;
  float crestInG=phaseG+groveF.w*18.607;
  float phaseOutG=sin(crestOutG),phaseInG=sin(crestInG);
  float driftG=outG*phaseOutG-inG*phaseInG;
  slope+=runG/max(.063,spanG)*driftG*(1.13+1.44*field);
  float sheenG=smoothstep(.27,.802,.54*chop+.38*field+.12*tiny);
  float sparkleG=smoothstep(.514,.913,.79*chop+.315*tiny);
  float flickerG=.5+.5*sin(13.74*p.x+46.31*p.y+t*2.19);
  float depthG=smoothstep(.22,.294,uv.y);
  float brokenG=(.173+.827*sheenG)*(.31+.74*sparkleG*(.56+.44*flickerG));
  brokenG*=1.-.246*depthG;
  float rollOutG=smoothstep(-.37,1.,phaseOutG);
  float rollInG=smoothstep(-.38,1.,phaseInG);
  vec3 sunG=vec3(1.,.794,.381),mistG=vec3(.43,.892,.994);
  pearlF=brokenG*(sunG*outG*(.241+.59*rollOutG)+mistG*inG*(.234+.586*rollInG));
  // Soft, staggered wisps sit low on the glass and taper towards a hand.
  // They share the crest's signed travel, not the independent heartbeat.
  float ribbonG=softF((pathG-.034*sin(p.y*1.44+1.9*bend.y))/
                     (.023+.104*spanG));
  float veilG=(.22+.78*ribbonG)*(.41+.59*field)*(.46+.54*(1.-depthG));
  pearlF+=veilG*(vec3(.073,.108,.133)*inG+vec3(.085,.067,.031)*outG);
  float foamG=softF((uv.y-.291-.012*bend.y)*31.)*(.31+.69*field);
  pearlF+=foamG*(vec3(.076,.127,.147)*inG+vec3(.097,.072,.038)*outG);
  float residueG=whereF.z*softF((uv.x-.302)*15.)+whereF.w*softF((uv.x-.652)*16.);
  pearlF+=vec3(.105,.133,.053)*residueG*sparkleG*softF((uv.y-.243)*25.);
 }
`;
export function ripple(source){
 const normal=' vec3 N=normalize';
 return reference(lake(source)).replace(normal,wake+normal)
  .replace(' col+=pearlF;',`
   // Keep highlights detailed where the water already reflects the sun.
   if(gl_FragCoord.x>=edgeG){
    float peakG=max(max(col.r,col.g),col.b)+max(max(pearlF.r,pearlF.g),pearlF.b);
    pearlF/=1.+4.72*max(.0,peakG-.653);
   }
   col+=pearlF;`);
}
