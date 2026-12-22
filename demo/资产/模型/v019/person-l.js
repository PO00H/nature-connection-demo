import {startVision} from './tracking-l.js';
import {fingerRig,matchHands} from './fingers-j.js?rev=4';
import {monitorPose} from './monitor-j.js';
import * as T from 'three';

import {loadSeated,createRig,vertex,solve} from './center-j.js?rev=5';
const $=id=>document.getElementById(id);
const url=f=>new URL('../v010/'+f,import.meta.url).href;
const surface=`
varying vec3 viewP,rest;
varying float pathLength;
uniform float intensity,linen;
uniform float phase,power,charge,received;varying float level,limb;
uniform bool upper,solid;
void main(){
 vec3 n=normalize(cross(dFdx(viewP),dFdy(viewP)));
 vec3 v=normalize(-viewP);
 float edge=pow(1.-abs(dot(n,v)),2.25);
 float top=max(0.,dot(n,normalize(vec3(-.49,.73,-.5))));
 float rim=max(0.,dot(n,normalize(vec3(.46,.68,-.63))));
 vec3 c=vec3(.027,.03,.044)+vec3(.054,.067,.087)*max(0.,dot(n,normalize(vec3(-.7,.6,.25))));
 c+=vec3(.52,.325,.18)*pow(top,2.)+vec3(.31,.23,.16)*rim*rim;
 c+=vec3(.11,.14,.19)*edge;
 float softness=upper&&!solid?smoothstep(.32,.72,level):0.;
 c=mix(c,vec3(.092,.145,.183)+vec3(.43,.55,.58)*edge+vec3(.32,.23,.132)*top+vec3(.36,.26,.146)*rim,softness);
 // Keep the original silhouette coverage and heartbeat contribution.
 if(linen>0.){
  float driftLight=.55+.45*max(0.,dot(n,normalize(vec3(.71,.63,.22))));
  c+=linen*(vec3(.37,.315,.233)*driftLight+vec3(.319,.301,.224)*(rim+.47*edge))*(1.-.8*softness);
 }
 // A single opaque, depth-tested shell writes the coverage exactly once.
 float h=clamp((level-.31)/.675,0.,1.);
 c+=softness*smoothstep(.62,.81,level)*vec3(.21,.27,.29)*(.24+edge);
 // One body-space travelling front. The field moves with the skinned vertices.
 if(!solid&&phase>=0.){
  float dist=max(0.,pathLength-.025);
  float arrival=.055+.63*dist/(dist+.38)+.175*dist;
  float dt=phase-arrival;
  float sigma=dt<0.? .092 : .165;
  float envelope=smoothstep(0.,.10,phase)*(1.-smoothstep(.78,1.,phase));
  float wave=exp(-dt*dt/(sigma*sigma))*envelope;
  float fibre=.5+.5*sin(61.*rest.y+sin(40.*rest.x+23.*rest.z)+9.*rest.z);
  float relief=.58+.46*edge+.22*top+.12*fibre;
  float dim=(1.-.30*smoothstep(.7,.98,level))*(1.-.23*smoothstep(.48,.92,dist));
  vec3 hue=mix(vec3(.29,.219,.142),vec3(.129,.238,.225),smoothstep(.03,.43,dist));
  c+=hue*wave*relief*dim*intensity*(1.+.18*received);
  c+=vec3(.115,.076,.039)*exp(-48.*dist*dist)*power*intensity;
 }
 if(upper&&!solid){
  float band=smoothstep(.32,.43,level)*(1.-smoothstep(.73,.94,level));
  c+=band*charge*(vec3(.14,.076,.025)+vec3(.72,.51,.22)*edge)*(.9+.10*power*intensity);
 }
 gl_FragColor=vec4(c,upper&&!solid?1.-mix(h,smoothstep(0.,1.,h),.25):1.);
}`;
const composite=`
varying vec2 uv0;uniform sampler2D frame;uniform float blur;uniform vec4 bounds;
void main(){
 vec2 d=(uv0-vec2(.5,.211))*vec2(4.58,30.);
 float sh=exp(-dot(d,d)*1.34)*.78;
 if(any(lessThan(uv0,bounds.xy))||any(greaterThan(uv0,bounds.zw))){
  gl_FragColor=vec4(0.,0.,0.,sh);return;
 }
 vec2 px=1./vec2(textureSize(frame,0));

 float r=blur*smoothstep(.34,.56,uv0.y);
 vec4 total=vec4(0.);float ws=0.;
 for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
  vec2 q=vec2(float(i),float(j));float w=exp(-.46*dot(q,q));
  vec4 t=texture2D(frame,uv0+q*px*(.54+r));
  total+=vec4(t.rgb*t.a,t.a)*w;ws+=w;
 }
 total/=ws;
 vec3 rgb=total.rgb/max(.0001,total.a);
 float boundary=length(vec2(dFdx(total.a),dFdy(total.a)));
 rgb+=vec3(.39,.41,.39)*min(.42,boundary*3.)*min(1.,r);
 float alpha=total.a;
 gl_FragColor=vec4(rgb*alpha,alpha+sh*(1.-alpha));
}`;
export async function person(cam){
 const model=await loadSeated();
 const {body,legs}=model;
 const lighting=$('compareAir')?await import('../v020c/air.js?rev=1'):null;
 const linen=lighting?.linen??{value:0};
 const intensity={value:$('sheen').valueAsNumber/100};
 $('sheen').oninput=()=>{intensity.value=$('sheen').valueAsNumber/100};
 const shell=$('actor'),gl=new T.WebGLRenderer({canvas:shell,alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:true});
 const W=1280,H=1056;gl.setSize(W,H,false);gl.setClearColor(0,0);
 const camera=cam.clone();camera.matrix.copy(cam.matrix);camera.updateMatrixWorld(true);
 camera.projectionMatrix.copy(cam.projectionMatrix).premultiply(new T.Matrix4().set(2944/W,0,0,0,0,1648/H,0,1648/H-1,0,0,1,0,0,0,0,1));
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
 const target=new T.WebGLRenderTarget(W,H),rig=createRig(body),solid={value:false},blur={value:2.5};
 const phase={value:-1},power={value:0},lung={value:0},charge={value:0},received={value:0};
 for(const m of [body,legs]){
  m.frustumCulled=false;
  m.material=new T.ShaderMaterial({uniforms:{linen,intensity,phase,power,lung,charge,received,upper:{value:m===body},solid},vertexShader:vertex,fragmentShader:surface,side:T.DoubleSide,transparent:false,depthWrite:true});
  lighting?.styleActor?.(m.material);
 }
 // The rest mesh is in world space. A weighted vertex stays inside the
 // union hull of its bone-transformed bounds. Include breathing and blur.
 const bounds=new T.Vector4(0,0,1,1);
 const boxes=body.skeleton.bones.map(()=>new T.Box3());
 const {position,skinIndex,skinWeight}=body.geometry.attributes;
 const point=new T.Vector3(),box=new T.Box3(),tmp=new T.Box3(),vp=new T.Matrix4(),matrix=new T.Matrix4();
 for(let i=0;i<position.count;i++){
  point.fromBufferAttribute(position,i);
  for(let k=0;k<4;k++)if(skinWeight.array[i*4+k]>0)boxes[skinIndex.array[i*4+k]].expandByPoint(point);
 }
 legs.geometry.computeBoundingBox();
 function updateBounds(){
  box.copy(legs.geometry.boundingBox);
  boxes.forEach((b,i)=>{
   if(!b.isEmpty())box.union(tmp.copy(b).applyMatrix4(matrix.fromArray(body.skeleton.boneMatrices,i*16)));
  });
  box.expandByScalar(.016).applyMatrix4(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  bounds.set(.5+.5*box.min.x-10/W,.5+.5*box.min.y-10/H,.5+.5*box.max.x+10/W,.5+.5*box.max.y+10/H);
 }
 const screen=new T.Scene(),quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{frame:{value:target.texture},blur,bounds:{value:bounds}},fragmentShader:composite,
  vertexShader:'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',depthTest:false,depthWrite:false}));
 quad.frustumCulled=false;screen.add(quad);
 const monitor=monitorPose(body,camera);
 function paint(){
  gl.setRenderTarget(target);gl.render(model.scene,camera);updateBounds();gl.setRenderTarget(null);gl.render(screen,camera);monitor.drawRig();
 }
 const info=$('info'),camBtn=$('start'),video=document.createElement('video');
 video.playsInline=true;video.muted=true;
 const scenario=new URLSearchParams(location.search).get('stress');
 const stress=scenario?(await import('./stress-l.js')).createStress(gl,scenario):null;
 const fingers=fingerRig(body);
 let worker,handDetector,stream,detector,frameID,session=0,cal={},lastTime=-1,previous=0,seen=0,active=false;
 let mode='soft';
 const tracking=$('tracking');
 let sampleStart=0,frames=0,matches=0;
 function sample(now,found){
  if(!sampleStart){sampleStart=now;return}
  frames++;if(found)matches++;
  if(now-sampleStart<1000)return;
  tracking.textContent=(worker?'后台识别 ':'姿态检测 ')+(frames*1000/(now-sampleStart)).toFixed(1)+' Hz · 识别 '+matches+'/'+frames;
  tracking.hidden=false;
  sampleStart=now;frames=matches=0;
 }
 const labels={soft:'虚化待机',solid:'实体检查',empty:'无人净景'};
 function show(key){
  mode=key;shell.hidden=key==='empty';solid.value=key==='solid';blur.value=key==='soft'?2.5:key==='live'?1.05:0;
  document.querySelectorAll('[data-mode]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.mode===key));
  if(key!=='live'){rig.reset();fingers(null,1,0);info.textContent=labels[key];}
  paint();
 }
 function stop(){
  monitor.close();tracking.hidden=true;sampleStart=frames=matches=0;
  session++;active=false;worker?.close();worker=null;cancelAnimationFrame(frameID);stream?.getTracks().forEach(t=>t.stop());stream=null;
  video.srcObject=null;lastTime=-1;previous=0;seen=0;cal={};$('reset').hidden=true;
  camBtn.textContent='开启摄像头';camBtn.setAttribute('aria-pressed','false');show('soft');
 }
 function fail(e){
  stop();info.textContent=e.name==='NotAllowedError'?'未允许摄像头 · 已回到虚化':e.name==='NotFoundError'?'未检测到摄像头':'摄像头或模型不可用 · 已回到虚化';console.warn(e);
 }
 async function load(){
  const {FilesetResolver,PoseLandmarker,HandLandmarker}=await import('../v010/vision/vision_bundle.mjs');
  const task=await PoseLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(url('vision')),{
    baseOptions:{modelAssetPath:url('vision/pose.task'),delegate:'CPU'},
    runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.42,minPosePresenceConfidence:.42,minTrackingConfidence:.44,outputSegmentationMasks:false});
  try{
   handDetector=await HandLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(url('vision')),{
    baseOptions:{modelAssetPath:new URL('./hand.task',import.meta.url).href,delegate:'CPU'},
    runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.5,minHandPresenceConfidence:.5,minTrackingConfidence:.5});
  }catch(error){console.warn('手部模型加载失败，保留 V019f 控制',error)}
  return task;
 }
 let loading;
 async function start(){
  if(active){stop();return}
  const id=++session;active=true;show('soft');camBtn.textContent='关闭摄像头';camBtn.setAttribute('aria-pressed','true');
  info.textContent='等待摄像头授权';
  try{
   const device=$('cameraSource')?.value;
   const facing=device?{deviceId:{exact:device}}:{facingMode:'user'};
   const st=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},...facing},audio:false});
   if(id!==session){st.getTracks().forEach(t=>t.stop());return}
   stream=st;stream.getVideoTracks()[0].onended=()=>{if(session===id)stop()};
   video.srcObject=stream;await video.play();if(session!==id)return;
   monitor.open(video);
   info.textContent='加载本地姿态模型';
   async function fallback(){
    loading??=load().catch(e=>{loading=null;throw e});
    detector=await loading;
   }
   if(typeof Worker!=='undefined'&&window.createImageBitmap&&new URLSearchParams(location.search).get('vision')!=='sync'){
    try{worker=startVision();await worker.ready}
    catch(e){
     if(session!==id)return;
     console.warn('后台识别不可用，切回本地同步识别',e);
     worker?.close();worker=null;
    }
   }
   if(!worker)await fallback();
   if(session!==id)return;
   $('reset').hidden=false;
   async function tick(now){
    if(id!==session)return;
    try{
     if(video.readyState<2||video.currentTime===lastTime){
      if(seen&&now-previous>1200){seen=0;monitor.clear();show('soft');info.textContent='视频暂停 · 等待恢复'}
     }
     if(now-previous>=48&&video.readyState>=2&&video.currentTime!==lastTime){
      const dt=Math.min(.13,(now-previous)*.001);previous=now;lastTime=video.currentTime;
      let points,result;
      if(worker){
       try{
        ({points,result}=await worker.detect(video,now));
        if(session!==id)return;
       }catch(e){
        if(session!==id)return;
        console.warn('后台识别中断，切回同步识别',e);
        worker.close();worker=null;await fallback();
        if(session!==id)return;
       }
      }
      if(!worker)detector.detectForVideo(video,now,r=>{points=r.landmarks?.[0]});
      const pose=points?solve(points,video.videoWidth,video.videoHeight,cal,now):null;
      if(!worker&&pose&&handDetector){
       try{result=handDetector.detectForVideo(video,now)}
       catch(error){console.warn(error);handDetector.close();handDetector=null}
      }
      const hands=matchHands(result,pose,cal,video.videoWidth,video.videoHeight,now);
      monitor.drawVideo(points,hands);
      sample(now,!!pose);
      if(pose){
       seen=now;if(mode!=='live')show('live');
       rig.drive(pose,dt);fingers(hands,dt,now);const live=pose.hands.filter(h=>h&&!h.held).length;
       if($('handHelp')&&info.dataset.wrists!==String(live))info.dataset.wrists=String(live);
       info.textContent=(!cal.aligned?'等待自然坐正 · ':now-cal.uprightAt<250?'已回正 · ':'')+(!worker&&!handDetector?'手部不可用 · 腕部 '+live:'五指追踪 '+hands.filter(Boolean).length+'/2'+(hands[0]?.pinch?' · 左捏合':'')+(hands[1]?.pinch?' · 右捏合':''))+(cal.depth?.close&&cal.depth.order?cal.depth.order>0?' · 右腕在前':' · 左腕在前':'')+(pose.hands.some(h=>h?.held)?' · 遮挡缓冲':'');
      }else if(!seen||now-seen>350){
       if(seen){
        rig.reset(.21);fingers(null,dt,now);blur.value=2.5;mode='soft';
        if(now-seen>1100){seen=0;show('soft')}
       }
       info.textContent='请让头和双肩入镜';
      }
     }
     frameID=requestAnimationFrame(tick);
    }catch(e){if(id===session)fail(e)}
   }
   frameID=requestAnimationFrame(tick);
  }catch(e){if(session===id)fail(e)}
 }
 $('reset').onclick=()=>{cal={};seen=0;show('soft');info.textContent='自动回正 · 请自然坐直'};
 document.querySelectorAll('[data-mode]').forEach(btn=>btn.onclick=()=>{if(active)stop();show(btn.dataset.mode)});
 camBtn.onclick=start;window.addEventListener('pagehide',stop);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)stop()});
 show('soft');
 if($('pulse')){
  const {setupPulse}=await import('../v011/pulse.js');
  window.addEventListener('lakebreath',e=>{
   const x=e.detail;stress?.(x);lung.value=x.lung;received.value=x.received;charge.value=Math.min(1,Math.max(0,(x.B-.2)*9));

   window.dispatchEvent(new CustomEvent('lakepose',{detail:rig.anchors(cam)}));
   if(mode==='soft'||mode==='live'||(mode==='solid'&&$('compareAir')))paint();
  });
  setupPulse((p,a)=>{if($('water'))window.dispatchEvent(new CustomEvent('lakepulse',{detail:p}));phase.value=p;power.value=a;window.dispatchEvent(new CustomEvent('lakeheart',{detail:a}))});
 }
}
