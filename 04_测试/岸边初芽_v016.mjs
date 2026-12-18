import assert from 'node:assert/strict';
import {Exchange} from '../demo/reciprocity.js';
import {BankState} from '../demo/资产/模型/v016/growth.js';
function replay(hz){
 const x=new Exchange(),state=new BankState(),cycles=[];
 let wind=0;
 for(let frame=1;frame<=hz*32;frame++){
  x.advance(1/hz,true);
  state.step(x,0);
  if(frame<=hz)assert.equal(state.life,0);
  if(frame===4*hz)assert.ok(state.life>0);
  if(frame% (hz*8)===0)cycles.push(state.life);
  wind=Math.max(wind,state.wind);
 }
 assert.ok(wind>.8);
 assert.ok(cycles.every((v,i)=>i===0?v>0:v>cycles[i-1]));
 const prev={...state};
 state.step(x,0);assert.deepEqual({...state},prev);
 x.begin('rest');x.advance(4);state.step(x,0);
 assert.ok(state.wind<.01);
 x.reset();state.step(x,1);
 assert.equal(state.life,0);assert.equal(state.wind,0);
 console.log(hz,cycles);
 return cycles;
}
const a=replay(30),b=replay(60);
assert.ok(a.every((v,i)=>Math.abs(v-b[i])<.005));
