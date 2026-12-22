// V014 camera coordinates + positive depth to the existing dry wood / soil.
// The mature layout uses the staggered shoots and sprays of V007, collection 13.
const anchor=([x,y,d])=>[(x-1472)*d/2011.73,1.07+(974.14-y)*d/2011.73,4.8-d];
const move=(p,v,k=1)=>p.map((x,i)=>x+k*v[i]);
export function grove(bank='left'){
 let state=bank==='right'?719:221;
 const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 const r=(a,b)=>a+(b-a)*rand();
 const wood=[],leaves=[];
 function stem(root,vector,radius,n,span,turn){
  const nodes=[root];
  for(let i=1;i<=n;i++){
   const u=i/n,a=nodes[i-1],p=move(root.p,vector,u);
   p[0]+=turn*Math.sin(5*u)*Math.sin(Math.PI*u);
   p[1]+=turn*.48*Math.sin(Math.PI*u*1.6);
   p[2]+=turn*.55*Math.sin(8*u);
   const t=root.t+span*u,flex=root.flex+Math.hypot(...vector)*.34*u;
   const w=k=>radius*(1-.82*k);
   wood.push([...a.p,...p,w((i-1)/n),w(u),a.t,t,a.flex,flex,rand()]);
   nodes.push({p,t,flex});
  }
  return nodes;
 }
 function fan(node,len,angle,count,red,light){
  const drift=r(-.5,.63);
  for(let j=0;j<count;j++){
   const theta=angle+2.38*j+r(-.36,.36);
   const l=len*r(.59,1.21);
   const lift=r(-.81,.81)+drift*.33;
   const v=[l*Math.cos(theta),l*lift,l*Math.sin(theta)];
   const t=node.t+r(.008,.056);
   leaves.push([...node.p,...v,l*r(.26,.48),t,t+r(.085,.17),node.flex,
    rand(),light*r(.65,1.2),r(-1.15,1.03),red]);
  }
 }
 function spray(node,angle,width,len,red,light){
  const step=[Math.cos(angle)*width,width*r(-.16,.62),Math.sin(angle)*width];
  const twig=stem(node,step,width*.021,3,.054,r(-.21,.21)*width);
  for(let i=1;i<=3;i++)fan(twig[i],len*(1.09-.084*i),angle,red?5:4,red,light);
 }
 // Preserve the single arch between the red tree and the deeper olive canopy.
 function crown(socket,dx,dy,spread,density,light,t,red=1){
  const d=socket[2],unit=d/2011.73;
  const base={p:anchor(socket),t,flex:0};
  const nodes=stem(base,[dx*unit,-dy*unit,r(-.29,.35)],unit*1.7,5,.087,unit*dy*.17);
  for(let i=0;i<density;i++){
   const angle=i*2.38+r(-.46,.46),k=1+i%5;
   spray(nodes[k],angle,unit*spread*r(.34,1.19)*(1.14-.07*k),
    unit*(red?16.8:14.2)*r(.8,1.16),red,light*(.68+.08*k));
  }
 }
 // Compound shrubs. Lower stems break the outline without filling the gaps.
 function shrub(site,h,count,lean,light,delay){
  const unit=site[2]/2011.73,H=h*unit;
  for(let j=0;j<count;j++){
   const theta=r(0,6.283),height=H*(j?r(.36,.93):1);
   const root={p:anchor(site),t:delay+r(0,.067),flex:0};
   const v=[height*(lean+Math.cos(theta)*r(.19,.73)),height,height*Math.sin(theta)*r(.1,.53)];
   const nodes=stem(root,v,.012*height,6,.192,height*r(-.134,.134));
   for(let i=2;i<=6;i++){
    if(i!==6&&rand()<.24)continue;
    const a=theta+i*2.38,w=height*r(.2,.45)*(1.43-.115*i);
    const twig=stem(nodes[i],[w*Math.cos(a),w*r(.2,.96),w*Math.sin(a)],height*.005,3,.062,w*.21);
    for(let k=1;k<=3;k++){
     const size=unit*r(11,21)*(.71+.29*height/H);
     const lit=light*(.58+.085*i)*r(.69,1.19);
     fan(twig[k],size,a,5,0,lit);
     if(k>1&&rand()<.66)spray(twig[k],a+k*2,w*.55,size*.86,0,lit);
    }
   }
  }
 }
 if(bank==='right'){
  // Lower, looser fans on the existing fork above the glowing sapling.
  // Leave clear air below the fork and the diagonal moss shelf exposed.
  crown([2190,695,24.6],-53,16,56,10,.86,.36);
  crown([2150,670,25.2],-32,12,47,8,.94,.39);
  crown([2105,735,24],-35,8,34,6,.72,.44);
  crown([2208,656,24.2],40,-5,42,7,.83,.38);
  crown([2202,776,24],62,31,53,8,.76,.36);
  crown([2289,779,24.6],17,-8,21,4,.58,.46);
  // Olive leaves on the high rear twigs. A gap between their silhouettes.
  crown([2409,614,32.1],-42,14,41,7,.85,.36,0);
  crown([2414,578,32.4],21,-12,37,6,.69,.39,0);
  crown([2527,629,30],-27,17,49,9,.83,.30,0);
  crown([2570,573,30.4],-35,27,44,7,.93,.37,0);
  crown([2650,552,33],36,27,61,9,.92,.40,0);
  crown([2609,592,33],28,-14,36,5,.73,.34,0);
  crown([2395,772,25],20,24,28,4,.91,.35,0);
  // Low group by the stone foot, then an opening, then the taller outer slope.
  shrub([2440,996,17.513],55,3,-.38,.89,.23);
  shrub([2490,1004,16.921],107,5,.03,.98,.19);
  shrub([2570,1008,16.382],53,2,.25,.79,.25);
  shrub([2730,992,15.332],91,3,-.35,.88,.22);
  shrub([2760,940,17.219],159,5,.21,.89,.20);
  shrub([2790,940,16.651],96,3,-.25,.94,.24);
  shrub([2890,964,13.422],122,4,.19,.86,.19);
 }else{
  // Forks on the V014 Gravel mesh. Irregular, laterally extended red fans.
  crown([206,606,17.8],-32,-21,54,10,.72,.35);
  crown([247,579,19.4],39,-27,39,7,.68,.42);
  crown([212,658,17.9],-64,13,54,11,.80,.31);
  crown([252,630,19.3],60,7,72,13,.94,.43);
  crown([282,664,19.3],38,-5,43,8,.85,.39);
  crown([203,696,18],-62,-14,57,10,.91,.35);
  crown([250,753,19.1],29,27,40,7,.68,.30);
  crown([357,697,19.1],18,-6,40,5,.76,.40);
  crown([130,699,17.86],-28,19,39,7,.67,.39);
  crown([529,634,31.1],32,23,47,10,.85,.34,0);
  crown([506,689,31.1],-25,18,43,7,.68,.37,0);
  crown([536,700,31.3],33,12,46,8,.76,.39,0);
  shrub([679,1014,20.46],151,7,-.17,1.01,.20);
  shrub([751,1012,22.79],82,4,.38,.86,.24);
  shrub([109,1062,12.89],116,5,.19,.89,.17);
  shrub([342,1064,12.26],62,3,.35,.94,.22);
  shrub([892,1024,16.02],47,3,-.16,.70,.27);
  shrub([646,1014,19.76],68,5,.65,.93,.25);
  // Fine new tips emerging above the lower leaf layer.
  shrub([714,1008,22.61],126,2,.28,.77,.29);
 }
 // No depth writes into the immutable terrain target. Draw far leaves first.
 leaves.sort((a,b)=>a[2]+.5*a[5]-b[2]-.5*b[5]);
 return {wood,leaves};
}
