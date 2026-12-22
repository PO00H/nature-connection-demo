// Slow only the existing breath input. Camera input and pulse clocks keep
// running. No seeking, edited balances or synthetic growth states.
export function opening(doc){
 const id=s=>doc.getElementById(s);
 const button=id('opening'),auto=id('auto'),restart=id('restart'),pause=id('pause');
 let active=false;
 function mark(on){
  active=on;
  button.textContent=on?'恢复原速':'慢放开场';
  button.setAttribute('aria-pressed',String(on));
 }
 restart.addEventListener('click',()=>mark(false));
 button.addEventListener('click',()=>{
  if(active){mark(false);return}
  auto.checked=true;
  auto.dispatchEvent(new Event('change'));
  restart.click();mark(true);
 });
 return (dt,x,empty)=>{
  button.disabled=empty;
  if(active&&!auto.checked)mark(false);
  if(!active||empty)return dt;
  if(x.time>=5.6-1e-7){
   mark(false);
   if(pause.getAttribute?.('aria-pressed')!=='true')pause.click();
   return 0;
  }
  // Four times slower through the two historical discontinuities.
  return Math.min(5.6-x.time,dt*(x.time<1.42?.32:x.time<4.36?.25:.32));
 };
}
