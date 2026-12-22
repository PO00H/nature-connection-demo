// Scene update intervals, not display refresh intervals or GPU execution times.
const $=id=>document.getElementById(id);
let ready,first,last,count,calls,heapPeak,maxGap,nextReport,wrap=[],hist,mode;
// Only the full environmental edition exposes flight and sampling counts.
let transfer,peaks;
function countFlow(){
 if(!transfer)return;
 const {field,flights}=transfer;
 peaks.在途记录峰值=Math.max(peaks.在途记录峰值,flights.length);
 peaks.光点名额峰值=Math.max(peaks.光点名额峰值,field.activeCount);
 peaks.可见光点峰值=Math.max(peaks.可见光点峰值,field.visibleCount);
 peaks.最高降级档=Math.max(peaks.最高降级档,field.tier);
}
const stress=new URLSearchParams(location.search).get('stress')||'无';
const heap=()=>Number.isFinite(performance.memory?.usedJSHeapSize)?+(performance.memory.usedJSHeapSize/1048576).toFixed(1):null;
function reset(){
 first=last=count=calls=maxGap=nextReport=0;heapPeak=null;
 transfer=peaks=null;
 hist=new Uint32Array(10001);
 mode=null;$('stats').textContent='采样中…';
}
function percentile(p){
 let n=Math.ceil(count*p);
 for(let i=0;i<hist.length;i++)if((n-=hist[i])<=0)return i===10000?'≥1000':i/10;
}
function report(){
 if(!count)return;
 const duration=last-first;
 const snapshot={场景就绪毫秒:ready,压力档:stress,输入:mode,秒:+(duration/1000).toFixed(1),更新帧数:count,
  平均FPS:+(1000*count/duration).toFixed(2),中位毫秒:percentile(.5),P95毫秒:percentile(.95),
  最大间隔毫秒:+maxGap.toFixed(1),每帧绘制:+(calls/count).toFixed(2),主页面JS堆峰值MiB:heapPeak};
 $('stats').textContent=mode+' · '+snapshot.秒+' s · '+snapshot.平均FPS+' FPS · 中位 '+snapshot.中位毫秒+
 ' ms · P95 '+snapshot.P95毫秒+' ms · '+snapshot.每帧绘制+' 次绘制/帧 · JS 堆峰值 '+(heapPeak??'—')+' MiB';
 if(window.lakeProfile){
  $('stats').textContent=mode+' · '+snapshot.秒+' s · '+snapshot.平均FPS+' FPS · P95 '+snapshot.P95毫秒+
   ' ms · '+snapshot.每帧绘制+' 次/帧 · 堆 '+(heapPeak??'—')+' MiB';
 }
 if(peaks)snapshot[(document.querySelector('main')?.dataset.edition||'V020f')+'调度']=peaks;
 return snapshot;
}
function sample({detail:x}){
 const t=performance.now();
 ready??=Math.round(t);
 if($('metrics').hidden||document.hidden)return;
 const current=($('actor').hidden?'净景':$('start').getAttribute('aria-pressed')==='true'?'摄像头':'静态人物')+
  ' / '+($('tempo').disabled?$('source').textContent:'模拟')+' / '+$('pulse').textContent;
 if(mode!==current){reset();mode=current;first=last=t;nextReport=t+1000;return}
 if(x?.field){
  transfer=x;
  peaks??={在途记录峰值:0,光点名额峰值:0,可见光点峰值:0,最高降级档:0};
  // The two canvases are drawn just after lakebreath, within this same frame.
  queueMicrotask(countFlow);
 }
 const gap=t-last;last=t;count++;maxGap=Math.max(maxGap,gap);
 hist[Math.min(10000,Math.round(gap*10))]++;
 if(t>=nextReport){
  const mb=heap();if(mb!==null)heapPeak=Math.max(heapPeak||0,mb);
  report();nextReport=t+1000;
 }
}
window.addEventListener('lakebreath',sample);
$('perfToggle').onclick=()=>{
 const active=$('metrics').hidden;
 $('metrics').hidden=!active;$('perfToggle').setAttribute('aria-pressed',active);
 for(const restore of wrap)restore();
 wrap=[];
 if(!active)return;
 reset();
 for(const canvas of [document.querySelector('main canvas'),$('actor')]){
  const gl=canvas.getContext('webgl2');if(!gl)continue;
  for(const key of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
   const orig=gl[key];
   gl[key]=function(...args){calls++;return orig.apply(gl,args)};
   wrap.push(()=>{gl[key]=orig});
  }
 }
};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!$('metrics').hidden)reset()});
$('resetMetrics').onclick=reset;
$('saveMetrics').onclick=()=>{
 const snapshot=report();if(!snapshot)return;
 if(window.lakeProfile)snapshot['湖景分段']=window.lakeProfile.report();
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'}));
 link.download=(document.querySelector('main')?.dataset.edition||'V019l')+'-'+Date.now()+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
