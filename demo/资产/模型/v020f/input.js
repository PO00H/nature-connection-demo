import {breathInput as original} from '../v015/breath.js?rev=6';
import {Exchange,zones} from './regions.mjs';
import {cut} from './signal.mjs';

export function breathInput(x=new Exchange()){
 const trail=document.getElementById('habitats');
 const meter=document.getElementById('quota');
 const stats=document.getElementById('metrics');
 const label=document.getElementById('storeName');
 const bars=zones.map(z=>{
  const cell=document.createElement('div');
  cell.dataset.zone=z.id;
  const title=document.createElement('span'),bar=document.createElement('meter');
  title.textContent=z.name;bar.min=0;bar.max=z.capacity;
  cell.append(title,bar);trail.append(cell);return bar;
 });
 const edition=document.querySelector('main').dataset.edition;
 function phase(x,label,frozen){
  if(cut.value===2944||frozen)return label;
  if(!x.active&&x.flights.length)return x.toBody>x.toRock?'余光汇入胸口':'余光抵达湖岸';
  if(!x.active)return label;
  const focus=zones[x.field.focus].name;
  if(x.phase==='out')return '呼气 · '+focus+'回暖';
  if(!x.amount)return x.toRock?'吸气 · 等待抵岸':'吸气 · 湖岸尚无余光';
  return '吸气 · '+focus+'归掌';
 }
 const control=original(x,phase),step=control.step;
 let next=0,old=null;
 control.step=(dt,empty)=>{
  const active=step(dt,empty);
  if(old!==(cut.value===2944)){
   old=cut.value===2944;
   label.textContent=old?'岸石储量':'全景储量';
  }
  if(!stats.hidden&&performance.now()>=next){
   next=performance.now()+190;
   const s=x.field;
   for(let i=0;i<bars.length;i++){
    const m=bars[i];m.value=s.stored[i];
    m.title=(m.value*100).toFixed(2)+' / '+(m.max*100).toFixed(0);
    m.parentNode.classList.toggle('source',i===s.focus&&!empty);
   }
   const tier=['完整','减尾迹','疏远景'][s.tier];
   meter.textContent=edition+'　'+tier+'　·　在途 '+x.flights.length+'　·　可见 '+s.visibleCount;
  }
  return active;
 };
 return control;
}
