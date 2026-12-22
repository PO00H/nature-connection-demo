import {Exchange} from '../../../reciprocity.js?rev=4';
const $=id=>document.getElementById(id);
export function breathInput(x=new Exchange(),describe=null){
 const hold=$('hold'),auto=$('auto'),pause=$('pause');
 const once=$('once');
 let single=false;
 function markSingle(value){
  single=value;
  if(once)once.textContent=value?'结束本轮':'演示一轮';
 }
 let pressed=false,paused=false,last='',revision=0;
 const setPause=flag=>{
  paused=flag;pause.textContent=flag?'继续呼吸':'暂停呼吸';
  pause.setAttribute('aria-pressed',flag);
 };
 function changeMode(on){
  markSingle(false);auto.checked=on;pressed=false;setPause(false);x.begin('rest');
 }
 auto.onchange=()=>changeMode(auto.checked);
 // Only V018 exposes this shortcut. Keep all flights and account balances intact.
 if(once)once.onclick=()=>{
  const start=!single;
  changeMode(false);
  if(start){markSingle(true);x.begin('out')}
 };
 function press(){
  markSingle(false);
  if(pressed)return;
  auto.checked=false;setPause(false);pressed=true;x.begin('in');
 }
 function release(){
  if(!pressed)return;
  pressed=false;x.begin('out');
 }
 hold.onpointerdown=e=>{if(!e.isPrimary||e.button!==0)return;hold.setPointerCapture(e.pointerId);press()};
 hold.onpointerup=release;
 const cancel=()=>{if(pressed){pressed=false;x.begin('rest')}};
 hold.onpointercancel=hold.onlostpointercapture=cancel;
 window.addEventListener('blur',cancel);
 hold.onkeydown=e=>{if(['Space','Enter'].includes(e.code)){e.preventDefault();if(!e.repeat)press()}};
 hold.onkeyup=e=>{if(['Space','Enter'].includes(e.code))release()};
 hold.onblur=cancel;
 pause.onclick=()=>{cancel();setPause(!paused)};
 $('restart').onclick=()=>{markSingle(false);x.reset();pressed=false;setPause(false);revision++};
 return {x,get revision(){return revision},step(dt,empty){
  const frozen=empty||paused||document.hidden||!x.connected;
  if(once)once.disabled=empty;
  if(!frozen){
   x.advance(dt,auto.checked);
   if(single&&!x.active){
    if(x.phase==='out')x.begin('in');
    else {markSingle(false);x.begin('rest')}
   }
  }
  const label=empty?'净景暂停':paused?'已暂停':!x.connected?'信号中断':!x.active&&x.flights.length?(x.toBody>x.toRock?'余光汇入胸口':'余光抵达岸石'):!x.active?(pressed?'吸气结束 · 松开呼气':'按住吸气') :
    x.phase==='out'?'呼气 · 送往右岸':x.amount>0?'吸气 · 回到双手':x.toRock>0?'吸气 · 等待抵岸':'吸气 · 右岸尚无余光';
  const status=(single?'单轮模拟':auto.checked?'模拟':'手动')+'　'+(describe?describe(x,label,frozen):label);
  if(last!==status){$('flow').textContent=last=status}
  $('shore').value=x.E;$('bodyLight').value=x.B;
  $('shoreN').value=x.E.toFixed(3);$('bodyN').value=x.B.toFixed(3);
  $('progress').style.transform='scaleX('+x.lung+')';
  hold.setAttribute('aria-pressed',pressed);
  return !frozen;
 }};
}
