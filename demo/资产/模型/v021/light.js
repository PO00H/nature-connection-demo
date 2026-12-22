import {shade as grove,ripple as water} from '../v020g/light.js';

// One cut in the 2944 px render, regardless of the CSS detail view.
// Wind, geometry, heartbeat phase and the exchange ledger are shared.
export const boundary={value:0};
function edit(src,needle,code){
 if(!src.includes(needle))throw Error('湖畔着色接口已变化 '+needle);
 return src.replace(needle,code);
}
export const shade={...grove,
 header:grove.header+'\nuniform float quietEdge;\n',
 ground:edit(grove.ground,'lit=lit*(1.-shadeG)',`
  if(gl_FragCoord.x>=quietEdge){
   // Keep the directional leading edge. Reduce competing fill near the
   // spine of the tree and where two successive breaths overlap.
   float axis21=1.-smoothstep(.026,.142,wingG);
   float overlap21=min(outG,inG);
   float hush21=(.96-.13*axis21-.022*heightG)/(1.+.78*overlap21);
   litG*=hush21/(1.+1.28*max(.0,max(litG.r,max(litG.g,litG.b))-.158));
   shadeG*=.89;
  }
  lit=lit*(1.-shadeG)`),
 lawn:edit(grove.lawn,'outRgb*=1.-leanG',`
  if(gl_FragCoord.x>=quietEdge){
   float ease21=smoothstep(.044,.218,abs(st.x-.5));
   leanG*=(.51+.28*ease21)/(1.+.66*min(waveG.x,waveG.y));
  }
  outRgb*=1.-leanG`)
};
export function ripple(source){
 let code=water(source);
 code=edit(code,'float driftG=outG*phaseOutG-inG*phaseInG;',`
  float driftG=outG*phaseOutG-inG*phaseInG;
  if(gl_FragCoord.x>=quietEdge){
   driftG*=.91/(1.+.55*min(outG,inG));
  }`);
 code=edit(code,'// Keep highlights detailed',`
   if(gl_FragCoord.x>=quietEdge){
    float hush21=smoothstep(.025,.164,abs(uv.x-.5));
    float pulse21=clamp(crest*.89+.52*swell,0.,1.);
    pearlF*=(.56+.24*hush21)*(1.-.29*pulse21);
   }
   // Keep highlights detailed`);
 return edit(code,'(.29*crest+.14*swell)',`(.29*crest+.14*swell)*(gl_FragCoord.x>=quietEdge?.76:1.)`);
}

// The actor canvas is 1280px wide and centred. Attenuate only the extra
// emissive contribution. Keep cloth, opacity and the user slider intact.
export function styleActor(material){
 material.uniforms.quietEdge=boundary;
 material.fragmentShader='uniform float quietEdge;\n'+edit(material.fragmentShader,
  'void main(){',`void main(){
   float strength21=intensity;
   if(gl_FragCoord.x+832.>=quietEdge)strength21*=.81/(1.+.19*received);`)
  .replaceAll('*intensity','*strength21');
}
