import assert from 'node:assert/strict';
import {grove} from '../demo/资产/模型/v020b/slope/grove.mjs';
const {wood,leaves}=grove();
assert.deepEqual(grove(),{wood,leaves});
assert(wood.length>100&&leaves.length>500);
// Open 5-sided cylinder, 4 rim pairs for green and 6 for red, plus the tip.
const triangles=wood.length*10+leaves.reduce((sum,l)=>sum+(l[13]?14:10),0);
assert(triangles<90000);
const key=p=>p.slice(0,3).map(x=>x.toFixed(5)).join(',');
const nodes=new Map();
for(const a of wood){
 assert.equal(a.length,13);
 assert(a.every(Number.isFinite)&&a[6]>0&&a[7]>0);
 assert(a[8]>0&&a[8]<a[9]&&a[9]<1);
 nodes.set(key(a.slice(3)),a[9]);
}
for(const a of wood){
 if(nodes.has(key(a)))assert(a[8]+1e-6>=nodes.get(key(a)));
}
let red=0;
for(const a of leaves){
 assert.equal(a.length,14);
 assert(a.every(Number.isFinite));
 assert(nodes.has(key(a))&&a[7]>=nodes.get(key(a))&&a[8]>a[7]&&a[8]<1);
 const [x,y,z]=a,d=4.8-z;
 const u=1472+2011.73*x/d,v=974.14+2011.73*(1.07-y)/d;
 const mirror=153.6+.342*(974.14-v)+1952/d;
 assert(u<1000&&v>462&&v<1190&&mirror>165&&mirror<513,[u,v,mirror].join());
 if(a[13]===1){red++;assert(u<455&&v<830)}
}
assert(red>100&&red<leaves.length*.46);
console.log({wood:wood.length,leaves:leaves.length,red,triangles});
