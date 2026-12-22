// Each segment measures JS wall time to submit work. GPU samples cover
// only the lake WebGL2 context, never the separate actor or 2D overlays.
const stages=['光雾与结算','人物与精气','水草','岸坡与树冠','水面与合成','水岸植物','近景草甸','蕨与飘叶','近岸岩石'];
const round=n=>Math.round(n*1000)/1000;
export function meter(gl,trace){
 const ui=document.getElementById('metrics');
 // Stage 1 belongs to the independent character context and the 2D canvas.
 const out=document.getElementById('passes');
 let ext,frames,queue=[],rows,selected=-1,start,active,query,disjoint=0;
 function reset(){
  for(const item of queue)gl.deleteQuery(item.query);
  queue=[];frames=disjoint=0;
  out.textContent='';
  rows=stages.map(()=>({wall:0,gpu:0,n:0,count:0}));
 }
 reset();
 function poll(){
  if(!ext||!queue.length)return;
  const flag=gl.getParameter(ext.GPU_DISJOINT_EXT);
  if(flag)disjoint++;
  while(queue.length){
   const item=queue[0];
   if(!flag&&!gl.getQueryParameter(item.query,gl.QUERY_RESULT_AVAILABLE))break;
   if(!flag){
    const row=rows[item.stage];
    row.gpu+=gl.getQueryParameter(item.query,gl.QUERY_RESULT)*1e-6;
    row.n++;
   }
   gl.deleteQuery(item.query);queue.shift();
  }
 }
 function report(){
  return {frames,disjoint,timer:!!ext,stages:rows.map((r,i)=>({
   name:stages[i],samples:r.count,submitMs:round(r.wall/Math.max(1,r.count)),
   gpuMs:r.n?round(r.gpu/r.n):null,gpuSamples:r.n
  }))};
 }
 function begin(){
  active=trace||(!ui.hidden&&!document.hidden);
  if(!active)return;
  if(ext===undefined)ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  poll();
  // The prime cycle avoids repeatedly sampling the same cached pose.
  const slot=frames%47;
  selected=ext&&queue.length<8&&slot%5===0&&slot!==5&&slot<45?slot/5:-1;
  frames++;
  open(0);
 }
 function open(i){
  if(i===selected){
   query=gl.createQuery();
   if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
  }
  start=performance.now();
 }
 function end(i){
  if(!active)return;
  const row=rows[i];
  row.wall+=performance.now()-start;row.count++;
  if(query){
   gl.endQuery(ext.TIME_ELAPSED_EXT);
   queue.push({stage:i,query});query=null;
  }
  if(i+1<rows.length)open(i+1);
  else if(!ui.hidden&&frames%30===0){
   const r=report().stages;
   const peak=r.reduce((a,b)=>a.submitMs>b.submitMs?a:b);
   const g=r.filter(s=>s.gpuSamples>0).sort((a,b)=>b.gpuMs-a.gpuMs)[0];
   out.textContent='提交最久 · '+peak.name+' '+peak.submitMs.toFixed(2)+' ms　'+
     (g?'湖景 GPU 抽样 · '+g.name+' '+g.gpuMs.toFixed(2)+' ms':ext?'GPU 采样中':'GPU 计时不可用');
  }
 }
 document.getElementById('perfToggle').addEventListener('click',reset);
 document.getElementById('resetMetrics').addEventListener('click',reset);
 document.addEventListener('visibilitychange',reset);
 return {begin,end,report,reset};
}
