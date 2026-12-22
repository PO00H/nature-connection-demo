import * as T from 'three';
const W=2944,H=1648,PI=Math.PI;
const unit=x=>Math.min(1,Math.max(0,x));
const smooth=t=>{t=unit(t);return t*t*(3-2*t)};
const bell=x=>Math.exp(-x*x);
function random(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
function sprite(rgb){
 const c=document.createElement('canvas');c.width=c.height=96;
 const g=c.getContext('2d'),falloff=g.createRadialGradient(48,48,0,48,48,48);
 for(const [r,a] of [[0,1],[.12,.82],[.36,.36],[.67,.08],[1,0]])falloff.addColorStop(r,'rgba('+rgb+','+a+')');
 g.fillStyle=falloff;g.fillRect(0,0,96,96);return c;
}
const gold=sprite('255,188,99'),ice=sprite('107,232,219'),lime=sprite('170,229,112'),white=sprite('255,247,198');
export function visibilityAt(point,other){
 // Screen-space soft capsules with interpolated camera depth.
 if(!other||!point)return 1;
 const [x,y,z]=point;
 let visibility=1;
 for(const [i,j,r] of [[0,3,17],[3,1,15],[1,2,17]]){
  const a=other[i],b=other[j];
  if(!a||!b)continue;
  const dx=b[0]-a[0],dy=b[1]-a[1];
  const u=unit(((x-a[0])*dx+(y-a[1])*dy)/Math.max(1,dx*dx+dy*dy));
  const distance=Math.hypot(x-a[0]-u*dx,y-a[1]-u*dy);
  const behind=smooth((a[2]+(b[2]-a[2])*u-z-.006)/.042);
  visibility=Math.min(visibility,1-.86*behind*(1-smooth((distance-r*.55)/r)));
 }
 return visibility;
}
export function spirit(scene,camera,layer=null){
 // Fixed-camera projection at V014 resolution. Resolve the actual right-bank surface before static mesh release.
 const ray=new T.Raycaster(),rock=scene.getObjectByName('Rocks');
 scene.updateMatrixWorld(true);
 function hit(x,y){
  ray.setFromCamera(new T.Vector2(x*2/W-1,1-y*2/H),camera);
  return ray.intersectObject(rock,false)[0]?.point;
 }
 const anchor=hit(2065,1097);
 if(!anchor)throw Error('右岸石锚点缺失');
 const canvas=document.getElementById('spirit'),ctx=canvas.getContext('2d');
 const origin=layer?384:1120;
 canvas.width=layer?2176:1152;canvas.height=632;
 canvas.dataset.anchor=anchor.toArray().map(v=>v.toFixed(3)).join(',');
 const rnd=random(1501),moss=[];
 // Cluster from the centre of the ledge. Spread along the irregular seam with stable seeded instances.
 for(let i=0;i<46;i++){
  const u=[-.78,-.49,-.08,.04,.12,.48,.75,.2][i%8]+.17*(rnd()-.5);
  const x=2065+105*u,y=1098-23*u+11*Math.sin(8*u)+13*(rnd()-.5)+(i%8===7?26:0);
  const pt=hit(x,y);
  if(!pt||pt.distanceTo(anchor)>1.2)continue;
  const v=pt.clone().project(camera);
  for(let j=0;j<30;j++){
   const a=rnd()*PI*2,s=17*Math.sqrt(rnd());
   moss.push([(v.x+1)*W/2+s*Math.cos(a),(1-v.y)*H/2+s*.56*Math.sin(a),
    1+3.2*rnd(),.59*Math.abs(u)+.38*rnd(),rnd()]);
  }
 }
 const arms=document.getElementById('arms'),fg=arms.getContext('2d');
 arms.width=1152;arms.height=canvas.height;
 const chest=[1454,1215],palms=[[1281,1288],[1663,1288]];
 const origins=new WeakMap();
 let joints,pulse=0,swayX=0,swayY=0;
 window.addEventListener('lakepose',e=>{[swayX,swayY]=e.detail.offset;joints=e.detail.arms;palms[0]=joints[0][0];palms[1]=joints[1][0]});
 window.addEventListener('lakeheart',e=>{pulse=e.detail});
 function glow(tex,x,y,r,a,h=r,g=ctx){
  if(a<.003||r<=0)return;
  g.globalAlpha=unit(a);g.drawImage(tex,x-r,y-h,r*2,h*2);
 }
 function blades(ctx,growth){
  for(const [a,b,size,threshold,tint] of moss){
   const f=smooth((growth-threshold)*6);
   if(f<.01)continue;
   ctx.globalAlpha=f*.82;
   ctx.fillStyle=tint<.42?'#284437':tint<.8?'#61773b':'#b7bc67';
   ctx.beginPath();ctx.moveTo(a-1,b);ctx.lineTo(a+(tint-.5)*size,b-size*f*1.6);ctx.lineTo(a+1.35,b);ctx.fill();
  }
 }
 const mossPass=layer?.coat?.(moss,blades)??blades;
 function draw(x,empty){
  ctx.clearRect(0,0,canvas.width,632);fg.clearRect(0,0,1152,632);
  if(empty){if(layer)x.field.visibleCount=0;return}
  fg.save();fg.translate(-1120,-818);fg.globalCompositeOperation='lighter';
  ctx.save();ctx.translate(-origin,-818);
  const {E,time:t}=x;
  const green=.62*(1-Math.exp(-18*E))+.38*E,growth=.61*(1-Math.exp(-25*E))+.39*E;
  const arrive=x.landed;
  const cx=chest[0]+swayX,cy=chest[1]+swayY-x.lung*5;
  ctx.globalCompositeOperation='source-over';
  glow(ice,2060,1110,148,green*.24,61);
  mossPass(ctx,growth);
  ctx.globalCompositeOperation='lighter';
  if(layer)layer.ledge(ctx,glow,lime,x,green);
  else{
   glow(lime,2065,1096,158,.24*green+.13*arrive,64);
   glow(lime,2068,1098,83,.33*green+.21*arrive,23);
  }
  for(let i=0;i<moss.length;i+=25){
   const [a,b,s,z]=moss[i];
   glow(lime,a,b-3,s*1.8,smooth((growth-z)*6)*(.22+.14*Math.sin(t*1.8+i)));
  }
  const enabled=document.getElementById('particles').getAttribute('aria-pressed')!=='false';
  if(layer){
   // Cache both departures even when comparing a crop or hiding particles.
   // A hand that has moved must not take an earlier exhalation with it.
   for(const f of x.flights)if(!f.incoming&&!origins.has(f))origins.set(f,palms[f.left?0:1]);
   layer.paint(ctx,fg,glow,x,enabled,palms,joints,cx,cy,pulse,ice,gold,white);
   if(layer.cut.value<=1120){fg.restore();ctx.restore();return}
   layer.clip(ctx,fg,1120,Math.min(layer.cut.value,2272));
  }
  if(!enabled){
   fg.restore();ctx.restore();return;
  }
  // Sample each flight at its own age, including a short tapered history.
  const overlap=smooth(Math.min(x.toBody,x.toRock)/.012);
  const gain=(1-.22*overlap)*Math.min(1,Math.sqrt(15/Math.max(1,x.flights.length)));
  const visible=palms.map((p,i)=>visibilityAt(p,joints?.[1-i]));
  const hands=[0,0],release=[0,0];
  const mix=(a,b,u)=>a+(b-a)*u;
  function at(f,age){
   const {travel,dwell,arm,left,offset:o,seed:k,incoming}=f;
   const palm=palms[left?0:1];
   if(!incoming&&!origins.has(f))origins.set(f,palm);
   const [hx,hy]=incoming?palm:origins.get(f);
   const sx=2064+o*47,sy=1100-11*o+6*Math.sin(k);
   const clock=f.start+age;
   if(incoming&&age>=travel){
    const wait=unit((age-travel)/dwell);
    if(wait<1){
     const q=k+wait*2.9;
     return [hx+10*(1-wait)*Math.cos(q),hy-5-9*(1-wait)*Math.sin(q),1];
    }
    const u=smooth((age-travel-dwell)/arm);
    const jitter=o*7*Math.sin(PI*u);
    // Palm, inside forearm, sleeve, shoulder, chest. Stay below the neck.
    const [,elbow,shoulder,wrist]=joints[left?0:1];
    const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
    const knots=[[hx,hy-5],wrist,elbow,mid(elbow,shoulder),shoulder,[cx,cy]];
    const j=Math.min(4,Math.floor(u*5)),s=u*5-j;
    const point=dim=>{
     const a=knots[Math.max(0,j-1)][dim],b=knots[j][dim],c=knots[j+1][dim],d=knots[Math.min(5,j+2)][dim];
     return b+.5*s*(c-a+s*(2*a-5*b+4*c-d+s*(3*(b-c)+d-a)));
    };
    const px=point(0)+jitter,py=point(1)+jitter*.62;
    const depth=[palms[left?0:1][2],wrist[2],elbow[2],(elbow[2]+shoulder[2])/2,shoulder[2],shoulder[2]];
    const v=visibilityAt([px,py,mix(depth[j],depth[j+1],s)],joints[left?1:0]);
    return [px,py,1,v];
   }
   let u=unit(age/travel);
   u=mix(u,smooth(u),.59);
   const v=1-u,spread=4*u*v;
   const eddy=Math.sin(4.6*clock+k+u*5.1);
   const dx=(16*Math.sin(clock*2.1+u*8.3)+11*eddy)*spread;
   const dy=(o*16+6*eddy+4*Math.sin(k-13*u+clock*2))*spread;
   if(incoming){
    // First drop to the waterline. The left stream passes behind the silhouette.
    const drift=smooth(u/.33);
    const across=mix(u,smooth(u),.34);
    const pool=left?1203:1235;
    const h=mix(sy,pool,drift)+smooth((u-.64)/.36)*(hy-5-pool);
    const end=smooth((u-.85)/.15);
    return [mix(sx,hx,across)+dx+end*10*Math.cos(k),
     h+dy+spread*8*Math.sin(6*u+clock)-end*9*Math.sin(k),smooth((u-.89)/.09)];
   }
   // Leave each open palm, then move behind the silhouette on the lake layer.
   const px=hx*v*v*v+3*v*v*u*(left?1180:1775)+3*v*u*u*(left?1830:1960)+sx*u*u*u;
   const py=(hy-5)*v*v*v+3*v*v*u*(left?1165:1300)+3*v*u*u*(left?1310:1270)+sy*u*u*u;
   return [px+dx*.75,py+dy*.7,1-smooth(u/.13)];
  }
  for(const f of x.flights){
   const age=t-f.start;
   const [a,b,front,armVisibility]=at(f,age);
   const shade=armVisibility??mix(1,visible[f.left?0:1],front);
   const hue=f.incoming?ice:gold;
   const onArm=f.incoming&&age>=f.travel+f.dwell;
   const size=1.55+1.98*f.size*f.size;
   const weight=unit(Math.sqrt(f.qty/.00069));
   const amp=shade*gain*weight*(.8+.24*Math.sin(age*7+f.seed))*(.9+.1*pulse)
     *smooth((age+.015)/.105)*(.2+.8*smooth((f.life-age)/.105));
   if(f.incoming)hands[f.left?0:1]+=bell((age-f.travel-f.dwell*.45)/.20)*weight;
   else release[f.left?0:1]+=bell(age/.17)*weight;
   const tail=onArm?.115+.05*f.size:.05+.06*f.size;
   let last=[a,b,front];
   for(let i=1;i<=9;i++){
    const u=i/9,dt=tail*u;
    if(dt>age)break;
    const prev=at(f,age-dt);
    for(const [g,w] of [[ctx,1-last[2]],[fg,last[2]]]){
     if(w<=0)continue;
     g.globalAlpha=(onArm?.57:.36)*w*amp*(1-u)*(1-u);
     g.strokeStyle=f.incoming?'#9fe7db':'#ffd69c';
     g.lineWidth=(onArm?1.4+size*.74:.54+size*.53)*(1-u*.86);
     g.beginPath();g.moveTo(last[0],last[1]);g.lineTo(prev[0],prev[1]);g.stroke();
    }
    last=prev;
   }
   for(const [g,w] of [[ctx,1-front],[fg,front]]){
    if(w<=0)continue;
    glow(hue,a,b,size*6.6,w*amp*.29,size*5.2,g);
    glow(hue,a,b,size*2,w*amp*.58,size*2,g);
    glow(white,a,b,size*.84,w*amp*.12,size*.84,g);
   }
   if(b>1150&&b<1310&&a>1670){
    glow(hue,a,Math.max(1190,b+14)+6*Math.sin(t*3+f.seed),size*7,amp*.076,4);
   }
  }
  for(let i=0;i<2;i++){
   const [a,b]=palms[i],light=visible[i]*(1-Math.exp(-hands[i]*.34));
   glow(ice,a,b-5,57,.28*light,42,fg);
   glow(white,a,b-4,15,.30*light,10,fg);
   glow(gold,a,b-5,42,.25*visible[i]*(1-Math.exp(-.55*release[i])),30,fg);
  }
  glow(gold,cx,cy,78,.23*x.received*(.6+.4*pulse),66,fg);
  glow(ice,cx,cy,36,.16*x.received,36,fg);
  fg.restore();ctx.restore();
 }
 return draw;
}
