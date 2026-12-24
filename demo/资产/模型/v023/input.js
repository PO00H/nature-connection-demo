import {breathInput as form} from '../v020f/input.js?rev=2';
import {Session} from './score.mjs';
import {heart} from './pulse.js';

export function breathInput(){
 const x=new Session();
 x.heart=heart;
 const label=document.getElementById('lifeRead');
 const detail=document.getElementById('feedback');
 let last=-1;
 window.addEventListener('lakebreath',()=>{
  if(last===x.time||x.time>last&&x.time-last<.15)return;
  last=x.time;
  label.textContent='生机 '+Math.floor(x.vitality*100)+'%';
  const h=x.stability===null?x.rates.length?'采样中':'暂无信号':x.stability>.75?'波动较小':x.stability>.3?'有起伏':'波动较大';
  detail.textContent=(heart.source==='sim'?'模拟心率':'心率')+' · '+h+'　'+(x.phase==='rest'||!x.active?'呼吸待机':x.rhythm>.68?'节奏舒展':'节奏调整中');
 });
 return form(x);
}
