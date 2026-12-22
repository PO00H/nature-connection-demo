import * as T from 'three';
import {BankState} from '../v016/growth.js';
import {plantBank} from './plants.js?rev=2';
const clamp=v=>Math.max(0,Math.min(1,v));
function ease(u){u=clamp(u);return u*u*(3-2*u)}
export function createBank(scene,camera){
 const bank=new T.Scene(),state=new BankState(),ray=new T.Raycaster();
 const rocks=scene.getObjectByName('Rocks');
 scene.updateMatrixWorld(true);
 function root(x,y){
  ray.setFromCamera(new T.Vector2(x/1472-1,1-y/824),camera);
  const p=ray.intersectObject(rocks,false)[0]?.point;
  if(!p)throw Error('岸石根部定位失败 '+x+','+y);
  // World metres per image pixel at this particular planting point.
  const scale=-p.clone().applyMatrix4(camera.matrixWorldInverse).z/(824*camera.projectionMatrix.elements[5]);
  return {p,scale};
 }
 const sites=[[2012,1102],[2031,1097],[2045,1093],[2059,1096],[2074,1088],[2092,1081],[2106,1081]].map(a=>root(...a));
 const updatePlants=plantBank(bank,rocks,root);
 const wood=root(2111,1079);
 let seed=16036;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const grass=[];
 for(const [i,n] of [7,14,24,16,6,9,4].entries()){
  for(let j=0;j<n;j++){
   const tilt=(rand()-.51)*1.95;
   grass.push({site:sites[i],x:rand()*13-6,z:rand()*15-7,
    h:(29+rand()**1.4*83)*[.48,.83,1,.9,.57,.74,.38][i],
    bend:tilt*65,depth:rand()*60-30,width:1.05+rand()*2.78,
    phase:rand()*6.28,light:.6+rand()*.65,birth:rand()**2*.48+Math.abs(i-2)*.035});
  }
 }
 // A single dynamic mesh. Each blade has a raised midrib and two differently lit faces.
 const geo=new T.BufferGeometry(),pos=new Float32Array(90000),rgb=new Float32Array(pos.length);
 const attr=a=>new T.BufferAttribute(a,3).setUsage(T.DynamicDrawUsage);
 geo.setAttribute('position',attr(pos));geo.setAttribute('color',attr(rgb));
 const mat=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,
  vertexShader:'varying vec3 c; void main(){c=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}'});
 const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;bank.add(mesh);
 let idx,origin;
 function v(a){
  const s=origin.scale,p=origin.p;
  pos[idx]=p.x+a[0]*s;rgb[idx++]=a[3]/255;
  pos[idx]=p.y+a[1]*s;rgb[idx++]=a[4]/255;
  pos[idx]=p.z+a[2]*s;rgb[idx++]=a[5]/255;
 }
 function quad(a,b,c,d){v(a);v(b);v(c);v(c);v(b);v(d)}
 // Only two adjacent cross sections are needed to emit all triangles.
 const strips=Array.from({length:6},()=>new Float64Array(6));
 function vertex(slot,x,y,z,r,g,b){
  const a=strips[slot];a[0]=x;a[1]=y;a[2]=z;a[3]=r;a[4]=g;a[5]=b;
  return a;
 }
 function leaf(x,y,z,dx,dy,dz,w,arc,bright,young){
  let l,m,r;
  const inv=1/(Math.hypot(dx,dy)||1);
  for(let j=0;j<=9;j++){
   const t=j/9,q=t*t,fold=Math.sin(t*Math.PI);
   const u=x+dx*(.27*t+.73*q),h=y+dy*t+arc*fold,d=z+dz*t;
   const width=w*(young?Math.pow(fold,.7):(.52+.62*fold)*(1-t**3));
   const a=width*dy*inv,b=width*dx*inv;
   const light=bright*(.24+.68*t+.13*fold);
   const red=(young?149:124)*light,green=(young?184:154)*light,blue=(young?77:83)*light;
   const row=(j&1)*3;
   const L=vertex(row,u-a,h+b,d,red*.66,green*.71,blue*.78);
   const M=vertex(row+1,u,h,d+width*.42,red*1.25,green*1.2,blue*1.13);
   const R=vertex(row+2,u+a,h-b,d-width*.23,red*.89,green*.95,blue*.94);
   if(j){quad(l,m,L,M);quad(m,r,M,R)}
   l=L;m=M;r=R;
  }
 }
 // Irregular taper and side spurs. Terminal buds stay attached to the last ring.
 const twigs=[
 [[0,-4,5.7],[3,12,4.5],[2,24,4.2],[1,51,3.9],[20,75,3.3],[25,103,2.8],[19,124,2.3],[25,145,1.7],[40,166,1],[42,181,.48]],
 [[1,51,3.4],[-18,70,2.4],[-27,91,1.8],[-48,109,1.1],[-54,123,.48]],
 [[-27,91,1.3],[-25,112,.86],[-29,132,.42]],
 [[25,103,2.4],[48,115,1.85],[65,137,1.2],[83,148,.48]],
 [[48,115,1.32],[72,117,.84],[81,124,.38]],
 [[19,124,1.55],[5,139,1.12],[1,154,.42]],
 [[25,145,1.12],[42,150,.77],[55,164,.33]],
 [[20,75,1.97],[38,80,1.12],[54,94,.52]]];
 function twig(nodes,i,life,t,wind){
  let prev;
  for(let n=0;n<nodes.length;n++){
   const [x,y,r]=nodes[n],before=nodes[Math.max(0,n-1)],after=nodes[Math.min(n+1,nodes.length-1)];
   const angle=-Math.atan2(after[0]-before[0],after[1]-before[1]);
   const bend=(y/181)**2;
   const u=x+bend*(1.6*Math.sin(t*1.83)-7*wind);
   const ring=[];
   for(let j=0;j<7;j++){
    const a=j*2*Math.PI/7,b=(.68+.36*Math.sin(a)+.24*Math.cos(a))*(.78+y*.0016);
    const rad=(r*1.08+.36)*Math.cos(a),shade=b*(.42+.58*ease(y/46));
    ring.push([u+rad*Math.cos(angle),y+rad*Math.sin(angle),Math.sin(a)*r,94*shade,75*shade,59*shade]);
   }
   if(prev)for(let j=0;j<7;j++)quad(prev[j],prev[(j+1)%7],ring[j],ring[(j+1)%7]);
   prev=ring;
  }
  const [x,y]=nodes.at(-1),sign=x<10?-1:1;
  const u=x+(y/181)**2*(1.6*Math.sin(t*1.83)-7*wind);
  const bud=ease((life-.065-(i*3%8)*.055)/.28);
  const open=ease((life-.21-(i*3%8)*.057)/.35);
  if(bud<.003)return;
  const count=[3,2,1,2,1,2,1,2][i];
  for(let k=0;k<count;k++){
   const side=k===0?sign:k===1?-sign:.17;
   const stretch=bud*(.32+open*.68)*(k===0?1:.68)*[1.12,1,.87,.97,.61,.8,.68,.84][i];
   const flutter=open*(Math.sin(t*2.3+i+k)*1.6-7*wind);
   leaf(u,y-1,k*.55,stretch*(sign*5+side*open*(16+i%3*4)+flutter),
    stretch*(27-(8+i%4*4)*open*Math.abs(side)),k-1,stretch*5.1,open*3,.94-.085*k-.047*(i%4),true);
  }
 }
 // Antialias the thin shoots without multisampling the entire lake.
 const patch=new T.WebGLRenderTarget(610,430,{samples:4});
 patch.viewport.set(-1830,-476,2944,1648);
 const layer=new T.Scene();
 const overlay=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  transparent:true,premultipliedAlpha:true,depthTest:false,depthWrite:false,
  uniforms:{pic:{value:patch.texture}},
  vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:'varying vec2 coord;uniform sampler2D pic;void main(){gl_FragColor=texture2D(pic,coord);}'
 }));
 overlay.frustumCulled=false;layer.add(overlay);
 const background=new T.Color();
 function update(renderer){
  const {life,wind,time:t}=state;
  updatePlants(state);
  idx=0;origin=wood;
  twigs.forEach((nodes,i)=>twig(nodes,i,life,t,wind));
  for(const g of grass){
   const f=ease((life-g.birth)/.405);
   if(f<.005)continue;
   origin=g.site;
   const sway=Math.sin(t*2.14+g.phase*.31)+.43*Math.sin(t*3.45+g.phase);
   const lean=wind*(.29+.07*Math.sin(t*3+g.phase))-.029*sway;
   leaf(g.x,-2,g.z,f*(g.bend*(.38+.62*f)-g.h*lean),
     g.h*f*(1-.22*wind-.0033*Math.abs(g.bend)),f*g.depth,
     g.width*Math.sqrt(f),f*f*(Math.abs(g.bend)*.29+wind*g.h*.105),g.light,false);
  }
  geo.setDrawRange(0,idx/3);
  for(const a of Object.values(geo.attributes)){
   a.clearUpdateRanges();a.addUpdateRange(0,idx);a.needsUpdate=true;
  }
  renderer.getClearColor(background);
  const alpha=renderer.getClearAlpha();
  renderer.setRenderTarget(patch);
  renderer.setClearColor(0,0);renderer.clear();
  renderer.render(bank,camera);
  renderer.setRenderTarget(null);
  renderer.setClearColor(background,alpha);
 }
 return (renderer,x,empty,revision,clock)=>{
  state.step(x,revision);
  if(empty){clock?.invalidate();return}
  if(!clock||clock.refresh(state.time,revision,clock.period))update(renderer);
  renderer.setViewport(1830,476,610,430);
  renderer.render(layer,camera);
  renderer.setViewport(0,0,2944,1648);
 };
}
