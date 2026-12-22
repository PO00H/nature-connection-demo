import * as T from 'three';
import {patchGeometry} from './root-moss-03.js?rev=2';

// Orthographic coordinates along the lake's high right light. A conventional
// depth map retains the closest unfolded leaf, even if the camera can't see it.
const project=`
 vec3 lightPoint(vec3 p){
  return vec3((p.x-.68*p.y+15.)/105.+.5,(p.z+.135*p.y+54.)/52.+.5,1.-p.y/62.);
 }`;
export function leafShadows(renderer,tree,blades,u){
 const atlas=new T.WebGLRenderTarget(1536,640);
 atlas.depthTexture=new T.DepthTexture(atlas.width,atlas.height,T.UnsignedIntType);
 atlas.depthTexture.minFilter=atlas.depthTexture.magFilter=T.NearestFilter;
 const cast=new T.Scene(),camera=new T.Camera();
 // Reuse the real leaf shader and instance buffers with a six-vertex hull.
 const hull=new T.InstancedBufferGeometry();
 for(const [k,attr] of Object.entries(blades.geometry.attributes))hull.setAttribute(k,attr);
 hull.instanceCount=blades.geometry.instanceCount;
 hull.setIndex([1,3,5,3,6,5,6,8,5,6,10,8]);
 const vertexShader=project+blades.material.vertexShader.replace(
  'gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);','gl_Position=vec4(lightPoint(p)*2.-1.,1.);');
 const proxy=new T.Mesh(hull,new T.ShaderMaterial({
  uniforms:u,vertexShader,fragmentShader:'void main(){gl_FragColor=vec4(1.);}',
  side:T.DoubleSide,colorWrite:false,depthWrite:true
 }));
 proxy.frustumCulled=false;cast.add(proxy);
 const material=new T.ShaderMaterial({
  uniforms:{life:u.life,shade:{value:atlas.depthTexture}},
  depthWrite:false,polygonOffset:true,polygonOffsetFactor:-.25,polygonOffsetUnits:-1,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
  blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
  vertexShader:project+`
   varying vec3 q,n;void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    q=lightPoint(p.xyz);n=mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*viewMatrix*p;
   }`,
  fragmentShader:`
   uniform sampler2D shade;uniform float life;varying vec3 q,n;
   void main(){
    float y=1648.-gl_FragCoord.y;
    float energy=smoothstep(.28,.73,life)*(1.-smoothstep(590.,741.,y));
    if(energy<.001)discard;
    float incidence=clamp(dot(normalize(n),normalize(vec3(.68,1.,-.135))),0.,1.);
    vec2 px=vec2(1./1536.,1./640.);
    float cover=0.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
     float z=texture2D(shade,q.xy+vec2(float(i),float(j))*px*1.56).r;
     cover+=smoothstep(.001,.018,q.z-z)/9.;
    }
    float light=.092+.908*smoothstep(.015,.89,incidence);
    float blocked=smoothstep(.04,.78,cover);
    // Soften fully shaded bark and pick out shafts through partial cover.
    float edge=4.*cover*(1.-cover);
    float gap=(1.-blocked)*light*energy*(.91+.7*edge);
    float occlusion=blocked*(.165+.28*incidence)*energy;
    vec3 sun=vec3(.262,.248,.182)*gap;
    gl_FragColor=vec4(sun+vec3(.004,.012,.012)*occlusion,occlusion);
   }`
 });
 const receiver=new T.Mesh(patchGeometry(tree,[0,0,2944,742]),material);
 receiver.matrixAutoUpdate=false;receiver.matrix.copy(tree.matrixWorld);
 receiver.renderOrder=-1;
 return {receiver,render(){
  receiver.visible=u.life.value>.28;
  if(!receiver.visible)return;
  const target=renderer.getRenderTarget();
  renderer.setRenderTarget(atlas);
  renderer.state.buffers.depth.setMask(true);renderer.clearDepth();renderer.render(cast,camera);
  renderer.setRenderTarget(target);
 }};
}
