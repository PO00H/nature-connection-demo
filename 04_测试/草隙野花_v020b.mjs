import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {wildflowers} from '../demo/资产/模型/v020b/slope/wildflowers.mjs';
const dir=new URL('../demo/资产/模型/v020b/slope/',import.meta.url);
const sources=['roots','edge','right','middle','infill','margin','focus'].map(name=>{
 const b=readFileSync(new URL(name+'.bin',dir));
 return new Float32Array(b.buffer,b.byteOffset,b.byteLength/4);
});
const rows=new Float32Array(sources.reduce((n,b)=>n+b.length,0));
let head=0;
for(const a of sources){rows.set(a,head);head+=a.length}
const data=wildflowers(rows);
assert.deepEqual(data,wildflowers(rows));
const used=new Set(),groups=[0,0,0];
let reds=0,previous=-Infinity;
for(const {i,height,radius,red,zone,onset,bloom,lean} of data){
 assert(i%7===0&&!used.has(i));used.add(i);
 const [x,y,z]=rows.subarray(i,i+3),scale=2011.73/(4.8-z);
 const px=1472+x*scale,py=974.14+(1.07-y)*scale;
 assert(y>-.32&&z>=previous&&py-height*scale>750&&py<1270);
 previous=z;
 assert(Math.abs(px-1472)>92&&(px<1910||px>2260));
 assert(radius>=.016&&radius<=.063&&radius*scale<6.5);
 assert(height>.08&&height<.50&&Math.abs(lean)<.16);
 assert(onset>=.29&&bloom>=onset+.16&&bloom+.14<=1);
 const my=153.6+.342*(974.14-py)+1952/(4.8-z);
 assert(my>160&&my+.342*height*scale<522);
 if(zone===2)assert(y<-.08&&red===0);
 reds+=red;groups[zone]++;
}
assert(groups.every(n=>n>=10));
assert(reds/data.length>.15&&reds/data.length<.4);
console.log({total:data.length,reds,groups});
