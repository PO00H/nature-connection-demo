// Plant on V014 world-space roots already sampled by the middle bank scripts.
// Camera ellipses only select neighbourhoods. No screen-facing flower cards.
const sites=[
 // x, y, spread, depth, slope, stems, colour, habitat (0 meadow, 1 rock, 2 shore)
 [65,1096,45,29,-.45,8,1,0],[174,1210,48,15,.14,5,0,2],
 [339,1065,59,15,.08,6,0,1],[537,1081,27,13,.1,4,1,1],
 [683,1036,42,16,-.26,4,0,1],[886,1046,67,18,.21,9,1,1],
 [978,1026,39,23,.24,5,1,0],[1104,1061,61,22,-.31,6,0,0],
 [1138,1140,67,16,-.19,10,0,2],[1251,1085,44,19,.19,6,1,0],
 [1322,1038,64,22,-.25,6,0,0],[1311,1120,59,18,.28,5,0,2],
 [1593,1145,44,13,-.32,6,0,2],[1662,1058,55,20,-.39,8,0,0],
 [1736,1130,77,23,.28,9,0,2],[1789,1020,45,19,.24,5,1,0],
 [1824,1081,33,18,-.37,4,0,0],
 [2328,998,49,14,-.03,5,0,1],[2361,1151,39,20,-.1,5,0,2],
 [2466,1112,52,17,-.39,9,1,0],[2560,1185,45,18,.19,6,0,2],
 [2647,1033,65,24,-.4,8,0,0],[2802,990,63,26,-.25,8,1,0],
 [2869,1100,46,18,.25,6,0,0],[2545,828,46,10,-.22,3,0,1],
 [478,1054,30,13,.08,2,0,1],[808,1059,41,16,.24,3,1,1],
 [1164,1080,37,18,.26,3,0,0],[1205,1141,16,10,.07,2,0,2],
 [1708,1064,26,24,.17,3,1,0],[2499,1079,46,13,.28,3,1,0],
 [2778,1126,34,26,-.32,3,0,0]
];
export function wildflowers(rows){
 let seed=202008;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const stems=[];
 for(const [cx,cy,w,h,tilt,count,red,zone] of sites){
  const pool=[];
  const delay=.29+.10*random()+.045*red;
  for(let i=0;i<rows.length;i+=7){
   const y=rows[i+1],kind=rows[i+6];
   if((kind!==0&&kind!==7&&kind!==8)||y<=-.32||(zone===2&&y>=-.08))continue;
   const scale=2011.73/(4.8-rows[i+2]);
   const u=1472+rows[i]*scale;
   if(Math.abs(u-cx)>w||Math.abs(u-1472)<=92||(u>=1910&&u<=2260))continue;
   const v=974.14+(1.07-y)*scale;
   const dx=(u-cx)/w,dy=(v-cy-(u-cx)*tilt)/h;
   if(dx*dx+dy*dy>1)continue;
   // An off-centre lobe and a few loose outliers, rather than a filled oval.
   const distance=Math.min(Math.hypot(dx+.31,dy-.16),.32+Math.hypot(dx-.55,dy+.27));
   pool.push({i,u,v,scale,distance,rank:random()**.65+.81*distance});
  }
  pool.sort((a,b)=>a.rank-b.rank);
  let chosen=0;
  for(const {i,u,v,scale,distance} of pool){
   const spacing=6+random()*8;
   if(stems.some(s=>Math.hypot(s.u-u,s.v-v)<spacing))continue;
   const height=Math.max(.091,Math.min(.45,((zone===1?12:zone===2?16:20)+21*random())/scale));
   const radius=Math.max(.016,Math.min(.061,(2.65+random()*3.22)*(red ? .91 : 1)/scale));
   const onset=delay+.115*distance+.05*random();
   stems.push({i,u,v,height,radius,lean:height*(random()-.5)*.52,
    red,zone,onset,bloom:onset+.16+.072*random(),seed:random()});
   if(++chosen===count)break;
  }
 }
 return stems.sort((a,b)=>rows[a.i+2]-rows[b.i+2]);
}
