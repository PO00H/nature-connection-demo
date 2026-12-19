import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const demo=new URL('../demo/',import.meta.url);
const source=await readFile(new URL('资产/模型/v019/pulse-k.js',demo),'utf8');
const {setupPulse}=await import('data:text/javascript;base64,'+Buffer.from(source.replace('../../../bio-input.js',new URL('bio-input.js',demo).href)).toString('base64'));
const ui={};let next,phase,device,char;
globalThis.document={getElementById:id=>ui[id]??={setAttribute(){},click(){return this.onclick()}}};
globalThis.window=new EventTarget();
globalThis.requestAnimationFrame=f=>next=f;
Object.defineProperty(globalThis,'navigator',{value:{bluetooth:{async requestDevice(){
 device=new EventTarget();char=new EventTarget();
 char.startNotifications=async()=>{};
 device.gatt={connected:true,connect:async()=>({getPrimaryService:async()=>({getCharacteristic:async()=>char})}),
 disconnect(){this.connected=false;device.dispatchEvent(new Event('gattserverdisconnected'))}};
 return device;
}}}});
let now=100;
Object.defineProperty(globalThis,'performance',{value:{now:()=>now}});
function step(dt=50){now+=dt;next(now)}
function packet(...bytes){char.value=new DataView(Uint8Array.from(bytes).buffer);char.dispatchEvent(new Event('characteristicvaluechanged'));step()}
setupPulse(p=>phase=p);step();assert.equal(ui.bpm.textContent,72);
await ui.connect.click();step();assert.equal(phase,-1);
packet(1,85);assert.equal(ui.bpm.textContent,'—');
packet(0,78);assert.equal(ui.bpm.textContent,78);assert(phase>=0);
packet(1,84,0);assert.equal(ui.bpm.textContent,84);
step(8050);assert.equal(phase,-1);assert(!ui.retry.hidden);
packet(0,81);assert(phase>=0&&ui.retry.hidden);
device.gatt.disconnect();step();assert.equal(phase,-1);
ui.retry.click();await new Promise(r=>setImmediate(r));packet(0,76);assert.equal(ui.bpm.textContent,76);
await ui.connect.click();step();assert.equal(ui.bpm.textContent,72);assert(!device.gatt.connected);
console.log('模拟蓝牙通过，首包等待、异常包、8/16 位、超时、恢复、断开重连和返回模拟');
