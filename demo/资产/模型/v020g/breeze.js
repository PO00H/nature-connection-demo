import * as T from 'three';
import {divide,windG,windCode} from './signal.mjs';
import {hands} from '../v020f/signal.mjs';

// Use the unmirrored camera for all roots, including reflected pads. A frond,
// its stem and its reflection then see the same travelling wind.
const header=windCode+`
 uniform float activeG;
 uniform mat4 sightG;
 uniform vec4 wristsG;
 vec2 frameG(vec3 p){
  vec4 a=sightG*vec4(p,1.);
  return .5+.5*a.xy/max(.15,a.w);
 }
 vec4 bendG(vec4 old,vec2 u,float s){
  if(activeG<.5)return old;
  vec4 w=gustAtG(s);
  vec2 v=mix(w.xz,w.yw,smoothstep(.415,.585,u.x));
  // F's bend expects draw, release, left weight, right weight. Preserve
  // a low amplitude ambient response once the front has passed.
  return .20*old+vec4(v.y*1.27,v.x*1.49,.935*min(vec2(1.),w.xy+w.zw));
 }
 vec4 shoreG(vec4 old,vec3 p){
  vec2 u=frameG(p);
  return bendG(old,u,bankG(u));
 }
 vec4 grassG(vec4 old,vec3 p){
  vec2 u=frameG(p);
  return bendG(old,u,lawnG(vec2(u.x,u.y*3.58261)));
 }
 vec4 pondG(vec4 old,vec3 p){
  vec2 u=frameG(p);
  vec2 h=mix(wristsG.xy,wristsG.zw,smoothstep(.44,.56,u.x));
  vec2 home=clamp(vec2(h.x,1.-h.y),vec2(.33,.178),vec2(.67,.226));
  return bendG(old,u,min(.45,lakeG(u-home)));
 }
`;

const vertex={
 meadow:'grassG(nearF,root)',
 meadowFlower:'grassG(nearF,position)',
 slope:'shoreG(middleF,position)',
 corolla:'shoreG(middleF,foot)',
 grove:'shoreG(middleF,at)',
 high:'shoreG(farF,p)',
 drift:'shoreG(farF,centre.xyz)'
};
function transform(type,code){
 const replacement=code.replace(/\b(?:nearF|middleF|farF)\b/g,'localG');
 if(type!=='floating')return 'vec4 localG='+vertex[type]+';\n'+replacement;
 // Water and vegetation sets share one shader with different defines.
 return `
  #ifdef POND
   vec4 localG=pondG(nearF,pivot);
  #else
   vec4 localG=type==10.?shoreG(farF,pivot):grassG(nearF,pivot);
  #endif
  dewG=activeG*min(vec2(1.),localG.xy*vec2(.78,.67));
  float pullG=mix(draw,localG.x,activeG);
  float sendG=mix(give,localG.y,activeG);
 `+replacement.replace('type==10.?localG:localG','localG')
   .replace(/\bdraw\b/g,'pullG').replace(/\bgive\b/g,'sendG');
}

export function plantMotion(camera){
 const sightG={value:new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)};
 const activeG={value:0};
 return {
  active:activeG,cut:divide,vertex:transform,
  prepare(m,type,a){
   let src=m.vertexShader;
   if(type==='high'&&a.cycle){
    src=src.replace('ripple*=1.+.71*vigourF(farF,foot.x);',
     'vec4 leafG=shoreG(farF,foot);ripple*=1.+.71*vigourF(leafG,foot.x);')
     .replace('vigourF(farF,foot.x)*farF.y','vigourF(leafG,foot.x)*leafG.y');
   }
   if(type==='floating'){
    // Leaves are drawn over the terrain pass. Carry just two interpolated
    // values to the sunward edges, including the mirrored water draw.
    const channels='varying vec2 dewG;\n';
    src=channels+src;
    const shader=m.fragmentShader;
    if(!shader.includes('   #ifdef REFLECTED')||!shader.includes('   c*=.56+.44*height;'))
     throw Error('前景叶缘受光接口已更新');
    m.fragmentShader=channels+shader
     .replace('   #ifdef REFLECTED',`
      float edgeG=.21+.79*smoothstep(.61,.99,v);
      c+=edgeG*(.34+.66*spot)*leaf.z*(dewG.x*vec3(.107,.207,.186)+dewG.y*vec3(.214,.165,.057));
      #ifdef REFLECTED`)
     .replace('   c*=.56+.44*height;',`
      c+=leaf.z*(.31+.69*translucency)*(.25+.75*edge)*(.32+.68*spot)*
         (dewG.x*vec3(.085,.184,.166)+dewG.y*vec3(.239,.19,.067));
      c*=.56+.44*height;`);
   }
   m.vertexShader=header+src;
   Object.assign(m.uniforms,{activeG,sightG,windG,wristsG:hands});
  }
 };
}
