// World-space tips exported by V014. Compose the crown around the two light wells.
// bud id, outward bias, rise, reach, lateral count, skylight
const fans=[
 // Left overhang: cool in shadow, a warm rim above the long horizontal limb.
 [248,-1,-.55,5.2,10,.59],[245,-1,-.4,6.7,10,.52],[243,.6,-1,4.3,7,.68],
 [203,-1,-.31,4.9,9,.69],[220,.5,-.9,3.6,7,.58],[193,.9,-.35,4,9,.79],
 [38,-1,.05,6.4,12,.62],[40,-1,-.51,4.7,9,.68],[39,.94,.48,3.58,7,.82],
 [43,-1,.61,4.4,9,.63],[41,-1,.3,7.85,11,.58],[37,.89,.58,3.6,6,.92],
 [42,1,.8,1.7,3,.86],[44,-1,.52,2.7,6,.73],
 [212,-1,.2,3.8,8,.8],[211,1,.85,3.8,9,.85],[190,.77,-.26,4.3,6,.61],
 // Small upper islands, leaving the main spiral and inner elbow visible.
 [179,-.28,1,2.7,5,.74],[175,.95,.34,3.9,8,.78],[176,-1,.15,3.4,6,.75],
 [520,-1,.76,2.96,7,.91],[112,-1,.53,1.67,4,.79],[136,-.57,.93,1.1,3,.94],
 [509,1,.52,4.3,9,.8],[508,.33,.96,2.5,6,.89],[510,-.27,-1,1.7,3,.88],
 [516,-1,-.29,4.3,8,.64],[515,.96,-.2,3.8,10,.65],[125,.91,.2,3.1,9,.84],
 [104,-.85,.17,2.2,5,.73],[131,1,.54,2.6,6,.86],[109,-.8,.02,1.6,4,.83],
 [620,.8,.2,3.8,8,.59],[532,.85,.65,4.9,11,.7],[568,1,.25,4.2,8,.59],
 [624,-.8,.42,2.8,4,.67],[552,.95,.5,2.8,6,.78],
 // Upper crown and sparse pendant shoots beside the right skylight.
 [458,-1,.2,3.8,8,.69],[459,-.7,.96,4.3,9,.74],[464,.64,.44,2,4,.85],
 [404,-1,-.4,3.2,8,.85],[411,-.86,.22,4.8,9,.68],[405,.84,-.35,4,9,.78],
 [409,1,-.43,3.1,6,.89],[400,.97,.45,2.4,5,.95],[402,-.6,.72,1.8,4,.73],
 [392,.76,.66,1.4,3,.88],[442,.98,-.4,3.5,8,.83],[446,.61,.7,2.4,5,.85],
 [448,.69,-.43,1.86,4,.82],[496,.54,.36,1.74,3,.9],[441,.9,-.36,3.7,7,.94],[490,-.8,.6,2.5,4,1],
 // Original study fork. Low shoots break up the long bare diagonal.
 [291,-1.18,-.14,2.9,8,.94],[296,-.94,.27,2.6,6,.98],[295,-.83,-.28,2,5,.76],
 [292,-1,.02,1.66,4,.87],[297,.87,.65,3.1,6,.96],[294,.89,.59,2.33,6,.94],
 [280,.97,.21,4.65,12,.86],[279,1,.12,3.48,6,.69],[293,-.95,.34,2,4,.86],
 [300,-1,.13,1.96,4,.94],[301,-.98,.25,1.05,2,.62],[299,.85,.3,1.12,2,.74],
 [281,.34,.94,.93,2,.68],[275,1,.17,2.56,5,.9],
 // Right cap, darker as it recedes beyond the frame.
 [316,-1,.76,5.6,12,.71],[317,-.5,.95,5.5,11,.69],[320,1,.61,6,12,.61],
 [325,-1,-.12,5.1,10,.78],[319,-1,.35,4.8,8,.62],[303,-1,.46,5.7,10,.6],
 [304,-.93,-.27,3.9,9,.83],[308,.81,.13,3.6,7,.65],[307,1,.46,5.4,9,.51],
 [333,1,.1,4.7,9,.51],[332,-1,.3,3.4,7,.59],[330,-.96,.72,2.5,5,.81]
];

