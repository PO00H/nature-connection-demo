import assert from 'node:assert/strict';
import {grove} from '../demo/资产/模型/v020b/slope/grove.mjs';
const left=grove(),right=grove('right');
assert.deepEqual(right,grove('right'));
function project([x,y,z]){
 const d=4.8-z;
 return [1472+2011.73*x/d,974.14+2011.73*(1.07-y)/d,153.6+(.342*2011.73*(y-1.07)+1952)/d];
}
function checkPoint(point){
 const [x,y,m]=project(point);
 assert(x>1910&&x<3010&&y>452&&y<1140&&m>163&&m<520,[x,y,m].join());
 // Allow headroom for flutter and the bright sapling's halo.
 assert(y<833||x>2280,'growth inside the protected sapling area');
}
const key=p=>p.slice(0,3).map(x=>x.toFixed(5)).join(',');
const sockets=new Map();
for(const a of right.wood){
 assert(a.every(Number.isFinite)&&a[8]>0&&a[9]>a[8]&&a[9]<1);
 checkPoint(a);checkPoint(a.slice(3));
 sockets.set(key(a.slice(3)),a[9]);
}
for(const a of right.wood)if(sockets.has(key(a)))assert(a[8]>=sockets.get(key(a)));
for(const a of right.leaves){
 assert(a.every(Number.isFinite)&&a[7]>=sockets.get(key(a))&&a[7]<a[8]&&a[8]<1);
 // Reserve the branch cache through x=2010, including bent leaf tips.
 const [x,y,z,u,v,w,r]=a;
 const minX=1472+2011.73*(x+Math.min(0,u)-1.5*r)/(4.8-z+Math.abs(w)+r);
 assert(minX>2010,'leaf crosses elder cache');
 checkPoint(a);checkPoint(a.slice(0,3).map((v,i)=>v+a[3+i]));
}
const warm=bank=>bank.leaves.filter(a=>a[13]===1).map(a=>project(a)[1]);
const red=warm(right),original=warm(left);
assert(red.length>0&&red.length<original.length*.8);
assert(Math.min(...red)>Math.min(...original)+55);
const triangles=10*(right.wood.length+right.leaves.length)+4*red.length;
assert(triangles<60000);
console.log({stems:right.wood.length,leaves:right.leaves.length,red:red.length,triangles});
