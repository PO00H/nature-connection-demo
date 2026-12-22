import * as T from 'three';
import {wind as original} from '../v020e/wind.js?rev=2';
import {boundary} from './light.js';

// The seeded paths interleave all light shafts. Keep the same subset until
// the next reload. A changing frame budget must never pop individual leaves.
function thin(obj){
 const geo=obj.geometry,m=obj.material,blade=!!geo.isInstancedBufferGeometry;
 const n=blade?geo.instanceCount:geo.getAttribute('position').count;
 const limit=blade?35:118;
 const slots=Float32Array.from({length:n},(_,i)=>i<limit?1:0);
 const attr=blade?new T.InstancedBufferAttribute(slots,1):new T.BufferAttribute(slots,1);
 geo.setAttribute('keep21',attr);
 m.uniforms.quietEdge=boundary;
 m.vertexShader='attribute float keep21; varying float weight21;\n'+
  m.vertexShader.replace('void main(){','void main(){weight21=keep21;');
 m.fragmentShader='uniform float quietEdge; varying float weight21;\n'+
  m.fragmentShader.replace(/}\s*$/,`
   if(gl_FragCoord.x>=quietEdge){
    vec2 st21=gl_FragCoord.xy/vec2(2944.,1648.);
    float axis21=1.-smoothstep(.018,.181,abs(st21.x-.5));
    float low21=1.-smoothstep(.48,.86,st21.y);
    gl_FragColor.a*=weight21*(1.-axis21*(.32+.52*low21))*${blade?'.81':'.66'};
   }
  }`);
 return ()=>{
  const count=boundary.value>0?n:limit;
  if(blade)geo.instanceCount=count;else geo.setDrawRange(0,count);
 };
}
export function wind(renderer,camera,air,cut){
 const prepare=air.prime,adjust=[];
 air.prime=(root,pass)=>{
  for(const obj of root.children){
   if(obj.geometry?.getAttribute('traits'))adjust.push(thin(obj));
  }
  prepare(root,pass);
 };
 try{original(renderer,camera,air,cut)}finally{air.prime=prepare}
 if(adjust.length!==2)throw Error('风场批次发生变化');
 const update=air.update;
 let last=-1;
 air.update=(x,revision,empty)=>{
  if(last!==boundary.value){
   for(const set of adjust)set();
   last=boundary.value;
  }
  return update(x,revision,empty);
 };
}