// Extra low fans at the two ends, a short cascade above the left elbow,
// and backlit crowns behind the arch. Keep the central spiral exposed.
const fringe=[
 [84,1,.42,6.7,10,.53],[87,1,-.17,7.1,10,.6],[95,1,.61,5.7,9,.61],
 [61,-1,.31,4.45,9,.69],[65,-1,.77,5.1,11,.61],[66,-1,.03,6.3,9,.68],
 [67,1,.81,3.8,9,.73],[62,1,.58,3.2,6,.82],[58,1,.85,2.79,7,.85],
 [47,-1,.46,3.6,9,.89],[45,.81,.83,2.62,7,.98],
 [24,-.7,.64,3.75,9,.84],[26,-.91,.65,2.51,6,.95],[27,.82,.29,1.6,4,.93],
 [4,.79,.71,2.3,6,.72],[173,-1,-.67,4.2,9,.76],[181,-1,.34,3.9,8,.71],
 [250,-.96,-1,6.9,10,.54],[201,.71,-1,4.6,11,.63],
 [127,.92,-1,4.1,9,.58],[540,.81,.64,3.67,7,.74],[465,.74,.9,4.5,9,.69],
 [408,.94,.24,4.45,9,.68],[447,.8,.5,4.1,8,.81],[497,-.33,.9,3.5,6,.9],
 [298,.9,.65,3.54,8,.8],[284,1,.29,3.6,10,.94],[287,1,.68,4.71,10,.78],
 [283,.7,-.52,2.35,5,.88],[289,-.78,.73,1.42,4,1],
 [285,1,-.52,5.4,10,.88],[286,1,-.32,4.9,9,.77],[290,.89,-.64,2.85,5,.82],
 [352,.89,.55,6.4,10,.77],[357,1,.54,6.25,9,.72],[351,-.49,.95,4.37,9,.69],
 [349,.93,.28,3.5,5,.6],[335,-.58,-1,7.7,12,.57],[334,-.25,-1,6.2,11,.49],
 [329,.73,-1,6.8,10,.61],[310,-1,-.63,4.6,8,.79],[311,.29,-1,4.7,9,.62],
 [321,-1,.48,5.5,10,.63],[327,-1,.5,5.3,10,.77],[305,.8,.56,6.4,10,.57],
 [318,-1,.67,6.9,11,.76],[306,-.69,.96,5.6,10,.59]
];
const plus=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]);
const unit=a=>a.map(v=>v/Math.hypot(...a));
const {sin,cos}=Math;
const row=p=>974.14+(1.07-p[1])*2011.73/(4.8-p[2]);

export function crown10(anchors,version=10){
 const full=version===11;
 const stems=[],leaves=[];
 for(const [id,dx,dy,reach,count,light] of (full?fans.concat(fringe):fans)){
  const m=anchors['ANC_02_Bud.'+String(id).padStart(3,'0')];
  if(!m)throw Error('缺少芽点 '+id);
  let seed=id*90113;
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const r=(a,b)=>a+(b-a)*random();
  const axis=unit(m.slice(0,3).map(a=>a[2]));
  const origin=m.slice(0,3).map(a=>a[3]);
  const root={p:origin,flex:0,time:r(.132,.33)+.016*reach};
  function grow(parent,dir,length,width,dt,wait=0){
   const a=parent.p,b=plus(a,dir,length);
   if(row(b)>(full?594:348))return null;
   const wa=parent.flex,wb=wa+.31*length,start=parent.time+wait,end=start+dt;
   stems.push({a,b,wa,wb,width,start,end});
   return {p:b,flex:wb,time:end};
  }
  function blade(tip,dir,length,exposure,lag){
   if(row(tip.p)+2012*length*1.6/(4.8-tip.p[2])>=(full?640:391))return;
   const start=tip.time+lag;
   leaves.push({base:tip.p,dir:unit(dir),length,width:length*r(.224,.343),start,
    end:start+r(.121,.203),flex:tip.flex,roll:r(-1.21,1.08),seed:random(),light:exposure*r(.76,1.21)});
  }
  // A single twisting leader grows along the old tangent before dividing.
  const spine=[root],phase=id*.733;
  let heading=axis;
  for(let k=0;k<7;k++){
   const a=phase+k*1.17;
   const target=unit([dx+.43*cos(a),dy+.48*sin(a),.59*cos(a+.51)]);
   heading=unit(plus(heading,target,k===0?0:k===1?.73:1.92));
   const tip=grow(spine[k],heading,reach*(k===0?.046:r(.11,.164)),(.042+.009*reach)*(1-.106*k),.017);
   if(!tip)break;
   spine.push(tip);
   if(k===0||k===6)for(let j=0;j<4;j++){
    const w=phase+j*2.4;
    blade(tip,plus(heading,[cos(w),.52*sin(2*w),sin(w)],1.2),r(.26,.45),light,.009*j);
   }
  }
  if(spine.length<2)continue;
  for(let j=0;j<count;j++){
   const index=1+(j*3+j%2)%Math.min(5,spine.length-1);
   let shoot=spine[index];
   const theta=j*2.39996+phase;
   const length=reach*r(.42,.95)*(1-.066*index);
   const aim=unit([dx*.83+cos(theta),dy*.79+r(-.66,.81),.92*sin(theta)]);
   let d=unit(plus(aim,unit(plus(shoot.p,spine[index-1].p,-1)),.72));
   for(let k=0;k<5;k++){
    const a=theta+k*1.46;
    d=unit(plus(plus(d,aim,.64),[.58*cos(a),.56*sin(a)+.088,.53*sin(a+.69)]));
    shoot=grow(shoot,d,length*r(.15,.25),.037-.0056*k,.017,k?0:r(.008,.062));
    if(!shoot)break;
    const yaw=theta+2.4*k;
    let twig=shoot;
    const side=unit(plus([cos(yaw),r(-.41,.85),sin(yaw)],d,.71));
    const span=r(.38,.93)*Math.min(1,reach*.74);
    for(let h=0;h<2;h++){
     const dir=unit(plus(side,[.24*cos(a),.3,.27*sin(a)],h));
     twig=grow(twig,dir,span*.5,.016-.005*h,.019);
     if(!twig)break;
     for(let pair=0;pair<2+h;pair++){
      const w=yaw+2.23*h+pair*2.63+r(-.4,.4);
      const size=(full?r(.359,.808):r(.345,.748))*(.91+.052*k)*Math.min(1,.58+reach*.23);
      blade(twig,plus([cos(w),r(-.64,.81),sin(w)],dir,.63),size,
       light*(.61+.08*k+.14*h),r(.006,.054));
     }
    }
   }
  }
 }
 shade(leaves);
 leaves.sort((a,b)=>(a.base[2]+a.dir[2]*a.length*.5)-(b.base[2]+b.dir[2]*b.length*.5));
 return {stems,leaves};
}

