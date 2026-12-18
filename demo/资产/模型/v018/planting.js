// Root position in metres (Blender XY), positive depth below the surface.
export function planting(bytes){
 let seed=180219;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const depth=(x,y)=>{
  const u=(x+11)*1536/22-.5,v=y*960/14-.5,i=Math.floor(u),j=Math.floor(v);
  const k=2*(j*1536+i),a=u-i,b=v-j;
  return ((bytes[k]*(1-a)+bytes[k+2]*a)*(1-b)+(bytes[k+3072]*(1-a)+bytes[k+3074]*a)*b)*2/255;
 };
 const roots=[],blades=[];
 // Broad loose colonies with denser hearts, sparse satellites and a clear central channel.
 for(const [cx,cy,rx,ry,n,lag] of [
  [2.13,2.83,.48,.75,25,0],[1.77,3.71,.35,.33,13,.11],[2.78,2.38,.24,.24,9,.085],
  [1.41,2.23,.28,.34,11,.18],[-2.44,2.86,.45,.62,21,.25],[-1.68,3.42,.32,.46,9,.39],
  [-1.89,2.19,.24,.28,7,.31],[-3.48,3.06,.49,.31,14,.47],
  [3.8,3.01,.49,.38,17,.34],[4.65,3.55,.45,.58,9,.52],
  [-3.27,8.9,.7,.61,17,.58],[2.94,9.34,.6,.46,16,.5]]){
  for(let i=0;i<n;i++){
   const a=rand()*6.283,r=rand()**.67,x=cx+rx*r*Math.cos(a),y=cy+ry*r*Math.sin(a),z=depth(x,y);
   if(z<.13||z>1.15||roots.some(p=>Math.hypot(p[0]-x,p[1]-y)<.055))continue;
   const near=[depth(x-.045,y),depth(x+.045,y),depth(x,y-.045),depth(x,y+.045)];
   if(Math.max(...near)-Math.min(...near)>.112)continue;
   const height=Math.min(.72,z*.9,z-.035)*(.78+.22*rand()),delay=lag+.13*r;
   roots.push([x,y,z]);
   const count=6+Math.floor(rand()*7);
   for(let j=0;j<count;j++){
    const phi=a+j*2.4+rand()*.4;
    blades.push([x,y,z,height*(.64+.36*rand()),phi,.011+rand()*.019,
      delay+.095*rand(),rand()*6.28,.62+rand()*.52]);
   }
  }
 }
 return {roots,blades};
}
