import {Vector3} from 'three';
const $=id=>document.getElementById(id);
const left='#4fffa7',right='#ff686e',axis='#91dfff';
const sides=[['Left',left],['Right',right]];
function chain(g,pts,color,width){
 g.lineCap=g.lineJoin='round';
 g.beginPath();
 pts.forEach((p,i)=>{
  if(!p)return;
  if(pts[i-1])g.lineTo(...p);else g.moveTo(...p);
 });
 g.strokeStyle='#03121cd9';g.lineWidth=width*1.55;g.stroke();
 g.strokeStyle=color;g.lineWidth=width;g.stroke();
 for(const p of pts)if(p){
  g.beginPath();g.arc(...p,width*.84,0,Math.PI*2);
  g.fillStyle='#10232d';g.fill();g.strokeStyle=color;g.lineWidth=width*.38;g.stroke();
 }
}
export function monitorPose(body,camera){
 const feed=$('feed'),overlay=$('bones'),box=$('monitor'),controls=$('diagnostics');
 const raw=feed.getContext('2d'),rig=overlay.getContext('2d');
 const point=new Vector3(),bones=new Map(body.skeleton.bones.map(b=>[b.name,b]));
 const detail=$('detail'),zoom=detail.getContext('2d');
 let video=null,tracked=[];
 function clear(){
  raw.clearRect(0,0,feed.width,feed.height);
  $('confidence').textContent='等待识别';
 }
 function sync(){
  box.hidden=!video||!($('previewOn').checked||$('inputOn').checked);
  detail.hidden=!video||!$('zoomOn').checked;
  overlay.hidden=!video||!$('modelOn').checked;
  clear();drawRig();
 }
 for(const input of controls.querySelectorAll('input'))input.onchange=sync;
 function drawVideo(l,hands=[]){
  tracked=hands;
  if(!video||box.hidden||document.body.classList.contains('focus'))return;
  const w=feed.width,h=feed.height;
  raw.fillStyle='#0e202b';raw.fillRect(0,0,w,h);
  if($('previewOn').checked){
   raw.save();raw.translate(w,0);raw.scale(-1,1);raw.drawImage(video,0,0,w,h);raw.restore();
  }
  const points=(l||[]).map(p=>(p.visibility??1)>.48&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1?
   [(1-p.x)*w,p.y*h]:null);
  $('confidence').textContent=!l?'未识别人体':'腕部可见 '+[points[15],points[16]].filter(Boolean).length+'/2';
  if(!$('inputOn').checked||!l)return;
  const mid=(a,b)=>points[a]&&points[b]?points[a].map((x,i)=>(x+points[b][i])/2):null;
  const neck=mid(11,12),hip=mid(23,24);
  const line=(ids,c,size=5)=>chain(raw,ids.map(i=>points[i]),c,size);
  chain(raw,[hip,neck,points[0]],axis,5);
  line([7,3,2,1,0,4,5,6,8],axis,2);line([9,10],axis,2);
  sides.forEach(([,c],j)=>{
   chain(raw,[neck,points[11+j],points[13+j],points[15+j]],c,6);
   if(hands[j]){
    const pts=hands[j].points.map(p=>[(1-p.x)*w,p.y*h]);
    for(const i of [1,5,9,13,17])chain(raw,[pts[0],...pts.slice(i,i+4)],c,2.5);
    if(hands[j].pinch)chain(raw,[pts[4],pts[8]],'#ffd48c',5);
   }else line([15+j,17+j,19+j,15+j,21+j],c,3);
   chain(raw,[points[11+j],points[23+j],hip],c,3);
   line([23+j,25+j,27+j,29+j,31+j,27+j],c,4);
  });
 }
 function drawRig(){
  if((overlay.hidden&&detail.hidden)||document.body.classList.contains('focus'))return;
  rig.clearRect(0,0,overlay.width,overlay.height);
  // Read final posed matrices after Three renders the actor. No raw pose proxy.
  const xy=name=>{
   const bone=bones.get(name);if(!bone)return null;
   point.setFromMatrixPosition(bone.matrixWorld).project(camera);
   return [(1+point.x)*overlay.width/2,(1-point.y)*overlay.height/2];
  };
  if(!detail.hidden){
   zoom.clearRect(0,0,760,412);
   zoom.fillStyle='#344852';zoom.fillRect(379,24,2,364);
   sides.forEach(([side,color],j)=>{
    const name=side+'Hand',wrist=xy(name),cx=190+380*j;
    zoom.save();zoom.beginPath();zoom.rect(cx-186,52,372,356);zoom.clip();
    const at=n=>{
     const p=xy(name+n);
     return [cx+2.65*(p[0]-wrist[0]),229+2.65*(p[1]-wrist[1])];
    };
    for(const n of ['Thumb','Index','Middle','Ring','Pinky'])
     chain(zoom,[at(''),...[1,2,3,4].map(k=>at(n+k))],color,4);
    zoom.restore();
    zoom.font='24px sans-serif';zoom.fillStyle=color;
    zoom.fillText(j?'右手':'左手',cx-160,38);
    zoom.fillStyle=tracked[j]?.pinch?'#ffd48c':'#c4d6da';
    zoom.fillText(!tracked[j]?'未追踪':tracked[j].pinch?'捏合':'追踪中',cx+62,38);
   });
  }
  if(overlay.hidden)return;
  chain(rig,['Spine','Spine1','Spine2','Neck','Head','HeadTop_End'].map(xy),axis,9);
  for(const [s,c] of sides){
   for(const n of ['Thumb','Index','Middle','Ring','Pinky'])
    chain(rig,[xy(s+'Hand'),...[1,2,3,4].map(k=>xy(s+'Hand'+n+k))],c,2);
   chain(rig,[xy('Neck'),...['Shoulder','Arm','ForeArm','Hand','HandMiddle1'].map(n=>xy(s+n))],c,10);
  }
 }
 return {drawVideo,drawRig,clear,open(v){
  video=v;feed.height=Math.round(feed.width*v.videoHeight/v.videoWidth);
  controls.hidden=false;sync();drawVideo();
 },close(){
  video=null;controls.hidden=true;sync();rig.clearRect(0,0,overlay.width,overlay.height);
 }};
}
