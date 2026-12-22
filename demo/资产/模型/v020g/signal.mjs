import {STEPS} from './flow.mjs';

// The old bankCut remains zero throughout this comparison. Only this
// boundary selects the new transport, for both lit surfaces and geometry.
export const divide={value:0};
export const windG={value:new Float32Array((STEPS+1)*4)};
export const windCode=`
 uniform vec4 windG[${STEPS+1}];
 vec4 gustAtG(float s){
  float t=${STEPS}.*clamp(s,0.,1.);
  int i=min(${STEPS-1},int(t));
  return mix(windG[i],windG[i+1],t-float(i));
 }
 // x = exhale, y = inhale. Handedness is carried with each crest.
 vec2 frontG(float s,float side){
  vec4 a=gustAtG(s);
  return mix(a.xz,a.yw,side);
 }
 float bankG(vec2 u){
  float wing=abs(u.x-.5);
  // A gently curving shore leading into the buttress roots, then the limbs.
  return .369+.63*smoothstep(.26,.965,u.y)+.096*smoothstep(.272,.45,u.y)
        -.072*smoothstep(.45,.935,u.y)+.043*wing-.019*sin(u.x*18.+u.y*7.);
 }
 float lawnG(vec2 u){
  return .039+.329*smoothstep(.038,.48,abs(u.x-.5))+.057*(1.-u.y);
 }
 float lakeG(vec2 d){
  float s=length(d*vec2(1.175,3.66));
  // Allow the contact to read first. Catch up before meeting the far shore.
  return s+.047*smoothstep(.026,.125,s)*(1.-smoothstep(.174,.36,s));
 }
`;
