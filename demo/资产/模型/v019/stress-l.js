import * as T from 'three';

// Opt-in synthetic loads only. Never mutate Exchange, the camera or the visible scene.
export function createStress(renderer,scenario){
 const modes=['plants','tree','spirit','all'];
 if(!modes.includes(scenario))return null;
 const has=name=>scenario===name||scenario==='all';
 const target=new T.WebGLRenderTarget(1472,824);
 const camera=new T.OrthographicCamera(-1,1,1,-1,.01,10);
 camera.position.z=3;
 const scene=new T.Scene(),time={value:0},growth={value:0};
 const transform=new T.Object3D();
 let seed=19;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 function batch(count,geometry,scale){
  const mat=new T.ShaderMaterial({
   uniforms:{time,growth},side:T.DoubleSide,
   vertexShader:`uniform float time,growth;varying float life;
    void main(){
     vec3 p=position;life=.45+.55*growth;
     p.x+=.14*(p.y+.5)*sin(time+instanceMatrix[3].x*8.);
     p.y=(p.y+.5)*life-.5;
     gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
    }`,
   fragmentShader:`varying float life;void main(){gl_FragColor=vec4(.1,.35*life,.17,1.);}`
  });
  const mesh=new T.InstancedMesh(geometry,mat,count);
  for(let i=0;i<count;i++){
   transform.position.set(rand()*2-1,rand()*2-1,rand());
   transform.rotation.z=rand()*3;
   transform.scale.set(scale*.34,scale,scale*.34);
   transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);
  }
  mesh.frustumCulled=false;scene.add(mesh);
 }
 if(has('plants'))for(let i=0;i<3;i++)batch(4000,new T.PlaneGeometry(1,1,1,3-i),.06/(i+1));
 if(has('tree')){
  batch(1200,new T.CylinderGeometry(.25,.5,1,8,3),.13);
  batch(18000,new T.PlaneGeometry(1,1,1,2),.032);
 }
 const trails=new Float32Array(80*10*3),weights=new Float32Array(12);
 const attr=new T.BufferAttribute(trails,3).setUsage(T.DynamicDrawUsage);
 if(has('spirit')){
  const geo=new T.BufferGeometry().setAttribute('position',attr);
  const particles=new T.Points(geo,new T.PointsMaterial({size:8,transparent:true,opacity:.25,blending:T.AdditiveBlending,depthWrite:false}));
  particles.frustumCulled=false;scene.add(particles);
 }
 const label=document.createElement('small');
 label.textContent='离屏压力测试 · '+scenario;
 document.querySelector('header').append(label);
 return x=>{
  time.value=x.time;growth.value=x.E;
  if(has('spirit')){
   // Sample a single shared allocation, with a fixed upper bound of 80 trails.
   let sum=0;
   for(let i=0;i<12;i++)sum+=weights[i]=.6+.4*Math.sin(x.time*.4+i);
   let region=0,end=weights[0]/sum;
   for(let i=0;i<80;i++){
    while(region<11&&i/80>=end)end+=weights[++region]/sum;
    for(let j=0;j<10;j++){
     const t=(1+x.time*.5+i*.137-j*.006)%1,k=(i*10+j)*3;
     trails[k]=Math.cos(region)*t;trails[k+1]=Math.sin(region)*t+.04*Math.sin(t*6+i);trails[k+2]=1.1;
    }
   }
   attr.needsUpdate=true;
  }
  const previous=renderer.getRenderTarget();
  renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(previous);
 };
}
