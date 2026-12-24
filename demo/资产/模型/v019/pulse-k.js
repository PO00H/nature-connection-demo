import {BioInput} from '../../../bio-input.js';
const $=id=>document.getElementById(id);
class Sensor extends BioInput {
 packet=null;
 count=0;
 disconnectBluetooth(){
  this.device?.removeEventListener('gattserverdisconnected',this._handleDisconnected);
  this.characteristic?.removeEventListener('characteristicvaluechanged',this._handleHRChanged);
  if(this.device?.gatt.connected)this.device.gatt.disconnect();
  this.bleConnected=false;
 }
 _handleHRChanged(e){
  const v=e.target.value;
  if(!v||v.byteLength<2+(v.getUint8(0)&1))return;
  const bpm=v.getUint8(0)&1?v.getUint16(1,true):v.getUint8(1);
  if(bpm<35||bpm>210)return;
  super._handleHRChanged(e);
  this.packet=this.lastBlePacketAt;this.count++;
 }
}
export function setupPulse(draw,report=null){
 const slider=$('tempo'),connect=$('connect'),toggle=$('pulse'),source=$('source');
 const retry=$('retry'),age=$('packetAge');
 const sim=new BioInput();
 let input=sim,busy=false,enabled=true,last=0,lit=false,valid=false;
 slider.oninput=()=>sim.setSimulatedBpm(slider.value);
 toggle.onclick=()=>{
  enabled=!enabled;toggle.setAttribute('aria-pressed',enabled);
  toggle.textContent=enabled?'波光已开':'波光已关';
 };
 function release(){
  if(input!==sim)input.disconnectBluetooth();
  input=sim;valid=false;
 }
 connect.onclick=async()=>{
  if(busy)return;
  if(input!==sim){release();source.textContent='模拟心率';return}
  busy=true;connect.disabled=true;
  const sensor=new Sensor({onStatus:(s,type)=>{if(busy&&type!=='ok')source.textContent=s}});
  input=sensor;valid=false;
  const ok=await sensor.connectBluetooth();
  if(!ok||sensor!==input){
   sensor.disconnectBluetooth();
   if(sensor===input)input=sim;
   source.textContent+=' · 模拟心率';
  }
  busy=false;connect.disabled=false;
 };
 retry.onclick=()=>{if(!busy){release();connect.click()}};
 window.addEventListener('pagehide',release);
 function frame(now){
  requestAnimationFrame(frame);
  if(now-last<32)return;
  const dt=(now-last)/1000;last=now;
  const mock=input===sim;
  slider.disabled=!mock;
  if(!busy)connect.textContent=mock?'连接 HeartCast':'返回模拟';
  const elapsed=mock||input.packet===null?null:Math.max(0,now-input.packet);
  const alive=mock||(!busy&&input.bleConnected&&elapsed!==null&&elapsed<8000);
  retry.hidden=mock||busy||alive||(input.bleConnected&&elapsed===null&&now-input.lastBlePacketAt<8000);
  const note=mock||busy||elapsed===null?'':input.count+' 包 · '+Math.floor(elapsed/1000)+' 秒前';
  if(age.textContent!==note)age.textContent=note;
  if(!mock&&!busy)source.textContent=!input.bleConnected?'已断开 · 波光暂停':elapsed===null?(retry.hidden?'等待首条心率':'未收到心率 · 可重连'):alive?'蓝牙心率':'信号中断 · 波光暂停';
  if(alive&&!valid){input.smoothBpm=input.rawBpm;input.beatPhase=0}
  valid=alive;
  const show=alive&&enabled;
  $('bpm').textContent=alive?input.rawBpm:'—';
  const state=show||(report&&alive)?input.update(dt):null;
  if(show)draw(state.beatPhase,state.beatPulse);
  else if(lit)draw(-1,0);
  if(report){
   const kind=mock?'sim':busy?'pairing':!input.bleConnected?'lost':alive?'ble':
    elapsed===null&&retry.hidden?'pending':'stale';
   report(kind,alive?input.smoothBpm:null,alive?input.beatPhase:null,alive?input.rawBpm:null,mock?null:input.count);
  }
  lit=show;
 }
 requestAnimationFrame(frame);
}
