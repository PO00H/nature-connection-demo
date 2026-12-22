// Fixed V014 lens. Points below are in Three.js metres, +Y up, near bank toward +Z.
// Each batch is indexed once. Branches extend ring by ring, leaf bases pivot at
// established nodes. Position, pivot, surface normal, UV, timing and light/wind.
export const stride=18;
export const kind={wood:0,leaf:1,pinna:2,rush:3,pad:4,petal:5,pollen:6,bud:7,stalk:8,shield:9,trailing:10};
const {sin,cos,PI,abs,sqrt,pow}=Math,TAU=2*PI,up=[0,1,0];
const add=(p,v,a=1)=>[p[0]+v[0]*a,p[1]+v[1]*a,p[2]+v[2]*a];
const mul=(v,a)=>[v[0]*a,v[1]*a,v[2]*a];
const sub=(v,p)=>add(v,p,-1);
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const norm=v=>mul(v,1/(Math.hypot(...v)||1));
const rad=a=>[cos(a),0,sin(a)];
const eye=(u,t,d)=>[(u-.5)*d/.683333,1.07+(.591107-t)*d/1.220712,4.8-d];
const water=(u,t)=>eye(u,t,1.42*1.220712/(t-.591107));
function random(seed){
 return (a=0,b=1)=>a+(b-a)*((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function batch(){
 let v=new Float32Array(8192*stride),i=new Uint32Array(49152),n=0,k=0;
 return {
  point(p,o,N,u,t,life,params){
   if(n===v.length){const q=new Float32Array(n*2);q.set(v);v=q}
   const id=n/stride;
   v.set(p,n);v.set(o,n+3);v.set(N,n+6);v[n+9]=u;v[n+10]=t;v[n+11]=life;
   v.set(params,n+12);n+=stride;
   return id;
  },
  join(a,b,c,d){
   if(k+6>i.length){const q=new Uint32Array(k*2);q.set(i);i=q}
   i[k++]=a;i[k++]=b;i[k++]=c;i[k++]=c;i[k++]=b;i[k++]=d;
  },
  finish(){return {vertices:v.slice(0,n),indices:n/stride>65535?i.slice(0,k):new Uint16Array(i.subarray(0,k))}}
 };
}
// Tapered woody shoots, green petioles and the central rachis of a frond.
function axis(b,path,radius,at,duration,params,sides=5){
 const last=path.length-1;
 let across=norm(cross(sub(path[1],path[0]),[.78,.04,.46]));
 for(let j=0;j<=last;j++){
  const p=path[j],t=j/last;
  const dir=norm(sub(path[Math.min(j+1,last)],path[Math.max(j-1,0)]));
  const side=norm(cross(dir,across));across=norm(cross(side,dir));
  const r=radius*(params[1]===kind.bud?(.71+.29*sin(t*PI)):(1.-.84*t));
  for(let k=0;k<sides;k++){
   const a=TAU*k/sides,N=add(mul(across,cos(a)),side,sin(a));
   const n=b.point(add(p,N,r),p,N,k/sides,t,at+duration*t,params);
   if(j){
    const m=k===0?n+sides-1:n-1;
    b.join(m-sides,n-sides,m,n);
   }
  }
 }
}
// A curved blade, curled around its midrib. Each pair of pinnae can have a different pitch.
function blade(b,p,v,w,arc,roll,at,params,segments=5){
 const D=norm(v),A=norm(cross(D,up)),B=norm(cross(A,D));
 const side=add(mul(A,cos(roll)),B,sin(roll)),N=norm(cross(side,D));
 const narrow=params[1]===kind.pinna,flower=params[1]===kind.petal;
 const across=flower?1.05:narrow?.66:.82;
 for(let j=0;j<=segments;j++){
  const t=j/segments,bell=sin(t*PI);
  const half=w*pow(Math.max(0,bell),across)*(flower?.66+t*.77:1.23-.53*t);
  const spine=add(add(p,v,t),N,arc*bell);
  for(let s=-1;s<=1;s++){
   const edge=add(add(spine,side,half*s),N,half*(flower?.53:.26)*abs(s));
   const normal=norm(add(add(N,side,-s*.32),D,-arc*PI*cos(PI*t)/Math.max(.001,Math.hypot(...v))));
   const n=b.point(edge,p,normal,s,t,at,params);
   if(j&&s>-1)b.join(n-4,n-3,n-1,n);
  }
 }
}
function ponds(){
 const b=batch(),rnd=random(90761);
 // Sparse rafts in clear water. Leave the seated figure, its hand trails and
 // the little tree's reflected glow open. Small satellites bridge the gaps.
 const groups=[
  [.15,.778,.179,6,1],[.231,.76,.167,5,1],[.303,.807,.224,7,1],
  [.351,.766,.184,5,0],[.382,.738,.161,4,1],
  [.637,.785,.201,6,1],[.678,.754,.165,4,1],
  [.77,.784,.207,6,1],[.827,.807,.178,4,0],[.625,.724,.117,4,0],
  [.367,.816,.137,4,0],[.263,.785,.122,5,0],[.685,.804,.15,3,0]
 ];
 const planted=[];
 for(const [u,t,R,count,flower] of groups){
  const center=water(u,t),start=rnd(.085,.301),phase=rnd(0,TAU);
  for(let j=0;j<count;j++){
   const radius=R*(j===0?1:rnd(.36,.88));
   let p=center;
   for(let k=0;k<18;k++){
    if(j!==0)p=add(center,rad(phase+2.4*j+rnd(-.58,.58)),R*rnd(1.16,2.6));
    const x=.5+.683333*p[0]/(4.8-p[2]);
    if(abs(x-.5)<.102+radius*.683333/(4.8-p[2])||planted.some(([q,r])=>Math.hypot(q[0]-p[0],q[2]-p[2])<(radius+r)*.87))p=null;
    if(p||j===0)break;
   }
   if(!p)continue;
   planted.push([p,radius]);
   const tilt=rnd(.122,.34)+(j===0&&count>=5?.21:0),a=rnd(0,TAU),seed=rnd();
   const raised=j===0&&count>4?.076:0;
   const root=add(p,up,.004),o=add(root,up,radius*tilt*.37+raised);
   const at=start+(j===0?0:rnd(.035,.21));
   const params=[.17,kind.pad,seed,rnd(.73,1.1),rnd(.64,1),phase];
   axis(b,[p,o],.0035,at-.045,.038,[.05,kind.stalk,.4,.6,.62,phase],4);
   const steps=32;
   for(let k=0;k<=steps;k++){
    const ang=TAU*k/steps,theta=ang*(.973+seed*.026)+.079+a;
    const v=rad(theta);
    const lip=1.+.06*sin(ang*4+phase)+.027*sin(ang*9)+.018*cos(ang*13);
    for(let m=0;m<=4;m++){
     const f=m/4,r=radius*lip*f;
     const y=r*(.13+.071*sin(ang*5+phase)*f+.039*sin(ang*10+seed)+tilt*cos(ang)+.08*f*f);
     const point=add(add(o,v,r),up,y);
     point[1]=Math.max(-.347,point[1]);
     const N=norm(add(add(up,rad(a),-tilt),v,-.31*f-.09*sin(6*ang)));
     const n=b.point(point,o,N,ang,f,at,params);
     if(k&&m)b.join(n-6,n-5,n-1,n);
    }
   }
  }
  if(!flower)continue;
  const nFlowers=count>=6?2:1;
  for(let n=0;n<nFlowers;n++){
   const p=add(center,rad((u<.5?-1:1)*(.43+u*6.4)+n*3.6),R*(1.14+n*.31));
   const height=rnd(.17,.293)*(n?.69:1),R0=rnd(.072,.095)*(n?.65:1),at=start+.19+.05*n;
   const tip=add(add(p,up,height),rad(phase),.025);
   const light=rnd(.77,1);
   axis(b,[p,add(p,up,height*.65),tip],.004,at,.08,[.05,kind.stalk,.31,.82,.78,phase],5);
   for(let ring=0;ring<2;ring++){
    const total=ring?6:8;
    for(let j=0;j<total;j++){
     const a=TAU*(j+.45*ring)/total+rnd(-.18,.18),L=R0*rnd(.85,1.14);
     const v=add(mul(rad(a),L*(ring?.56:1)),up,L*(ring?.817:.36)*rnd(.71,1.23)-sin(a)*L*.25);
     blade(b,tip,v,L*.291,-L*.113,rnd(-.36,.36),at+.073+ring*.038,[.163,kind.petal,rnd(),.82,light,phase],5);
    }
   }
   for(let j=0;j<8;j++)blade(b,tip,add(mul(rad(.81*j),R0*.21),up,R0*.38),.009,.001,0,at+.112,[.11,kind.pollen,.56,.82,.9,phase],3);
  }
 }
 return b.finish();
}
// V007 group 23, with the near-earth rosettes moved to the actual V014 shelf.
// Origin heights in metres measured on V014 Ground. Keep the left overlap
// broader, the right crown shorter and the outermost sprays close to camera.
const fernBeds=[
 [-2.74,.006,.44,.69,11],[-2.22,-.025,.62,.42,8],[-1.86,-.021,.40,.31,6],
 [-2.06,-.018,1.03,.46,8],[-1.54,-.012,.90,.21,5],
 [2.71,.014,.27,.51,11],[2.26,-.006,.36,.51,8],[1.62,.017,.59,.265,6],
 [2.37,.005,1.02,.37,6],[3.34,-.052,-.36,.78,8]
];
function ferns(){
 const b=batch(),rnd=random(418117);
 for(const [x,y,z,H,count] of fernBeds){
  const at=rnd(.042,.235),phase=rnd(0,TAU);
  for(let j=0;j<count;j++){
   const angle=phase+j*2.399+rnd(-.28,.28);
   const V=rad(angle),A=rad(angle+PI*.5),L=H*rnd(.59,1.23),lift=rnd(.035,.78);
   const o=[x+rnd(-.028,.028),y-.023,z+rnd(-.035,.035)];
   const curve=rnd(-.1,.15),tint=rnd(),birth=at+rnd(0,.21);
   const steps=15,shade=rnd(.55,1.06);
   function rachis(t){
    const p=add(add(o,V,L*t*(.71+.34*t)),A,L*curve*sin(PI*t));
    return add(p,up,L*(lift*t+.38*sin(PI*.946*t)));
   }
   const path=Array.from({length:steps+1},(_,k)=>rachis(k/steps));
   axis(b,path,L*.0068,birth,.248,[.067,kind.stalk,tint,.63,shade,phase],4);
   for(let i=2;i<=steps;i++){
    for(const sign of [-1,1]){
     const t=(i+sign*.16)/(steps+.47),p=rachis(t),spread=pow(sin(PI*t),.73);
     const w=L*(.211*spread+.013)*rnd(.81,1.14);
     const v=add(add(mul(A,w*sign),V,w*(.3+.62*t)),up,w*(lift*.51+.235*cos(PI*t)+rnd(-.18,.09)));
     blade(b,p,v,w*.196,w*.176,sign*rnd(-.12,.54),birth+t*.25+.026,
      [.109,kind.pinna,tint,.63,shade*(.63+.42*t),phase],3);
    }
   }
  }
 }
 // Shield-shaped leaves in two shallow fans at the lower corners. The
 // broad blades break up the row of pinnae without filling both corners.
 for(const [x,z,height,radius,pitch,angle] of [
  [-2.16,1.61,.235,.284,.61,.9],[-2.26,1.26,.33,.203,.39,1.6],
  [-1.91,1.62,.136,.193,.32,2.04],[-2.54,1.48,.257,.194,.49,.2],
  [2.28,1.28,.195,.166,.58,1.05],[2.09,1.45,.131,.146,.45,.63]
 ]){
  const o=[x,height,z],base=[x+.079,-.02,z+.047],birth=rnd(.236,.48),tone=rnd(.12,.91);
  axis(b,[base,add(base,up,height*.72),o],.008,birth,.09,[.082,kind.stalk,tone,.37,.89,angle],6);
  const params=[.14,kind.shield,tone,.37,.9,angle];
  for(let k=0;k<=32;k++){
   const a=k*TAU/32,v=rad(a*.958+angle),lip=1.-.30*Math.pow(Math.max(0,cos(a)),8);
   for(let j=0;j<=5;j++){
    const f=j/5,r=radius*f*lip*(.944+.052*sin(a*4)+.022*sin(a*9));
    const p=add(add(o,v,r),up,r*(.39-.34*f-pitch*v[2]+.09*sin(a*6+angle)));
    const N=norm(add([0,1,pitch],v,.55*f-.32));
    const n=b.point(p,o,N,a,f,birth+.085,params);
    if(j&&k)b.join(n-7,n-6,n-1,n);
   }
  }
 }
 return b.finish();
}
// Camera-relative starting positions use the V014 ground heights. Endpoints
// are staggered to leave the low red trees on both slopes readable.
const shrubs=[
 [.001,4.73,.008,.177,.181, .024,1],
 [.003,5.26,-.01,.071,.425, .014,1],
 [.139,5.53,-.218,.222,.466, .014,1],
 [.063,4.89,-.024,.152,.64, .013,2],
 [.988,4.91,.01,.944,.313, .021,2],
 [.995,5.37,-.025,.863,.553, .012,2],
 [.914,5.21,-.012,.827,.593, .012,1],
 [.945,4.64,.004,.872,.704, .013,2]
];
function brush(twigs){
 const b=batch(),rnd=random(1268);
 for(const [u,d,y,U,T,r,group] of shrubs){
  const o=eye(u,0,d);o[1]=y-.035;
  const head=eye(U,T,d+rnd(-.38,.6)),L=Math.hypot(...sub(head,o));
  const hand=u<.5?1:-1,seed=rnd(),phase=rnd(0,TAU),at=rnd(.08,.172);
  const path=[],steps=14;
  for(let i=0;i<=steps;i++){
   const t=i/steps,p=add(o,sub(head,o),t);
   p[0]+=L*(.025*sin(7*t+phase)+.03*t*sin(14*t+seed)-.044*hand*sin(PI*t))*sqrt(t);
   p[2]+=L*(.042*sin(6*t)+.025*sin(11*t+phase))*t;
   path.push(p);
  }
  axis(b,path,r,at,.347,[.066,kind.wood,seed,1.,.85,phase],7);
  function spray(path,t0,grow,length,tone){
   const start=rnd()>.28?1:2;
   for(let k=start;k<path.length;k++){
    const t=k/(path.length-1),leafTime=t0+grow*t+.02;
    const p=path[k],a=phase+2.397*k+rnd(-.41,.41),w=length*rnd(.63,1.24);
    const lit=rnd(.64,1.15)*(.78+.22*t);
    const v=add(mul(rad(a),w),up,w*rnd(-.70,.68));
    blade(b,p,v,w*rnd(.22,.36),w*rnd(.065,.30),rnd(-1.,.85),leafTime,
     [.116,kind.leaf,tone+rnd(-.053,.053),1.,lit,phase],6);
    if(k===path.length-1&&rnd()<.29){
     for(let h=0;h<4;h++){
      const v=add(mul(rad(a+h*1.57),.014),up,.031);
      blade(b,p,v,.009,.006,.4,leafTime+.021,[.125,kind.bud,rnd(),1.,lit,phase],3);
     }
    }
   }
  }
  for(let k=3;k<=steps;k++){
   if(k<6&&L>1.3||rnd()<.2&&k<steps-1)continue;
   const t=k/steps,n=k===steps?3:k>=10?2:1;
   for(let j=0;j<n;j++){
    const root=path[k],a=phase+k*2.38+j*2.69,radius=Math.min(L*.31,.46)*rnd(.29,.93);
    const limb=[root],at1=at+.347*t+.036;
    for(let m=1;m<=6;m++){
     const f=m/6;
     const point=add(root,rad(a+.26*sin(f*5)),radius*f);
     point[1]+=radius*(f*(.26+.52*t)+.13*sin(f*6))+rnd(-.01,.01);
     limb.push(point);
    }
    const tone=rnd()<(group===1?.26:.066)?rnd(.85,.97):rnd(.07,.74);
    axis(b,limb,r*.36,at1,.091,[.043,kind.wood,seed,1.,.87,phase],4);
    const size=rnd(.071,.184)*Math.min(1.05,L*.35+.52);
    spray(limb,at1,.091,size,tone);
    if(rnd()>.44){
     const side=[limb[3]];
     for(let m=1;m<=4;m++)side.push(add(add(limb[3],rad(a+1.56),radius*.13*m),up,.024*m));
     axis(b,side,r*.23,at1+.056,.056,[.04,kind.wood,seed,1.,.75,phase],4);
     spray(side,at1+.056,.056,size*.76,rnd(.03,.73));
    }
   }
  }
 }
 // Low folded leaves and a few upright seed heads soften the gap between
 // the woody stems and the low, blade-like lawn.
 for(const [u,d,y,H,n,heads] of [[.052,4.97,-.019,.61,31,1],[.178,5.47,-.18,.56,17,1],
  [.222,5.1,.002,.34,14,0],[.851,5.24,-.014,.54,21,1],[.994,4.42,-.011,.64,26,0],[.762,5.12,-.036,.27,10,0]]){
  const O=eye(u,0,d);O[1]=y-.03;
  for(let k=0;k<n;k++){
   const a=2.4*k+u*14,L=H*rnd(.51,1.26),at=rnd(.071,.36);
   const p=add(O,rad(a),rnd(.001,.16)),side=rad(a+.19);
   const v=add(mul(side,L*rnd(.48,.94)),up,L*rnd(.07,.80));
   const upright=heads&&k%3===0;
   blade(b,p,v,L*(upright?.019:.076),L*.264,rnd(-.58,.65),at,
    [.228,kind.rush,rnd(),.73,rnd(.6,.97),u*TAU],6);
   if(upright&&k%2===0){
    const tip=add(add(p,side,L*.14),up,L*1.54);
    axis(b,[p,add(add(p,side,L*.045),up,L*.82),tip],.007,at,.19,[.07,kind.wood,.5,.73,.9,u*TAU],5);
    axis(b,[tip,add(tip,up,.028),add(add(tip,side,.022),up,.128)],.021,at+.203,.06,[.08,kind.bud,.61,.73,.82,u*TAU],6);
   }
  }
 }
 // Last six groups in V014 Twigs, five hanging shoots per group. Skip
 // the layer after a topology change rather than attaching leaves in air.
 if(twigs?.length===37620*3){
  const sprout=random(77103);
  for(const [index,length,fill] of [[0,.346,.78],[1,.18,.49],[2,.274,.5],[4,.32,.82],
   [5,.193,.54],[7,.165,.4],[10,.234,.5],[12,.26,.81],[13,.172,.5],[14,.291,.59],
   [15,.27,.76],[16,.41,.84],[19,.335,.58],[20,.229,.58],[23,.24,.65],[26,.18,.44]]){
   const seed=sprout(),at=sprout(.364,.485);
   for(let j=5;j<=36;j+=2){
    if(sprout()>fill)continue;
    const i=(36510+index*37+j)*3,o=twigs.subarray(i,i+3);
    const start=at+.17*j/36;
    for(let k=0;k<(j<24?3:2);k++){
     const a=sprout(-.4,.4)+k*2.4+j*1.13,w=length*sprout(.68,1.36)*(1.16-.43*j/36);
     const v=add(mul(rad(a),w*.91),up,w*sprout(-1.13,.25));
     blade(b,o,v,w*.41,w*.21,sprout(-1.1,1.1),start+sprout(.0,.036),
      [.105,kind.trailing,sprout(),0.,sprout(.57,1.13),seed],3);
    }
   }
  }
 }
 return b.finish();
}
export function garden(twigs){
 return {lake:ponds(),bush:brush(twigs),fern:ferns()};
}
