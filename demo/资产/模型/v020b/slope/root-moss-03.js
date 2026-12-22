import * as T from 'three';
import {rootPatch as horizontal,cushions,mossBed} from './root-moss-02.js?rev=3';
const response=await fetch(new URL('./root-feet.json',import.meta.url));
if(!response.ok)throw Error('根脚布点读取失败');
const {sites,pads}=await response.json();
const contours=sites.map(([x,y,w,h,s,k,d])=>
 'delta=q-vec2('+x+'.,'+y+'.);delta.y-=delta.x*('+s.toFixed(3)+');a=min(a,length(delta/vec2('+w+'.,'+h+'.))*.58+'+d.toFixed(3)+');').join('\n');

// Retain only triangles touching the fixed root-foot window. The original depth
// buffer clips the damp margins on the tree, stones and soil in both views.
export function patchGeometry(node,[left,top,right,bottom]=[986,814,1900,1010]){
 const {index,attributes:{position,normal}}=node.geometry;
 const p=new T.Vector3(),mask=new Uint8Array(position.count),ids=[];
 for(let i=0;i<position.count;i++){
  p.fromBufferAttribute(position,i).applyMatrix4(node.matrixWorld);
  const f=2011.73/(4.8-p.z),x=1472+p.x*f,y=974.14+(1.07-p.y)*f;
  mask[i]=(x<left?1:x>right?2:0)|(y<top?4:y>bottom?8:0);
 }
 for(let i=0;i<index.count;i+=3){
  const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
  if(!(mask[a]&mask[b]&mask[c]))ids.push(a,b,c);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',position);geometry.setAttribute('normal',normal);geometry.setIndex(ids);
 return geometry;
}
export function rootPatch(tree,uniforms,terrain,compare=true){
 const group=new T.Group(),feet=new T.Group();
 const ridge=horizontal(tree,uniforms,terrain,true);
 group.add(ridge,feet);
 const bed=ridge.children[0].material.clone();
 bed.uniforms=uniforms;
 bed.fragmentShader=mossBed(contours,'p.x<990.||p.x>1890.||p.y<817.||p.y>1008.',
 'smoothstep(817.,837.,p.y)*(1.-smoothstep(982.,1008.,p.y))');
 const nodes=[tree,terrain.getObjectByName('Rocks'),terrain.getObjectByName('Ground')];
 for(const node of nodes){
  const mesh=new T.Mesh(patchGeometry(node),bed);
  mesh.matrixAutoUpdate=false;mesh.matrix.copy(node.matrixWorld);
  mesh.renderOrder=1;feet.add(mesh);
 }
 const items=pads.map(a=>({p:new T.Vector3().fromArray(a),n:new T.Vector3().fromArray(a,3),
  radius:a[6],start:a[7],k:a[8]}));
 feet.add(cushions(items,uniforms));
 if(!compare)return group;
 const button=document.getElementById('compareMoss');
 button.onclick=()=>{
  feet.visible=!feet.visible;
  button.textContent=feet.visible?'对比 02':'切回 03';
  button.setAttribute('aria-pressed',String(!feet.visible));
  document.getElementById('sample').textContent=feet.visible?'V020b · 苔藓 03':'V020b · 苔藓 02';
  group.userData.dirty=true;
 };
 return group;
}
