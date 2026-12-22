import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as tree from '../demo/资产/模型/v020b/slope/crown10.mjs';
const {anchors}=JSON.parse(readFileSync(new URL('../demo/资产/模型/v014/scene.json',import.meta.url)));
const prev=tree.crown10(anchors);
const {stems,leaves}=tree.crown10(anchors,11);
const project=([x,y,z])=>[1472+2011.73*x/(4.8-z),974.14+(1.07-y)*2011.73/(4.8-z)];
const wings=rows=>rows.reduce((cnt,l)=>{
 const [x,y]=project(l.base);
 if(y>0&&x>0&&x<900)cnt[0]++;
 if(y>0&&x>2150&&x<2944)cnt[1]++;
 if(y>240&&x>1210&&x<1670)cnt[2]++;
 return cnt;
},[0,0,0]);
const old=wings(prev.leaves),now=wings(leaves);
assert(now[0]>old[0]*1.3&&now[1]>old[1]*1.3,'两翼叶量不足');
assert(now[2]<=old[2],'保护中央主干');
assert.equal(prev.leaves.length,14257);
assert(leaves.length*12+stems.length*6<414000);
const nodes=new Map();
for(const s of stems){
 if(s.wa>0){
  const parent=nodes.get(s.a);
  assert(parent&&parent.end<=s.start&&s.wa===parent.wb);
 }
 assert(s.end<1&&s.start<s.end);
 nodes.set(s.b,s);
}
for(const l of leaves){
 const p=nodes.get(l.base);
 assert(p&&p.wb===l.flex&&p.end<=l.start);
 assert(l.end<1&&l.start<l.end);
 const [x,y]=project(l.base);
 assert(y<633&&Number.isFinite(x));
}
const lower=leaves.filter(l=>project(l.base)[1]>392);
assert(lower.length>850);
assert(lower.some(l=>l.light>.74)&&lower.some(l=>l.light<.37));
console.log({buds:stems.filter(s=>!s.wa).length,stems:stems.length,leaves:leaves.length,old,now,lower:lower.length});
