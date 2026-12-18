import {BioInput} from '../../../bio-input.js';
const $=id=>document.getElementById(id);
class Sensor extends BioInput {
 packet=0;
 _handleHRChanged(e){
  const v=e.target.value;
  if(!v||v.byteLength<2+(v.getUint8(0)&1))return;
  const last=this.lastBlePacketAt;
  super._handleHRChanged(e);
  if(this.lastBlePacketAt!==last)this.packet=this.lastBlePacketAt;
 }
}
export function setupPulse(draw){
 const slider=$('tempo'),connect=$('connect'),toggle=$('pulse'),source=$('source');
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
 window.addEventListener('pagehide',release);
 function frame(now){
  requestAnimationFrame(frame);
  if(now-last<32)return;
  const dt=(now-last)/1000;last=now;
  const mock=input===sim;
  slider.disabled=!mock;
  if(!busy)connect.textContent=mock?'连接 HeartCast':'返回模拟';
  const alive=mock||(!busy&&input.bleConnected&&input.packet>0&&now-input.packet<8000);
  if(!mock&&!busy)source.textContent=!input.bleConnected?'已断开 · 波光暂停':!input.packet?'等待首条心率':alive?'蓝牙心率':'信号中断 · 波光暂停';
  if(alive&&!valid){input.smoothBpm=input.rawBpm;input.beatPhase=0}
  valid=alive;
  const show=alive&&enabled;
  $('bpm').textContent=alive?input.rawBpm:'—';
  if(show){
   const state=input.update(dt);
   draw(state.beatPhase,state.beatPulse);
  }else if(lit)draw(-1,0);
  lit=show;
 }
 requestAnimationFrame(frame);
}
