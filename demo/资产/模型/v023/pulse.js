import {setupPulse as watch} from '../v019/pulse-k.js?rev=23';

// Committed once per display sample, including inactive and stale states.
export const heart={source:'none',bpm:null,phase:null};
export function setupPulse(draw){
 watch(draw,(source,bpm,phase,raw,packet)=>{
  heart.packet=packet;
  heart.raw=raw;
  heart.source=source;
  heart.bpm=bpm;
  heart.phase=phase;
  if(document.body.dataset.heart!==source)document.body.dataset.heart=source;
 });
}
