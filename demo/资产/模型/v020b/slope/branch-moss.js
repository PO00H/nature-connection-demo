import * as T from 'three';
import {rootPatch,patchGeometry} from './root-moss-03.js?rev=2';
import {cushions,mossBed} from './root-moss-02.js?rev=3';

const response=await fetch(new URL('./branch04.json',import.meta.url));
if(!response.ok)throw Error('右主枝布点读取失败');
const {sites,pads}=await response.json();
const contours=sites.map(([x,y,w,h,s,,d])=>
 'delta=q-vec2('+x+'.,'+y+'.);delta.y-=delta.x*('+s.toFixed(3)+');a=min(a,length(delta/vec2('+w+'.,'+h+'.))*.58+'+d.toFixed(3)+');').join('\n');

// Full-size render coordinates are bottom-up. Keep this window above the old 906 px pass.
const box=[1490,912,570,344];
export function rootAndBranch(tree,uniforms,terrain,compare=true){
 const root=rootPatch(tree,uniforms,terrain,false);
 const branch=new T.Scene();
 const cloth=new T.ShaderMaterial({
  uniforms,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-.2,polygonOffsetUnits:-1,
  vertexShader:`varying vec3 world,slope;
   void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;
    slope=mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:mossBed(contours,
    'p.x<1500.||p.x>2040.||p.y<400.||p.y>731.||world.z< -58.||world.z> -51.',
    'smoothstep(401.,432.,p.y)*(1.-smoothstep(709.,730.,p.y))*(.52+.48*smoothstep(435.,655.,p.y))')
 });
 const bark=new T.Mesh(patchGeometry(tree,[1490,392,2060,736]),cloth);
 bark.matrixAutoUpdate=false;bark.matrix.copy(tree.matrixWorld);
 const tufts=cushions(pads.map(a=>({p:new T.Vector3().fromArray(a),n:new T.Vector3().fromArray(a,3),
  radius:a[6],start:a[7],k:a[8]})),uniforms);
 branch.add(bark,tufts);
 // Shared buffers and material, separate visibility for the cached reflection.
 const reflection=new T.Group();
 reflection.add(bark.clone(),tufts.clone());
 const button=document.getElementById('compareMoss');
 let enabled=true,last=0;
 if(compare)button.onclick=()=>{
  enabled=!enabled;
  button.textContent=enabled?'对比 03':'切回 04';
  button.setAttribute('aria-pressed',String(!enabled));
  document.getElementById('sample').textContent=enabled?'V020b · 苔藓 04':'V020b · 苔藓 03';
  root.userData.dirty=true;
 };
 return {root,box,reflection,update(active,draw,restore=false){
  const level=enabled&&active&&uniforms.life.value>.075?uniforms.life.value:0;
  reflection.visible=level>0;
  if(level===last&&!restore)return;
  last=level;
  draw(level?branch:null);
  return box;
 }};
}
