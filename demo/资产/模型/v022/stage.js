import {heart} from './pulse.js';

const $=s=>document.getElementById(s);
const text=(id,value)=>{
 const el=$(id);
 if(el.textContent!==value)el.textContent=value;
};
const drawer=$('drawer'),auto=$('auto'),pause=$('pause'),hold=$('hold');
const main=document.querySelector('main'),body=document.body;
const ready=()=>body.classList.contains('ready');
const pressed=el=>el.getAttribute('aria-pressed')==='true';
const clean=on=>{
 body.classList.toggle('focus',on);
 if(on)document.activeElement?.blur();
};
const select=$('cameraSource');
let noticeTimer,resting=false,lastStatus='',lastCamera,previousShown='',lastUI=-1000;
function notice(value){
 text('notice',value);
 $('notice').hidden=false;clearTimeout(noticeTimer);
 noticeTimer=setTimeout(()=>$('notice').hidden=true,3100);
}
function hidePreview(){
 for(const id of ['previewOn','inputOn']){
  const input=$(id);
  if(input.checked){input.checked=false;input.dispatchEvent(new Event('change'))}
 }
}
async function cameras(){
 try{
  const devices=await navigator.mediaDevices?.enumerateDevices();
  if(!devices)return;
  const previous=select.value;
  select.options.length=1;
  let i=0;
  for(const d of devices){
   if(d.kind!=='videoinput'||!d.deviceId)continue;
   i++;
   select.add(new Option(d.label||'摄像头 '+i,d.deviceId));
  }
  select.value=previous;
  if(select.selectedIndex<0)select.selectedIndex=0;
 }catch{ /* Permission may not yet be granted. The default source still works. */ }
}
function page(key){
 const tabs={heart:'心率来源',camera:'手部追踪',settings:'演示设置'};
 if(key!=='camera')hidePreview();
 if(key==='camera')cameras();
 text('panelTitle',tabs[key]);
 for(const tab of drawer.querySelectorAll('[data-page]')){
  const on=key===tab.dataset.page;
  tab.setAttribute('aria-pressed',String(on));
  $(tab.dataset.page+'Page').hidden=!on;
 }
 drawer.scrollTop=0;
 if(!drawer.open)drawer.showModal();
}
for(const key of ['heart','camera','settings'])$(key+'Menu').onclick=()=>page(key);
for(const tab of drawer.querySelectorAll('[data-page]'))tab.onclick=()=>page(tab.dataset.page);
$('closePanel').onclick=()=>drawer.close();
drawer.addEventListener('click',e=>{
 if(e.target!==drawer)return;
 const r=drawer.getBoundingClientRect();
 if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)drawer.close();
});
drawer.addEventListener('close',()=>{
 hidePreview();
 if(!$('metrics').hidden)$('perfToggle').click();
 document.activeElement?.blur();
});
$('clean').onclick=()=>clean(true);
$('exitView').onclick=main.onclick=()=>clean(false);
async function fullscreen(){
 try{
  if(document.fullscreenElement)await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
 }catch{notice('可使用浏览器菜单进入全屏')}
}
$('full').onclick=fullscreen;
document.addEventListener('fullscreenchange',()=>{
 const label=document.fullscreenElement?'退出全屏':'全屏';
 $('full').title=label+' · F';$('full').setAttribute('aria-label',label);
});
function switchAuto(on){
 auto.checked=on;
 auto.dispatchEvent(new Event('change'));
}
function play(){
 if(!ready())return;
 resting=false;
 if(auto.checked)pause.click();
 else switchAuto(true);
}
$('autoPlay').onclick=play;
$('restart').addEventListener('click',()=>{
 switchAuto(false);resting=false;lastUI=-1000;
},true);
$('finish').onclick=()=>{
 switchAuto(false);resting=true;drawer.close();
};
$('once').addEventListener('click',()=>{resting=false;drawer.close()},true);
$('particles').onclick=()=>$('particles').setAttribute('aria-pressed',String(!pressed($('particles'))));
function manual(){
 if(auto.checked)switchAuto(false);
 resting=false;
}
hold.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.button===0)manual()},true);
hold.addEventListener('keydown',e=>{if(e.code==='Space'||e.code==='Enter')manual()},true);
let keyHeld=false;
function release(){
 if(!keyHeld)return;
 keyHeld=false;
 hold.onkeyup?.({code:'Space'});
}
window.addEventListener('keydown',e=>{
 if(!ready()||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return;
 if(drawer.open)return;
 if(e.key==='Escape'){clean(false);return}
 if(e.code==='Space'){
  if(e.target===hold)return;
  e.preventDefault();
  if(!e.repeat&&!keyHeld){manual();keyHeld=true;hold.onkeydown?.(e)}
  return;
 }
 if(e.repeat)return;
 if(e.code==='KeyA')play();
 if(e.code==='KeyH')clean(!body.classList.contains('focus'));
 if(e.code==='KeyF')fullscreen();
});
window.addEventListener('keyup',e=>{if(e.code==='Space')release()});
window.addEventListener('blur',()=>keyHeld=false);
document.addEventListener('visibilitychange',()=>{if(document.hidden)release()});
const time=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0');
const heartLabels={sim:'模拟',ble:'实时',lost:'已断开',stale:'中断',pending:'等候',pairing:'连接中',none:'准备中'};
function renderSources(){
 const status=heart.source;
 if(status!==lastStatus){
  if(status==='lost'||status==='stale')notice(auto.checked&&!pressed(pause)?'心率中断，模拟呼吸继续':'心率中断，波光暂停');
  if(status==='ble'&&lastStatus!==status)notice('已收到蓝牙心率');
  lastStatus=status;
  text('heartTag',heartLabels[status]);
  $('mockControls').hidden=status!=='sim';
 }
 text('mockValue',$('tempo').value+' BPM');
 text('heartValue',$('bpm').textContent);
 const enabled=pressed($('start')),info=$('info').textContent;
 const found=info.match(/五指追踪 (\d)\/2/);
 const fingers=Number(found?.[1]||0);
 // The pose and hand models have different confidence thresholds.
 // A wrist can drive the rig even if fingertips are hidden by the knees.
 const wristOnly=info.includes('手部不可用');
 const hasPose=enabled&&(!!found||wristOnly);
 const wrists=hasPose?Number($('info').dataset.wrists||0):0;
 const mode=!enabled?'off':fingers===2?'on':wrists||fingers?'partial':'pending';
 if(lastCamera!==mode){
  lastCamera=mode;body.dataset.camera=mode;
  select.disabled=enabled;
  if(!enabled)hidePreview();
 }
 if(!enabled&&info==='虚化待机')text('info','摄像头未开启');
 const state=enabled&&!$('reset').hidden?'live':'';
 if(state!==previousShown){previousShown=state;if(state)cameras()}
 const handLabel=!enabled?'手部追踪':fingers?'双手 '+fingers+'/2':
  wrists?'手腕 '+wrists+'/2':hasPose?'等待双手':info.includes('头和双肩')?'等待入镜':'识别中';
 text('handTag',handLabel);
 const hint=(!hasPose||fingers===2)?'':!wrists?'让双手和头肩同时入镜，必要时坐远一点。':
  wristOnly?'腕部仍能带动手臂。五指模型未就绪，可关闭摄像头再试。':
  '手腕已定位 '+wrists+'/2。略抬手掌，指尖分开并朝向镜头，避免双手重叠。';
 text('handHelp',hint);
 $('handHelp').hidden=!hint;
 $('cameraMenu').title=enabled?info+(hint?' · '+hint:''):'手部追踪与摄像头';
}
function render({detail:x}){
 const isAuto=auto.checked,stopped=pressed(pause),elapsed=x.autoTime;
 const one=$('once').textContent==='结束本轮';
 const manualMode=!isAuto&&!one&&x.phase!=='rest';
 const stage=stopped?'paused':isAuto?'auto':one?'once':manualMode?'manual':resting?'end':'idle';
 if(body.dataset.stage!==stage)body.dataset.stage=stage;
 const running=isAuto&&!stopped;
 if(pressed($('autoPlay'))!==running)$('autoPlay').setAttribute('aria-pressed',String(running));
 const playLabel=$('autoPlay').querySelector('span');
 const caption=isAuto?(stopped?'继续呼吸':'暂停呼吸'):'自动呼吸';
 if(playLabel.textContent!==caption)playLabel.textContent=caption;
 const phase=stopped?'已暂停':x.active?(x.phase==='out'?'呼气':'吸气'):
  resting?'静坐余韵':manualMode?'自然停顿':'静坐待机';
 text('phaseName',phase);
 text('modeText',manualMode?'手动呼吸':one?'单轮模拟':isAuto?'自动呼吸 · 模拟':'呼吸模拟');
 const now=performance.now();
 if(now-lastUI<62&&now>=lastUI)return;
 lastUI=now;
 renderSources();
 const t=Math.min(elapsed,x.settle),stable=t>=x.settle-1e-6;
 text('timer',time(t+.0001)+' / '+time(x.settle));
 text('journey',stable?'节奏平稳':elapsed>0?'逐渐放缓':'渐缓至平稳');
 $('elapsed').style.transform='scaleX('+(t/x.settle)+')';
 $('lung').style.transform='scale('+(.53+.99*x.lung)+')';
 $('arc').setAttribute('stroke-dashoffset',1-(x.active?x.progress:0));
 text('pace',isAuto&&x.period?(60/x.period).toFixed(1)+' 次 / 分':manualMode?'手动输入':one?'单轮演示':'静坐');
 text('match',!isAuto?'等待开始':!heart.bpm?'独立模拟':x.assist?'约 '+x.beats+' 拍 / 轮':'渐缓中');
}
window.addEventListener('lakebreath',render);
if(!navigator.bluetooth)text('bleHint','此浏览器不支持蓝牙心率。请在 Mac Chrome 中从本机地址打开。仍可使用模拟心率。');
const status=$('status');
new MutationObserver(()=>{
 if(status.textContent.startsWith('加载失败'))text('loadHint',status.textContent);
}).observe(status,{childList:true,subtree:true});
import('../v019/lake.js?rev=3').catch(e=>text('waiting','载入失败 · '+e.message));
