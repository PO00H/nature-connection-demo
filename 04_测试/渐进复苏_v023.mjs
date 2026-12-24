import assert from 'node:assert/strict';
import {Session} from '../demo/资产/模型/v023/score.mjs';
function run(kind,hz=30){
 const x=new Session(),samples=[];
 for(let s=0;s<180;s++){
  x.heart={source:kind==='lost'?'lost':'ble',bpm:kind==='rough'?(s%2?88:60):72,phase:.2};
  for(let i=0;i<hz;i++){
   const v=x.vitality;
   if(kind==='short'&&!i)x.begin(s%2?'in':'out');
   x.advance(1/hz,kind!=='short');
   assert(x.vitality>=v&&x.vitality<=1);
   assert(Math.abs(x.E+x.B+x.toBody+x.toRock+x.spent-.2-x.supplied)<1e-7);
  }
  if([10,30,60,90,120,150,180].includes(s+1))samples.push(+x.vitality.toFixed(3));
 }
 x.begin('rest'); const v=x.vitality;x.advance(15,false);assert.equal(x.vitality,v);
 x.reset();assert.equal(x.vitality,0);
 console.log(kind,samples.join(' '));return samples;
}
const a=run('steady');
assert.deepEqual(a,run('steady',60));
for(const k of ['rough','lost','short'])assert(run(k)[4]<a[4]*.7);
assert(a[1]<.18&&a[4]>.62&&a[4]<.96&&a[6]===1);

const live=new Session();
live.heart={source:'ble',packet:1,raw:72,bpm:72,phase:.2};
live.advance(7,true);assert.equal(live.stability,null);
for(let i=2;i<=6;i++){live.heart.packet=i;live.advance(1,true)}
assert.equal(live.stability,1);
live.heart.source='stale';live.advance(.1,true);assert.equal(live.stability,null);