// Light-space grid, one pass at load. Only preceding neighbours cast shade.
function shade(leaves){
 const rays=leaves.map(l=>{
  const [x,y,z]=plus(l.base,l.dir,l.length*.55);
  return {l,u:x+.53*y,v:z+.69*y,h:y-.53*x-.69*z};
 }).sort((a,b)=>b.h-a.h);
 const cells=new Map();
 for(const ray of rays){
  const {l,u,v}=ray;
  const key=Math.floor(u*2)*1024+Math.floor(v*2);
  let veil=0;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const cell=cells.get(key+i*1024+j);
   if(cell)for(const p of cell){
    const d=(u-p.u)**2+(v-p.v)**2;
    if(d<.213)veil+=.27*(1-d/.213);
   }
  }
  if(!cells.has(key))cells.set(key,[]);
  cells.get(key).push(ray);
  l.light=Math.min(1,l.light*(.37+.66*Math.exp(-veil*.68)));
 }
}
// V014 exports each connected twig in base-to-tip vertex order. Retain the
// last rings of that mesh so a subpixel tip cannot leave a sprout floating.
export function supports(pos,indices,stems){
 const parent=Int32Array.from({length:pos.length/3},(_,i)=>i);
 function find(i){
  while(i!==parent[i]){parent[i]=parent[parent[i]];i=parent[i]}
  return i;
 }
 for(let i=0;i<indices.length;i+=3){
  const root=find(indices[i]);
  parent[find(indices[i+1])]=root;parent[find(indices[i+2])]=root;
 }
 const parts=new Map();
 for(let i=0;i<parent.length;i++){
  const k=find(i);
  if(!parts.has(k))parts.set(k,[]);
  parts.get(k).push(3*i);
 }
 const ties=[];
 for(const {a:tip,wa} of stems){
  if(wa!==0)continue;
  let nearest=.03**2,ring;
  for(const ids of parts.values())for(let j=ids.length-3;j<ids.length;j++){
   const p=ids[j],d=(pos[p]-tip[0])**2+(pos[p+1]-tip[1])**2+(pos[p+2]-tip[2])**2;
   if(d<nearest){ring=ids;nearest=d}
  }
  if(!ring)throw Error('V014 末枝与芽点不匹配');
  const stride=ring.length>50?8:5;
  let a;
  for(let j=4;j>=0;j--){
   const b=j===0?tip:[0,0,0];
   if(j)for(let k=0;k<stride;k++){
    const p=ring[ring.length-3-stride*j+k];
    for(let c=0;c<3;c++)b[c]+=pos[p+c]/stride;
   }
   if(a)ties.push({a,b,width:.029+.005*j,wa:0,wb:0,start:.097,end:.12});
   a=b;
  }
 }
 return ties;
}
