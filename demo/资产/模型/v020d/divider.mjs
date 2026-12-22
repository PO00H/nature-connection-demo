// The same fixed camera is used in detail views: CSS zoom changes the
// visible portion of the framebuffer, so a viewport percentage isn't a UV.
export function clipBoundary(frame,canvas,percent){
 const x=frame.left+frame.width*percent/100;
 return Math.min(2944,Math.max(0,Math.round(2944*(x-canvas.left)/canvas.width)));
}
export function comparison(setBoundary){
 const $=id=>document.getElementById(id);
 const button=$('compareAir'),split=$('splitAir'),label=$('sample');
 const main=document.querySelector('main'),canvas=main.querySelector('canvas');
 const guide=$('guide'),slider=$('crossfade');
 const [left,right]=Array.from(guide.querySelectorAll('span'),el=>el.textContent.trim().split(/\s+/));
 let mode='new';
 function move(){
  if(mode!=='both')return;
  const v=slider.valueAsNumber;
  const edge=145/main.clientWidth*100;
  guide.firstElementChild.hidden=v<edge;
  guide.children[1].hidden=100-v<edge;
  guide.style.setProperty('--cut',v+'%');
  slider.setAttribute('aria-valuetext','左侧 '+left[0]+' 占 '+Math.round(v)+'%，右侧 '+right[0]+' 占 '+Math.round(100-v)+'%');
  setBoundary(clipBoundary(main.getBoundingClientRect(),canvas.getBoundingClientRect(),v));
 }
 function view(next){
  mode=next;
  const old=mode==='old',both=mode==='both';
  guide.hidden=!both;
  button.setAttribute('aria-pressed',String(old));
  split.setAttribute('aria-pressed',String(both));
  button.textContent=old?'切回 '+right[0]:'对比 '+left[0];
  split.textContent=both?'退出滑动':'滑动对比';
  label.textContent=both?left[0]+'  /  '+right[0]:(old?left:right).join(' · ');
  if(both)move();else setBoundary(old?2944:0);
 }
 button.onclick=()=>view(mode==='old'?'new':'old');
 split.onclick=()=>view(mode==='both'?'new':'both');
 slider.oninput=move;
 slider.onkeydown=e=>{if(e.key==='Escape'){view('new');split.focus()}};
 guide.onclick=e=>e.stopPropagation();
 $('rootZoom').addEventListener('click',move);
 $('palmView')?.addEventListener('click',move);
 new ResizeObserver(move).observe(main);
 if(new URLSearchParams(location.search).get('compare')==='1')view('both');
}
