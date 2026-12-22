// V014 exports V007's ANC_02_Bud transforms in web world coordinates.
// The camera is fixed. The lower edge of this scissor stays above branch 04.
export const window09=[1950,1260,580,388];
// Existing bud, outward bias, rise, reach (m), number of shoots, delay, light.
const sites=[
 [291,-1.18,-.14,2.47,7,.185,.90],
 [296,-.94,.27,1.92,6,.342,.98],
 [295,-.83,-.28,1.89,5,.387,.76],
 [292,-.81,.02,1.62,4,.334,.75],
 [297,.87,-.65,1.21,3,.391,.97],
 [294,.89,.39,2.07,6,.288,.84],
 [280,.97,.21,2.99,11,.228,.82],
 [279,.86,.07,1.88,4,.43,.56],
 [293,-.95,.34,1.49,3,.348,.76],
 [300,-.65,.09,1.65,5,.159,.81],
 [301,-.79,.12,.93,2,.418,.58]
];
const add=(a,b,k)=>a.map((v,i)=>v+b[i]*k);
const unit=a=>{const length=Math.hypot(...a);return a.map(v=>v/length)};
const {cos,sin}=Math;

export function sprout(anchors){
 const stems=[],leaves=[];
 for(const [id,dx,dy,reach,count,delay,exposure] of sites){
  const socket=anchors['ANC_02_Bud.'+id];
  if(!socket)throw Error('缺少巨树芽点 '+id);
  const origin=socket.slice(0,3).map(row=>row[3]);
  const tangent=unit(socket.slice(0,3).map(row=>row[2]));
  let state=90113*id;
  const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const r=(a,b)=>a+(b-a)*random();
  function grow(from,v,span,onset,width){
   const a=from.p,b=add(a,v,1),start=from.time+onset,end=start+span;
   const wa=from.flex,wb=wa+.37*Math.hypot(...v);
   stems.push({a,b,start,end,wa,wb,width});
   return {p:b,time:end,flex:wb};
  }
  // The first internode follows the Blender bud axis. Later shoots fork out.
  const fork=grow({p:origin,time:delay,flex:0},tangent.map(x=>x*.155),.04,0,.043);
  // A tight rosette opens at the original bud before its side shoots reach full length.
  for(let j=0;j<4;j++){
   const a=id*.81+j*2.39996;
   const dir=unit(add(tangent,[cos(a),.4*sin(2*a),sin(a)],1.23));
   const start=fork.time+.013*j;
   leaves.push({base:fork.p,dir,length:.265+.081*cos(a),width:.085,start,
    end:start+.173,flex:fork.flex,roll:.58*cos(a),seed:.54+.32*sin(a),light:.88});
  }
  for(let j=0;j<count;j++){
   const angle=j*2.39996+id*.93;
   const direction=unit([dx+.64*cos(angle),dy+r(-.41,.54),.79*sin(angle)+r(-.26,.26)]);
   const length=reach*(j===0?1:r(.41,1.02));
   let stem=fork;
   for(let k=0;k<4;k++){
    let run=direction.map(x=>x*length*.25);
    run[1]+=.069*cos(k+angle)+.014;
    run[2]+=.059*sin(angle+1.9*k);
    stem=grow(stem,run,.021,k===0?r(.003,.061):0,.030-.005*k);
    if(!k&&j%2===1)continue;
    const yaw=angle+k*2.39;
    const branch=unit([cos(yaw)+direction[0]*.42,r(-.36,.88),sin(yaw)]);
    let twig=stem;
    const size=r(.39,.93)*Math.min(1,reach*.81);
    for(let m=0;m<3;m++){
     twig=grow(twig,branch.map(x=>x*size/3),.015,.001,.012-.002*m);
     for(let pair=0;pair<2;pair++){
      const a=yaw+2.36*m+pair*3.04+r(-.45,.45);
      const dir=unit([cos(a)+.53*branch[0],r(-.52,.87)+.35*branch[1],sin(a)+.57*branch[2]]);
      const len=r(.245,.565)*(.93+.09*m)*Math.min(1,.64+reach*.22);
      const petiole=grow(twig,dir.map(x=>x*len*.33),.022,r(.008,.053),.008);
      const start=petiole.time+.002;
      leaves.push({base:petiole.p,dir,length:len,width:len*r(.21,.344),start,
       end:start+r(.136,.211),flex:petiole.flex,roll:r(-1.07,1.14),seed:random(),
       light:exposure*(.64+.31*k/3+.19*m/2)*r(.76,1.21)});
     }
    }
   }
  }
 }
 // Project mature neighbouring leaves along the incoming light. Dappled
 // self-shadow is baked once per instance. Keep the edges open to skylight.
 const rays=leaves.map(l=>{
  const [x,y,z]=add(l.base,l.dir,l.length*.55);
  return {l,u:x+.53*y,v:z+.69*y,h:y-.53*x-.69*z};
 }).sort((a,b)=>b.h-a.h);
 for(let i=0;i<rays.length;i++){
  const {l,u,v}=rays[i];
  let veil=0;
  for(let j=0;j<i;j++){
   const p=rays[j],d=(p.u-u)**2+(p.v-v)**2;
   if(d<.17)veil+=.32*(1-d/.17);
  }
  l.light=Math.min(1,l.light*(.38+.62*Math.exp(-veil*.86)));
 }
 // The static depth target is read-only. Order the leaves back to front.
 leaves.sort((a,b)=>(a.base[2]+a.dir[2]*a.length*.5)-(b.base[2]+b.dir[2]*b.length*.5));
 return {stems,leaves};
}
 // Smooth the visual response only. BankState still owns the breath ledger.
export function progress(previous,target,dt){
 if(dt<0||target<=.02)return 0;
 return previous+(target-previous)*(-Math.expm1(-dt/(target>previous?1.05:10)));
}
