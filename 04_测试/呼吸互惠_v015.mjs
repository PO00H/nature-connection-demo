import assert from 'node:assert/strict';
import {Exchange,MAX_FLIGHTS} from '../demo/reciprocity.js';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
function run(hz){
 const x=new Exchange();let max=0;
 function advance(seconds,auto=false){
  for(let i=0;i<Math.round(seconds*hz);i++){
   x.advance(1/hz,auto);
   max=Math.max(max,x.flights.length);assert.ok(max<=MAX_FLIGHTS);
   const pending=x.flights.reduce((a,b)=>a+b.qty,0);
   close(x.toBody+x.toRock,pending);
   close(x.E+x.B+pending+x.spent,.2+x.supplied);
   assert.ok(x.E>=-1e-9&&x.B>=.2-1e-9&&x.E+x.toRock<=1.000001&&x.B+x.toBody<=1.000001);
  }
 }
 x.begin('in');advance(2);close(x.E,0);close(x.B,.2);assert.equal(x.id,0);
 x.begin('out');advance(2);
 const released=x.id,first=x.flights.map(f=>f.id);
 assert.ok(x.toRock>0&&x.E>0);x.begin('in');
 assert.deepEqual(first,x.flights.map(f=>f.id));
 advance(2);assert.equal(x.flights.filter(f=>!f.incoming).length,0);
 const inhaled=x.id-released;
 assert.ok(x.toBody>0&&inhaled>0);const prev=x.flights.map(f=>f.id);
 x.begin('out');assert.deepEqual(prev,x.flights.map(f=>f.id));
 advance(.5);assert.ok(x.flights.every(f=>!f.incoming||prev.includes(f.id)));
 const snap=JSON.stringify(x);x.advance(0);assert.equal(snap,JSON.stringify(x));
 x.connected=false;const frozen=JSON.stringify(x);advance(2,true);assert.equal(frozen,JSON.stringify(x));x.connected=true;
 advance(2);close(x.toBody,0);
 x.reset();advance(120,true);const state=[x.E,x.B,x.id];
 for(let i=0;i<400;i++){x.begin(i%2?'in':'out');advance(.2)}
 x.begin('rest');advance(3);assert.equal(x.flights.length,0);
 close(x.toRock,0);close(x.toBody,0);
 x.reset();advance(480,true);
 const previous=x.id;advance(8,true);assert.ok(x.id>previous+20&&x.E<1&&x.B<1);
 console.log('after 8 minutes',x.id-previous,'particles in next cycle');
 x.reset();x.begin('out');advance(15);close(x.E,.04);x.begin('in');advance(10);close(x.E,0);
 console.log({hz,released,inhaled,max,state});return state;
}
const a=run(30),b=run(60);a.forEach((v,i)=>close(v,b[i]));
