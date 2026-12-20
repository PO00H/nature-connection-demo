// One world-space contact map for both the main view and its reflection.
// A texel spans 3.125 cm. Density is evaluated once, never per frame.
export function contactMap(rows){
 const size=1024,field=new Uint8Array(size*size);
 for(let i=0;i<rows.length;i+=7){
  const x=Math.floor((rows[i]+16)*32),y=Math.floor(-rows[i+2]*32);
  const radius=rows[i+6]===0?3:5;
  if(x<radius||x>=size-radius||y<radius||y>=size-radius)continue;
  for(let j=-radius;j<=radius;j++)for(let k=-radius;k<=radius;k++){
   const f=1-(j*j+k*k)/(radius*radius);
   if(f<=0)continue;
   const index=(y+j)*size+x+k;
   field[index]=Math.min(255,field[index]+Math.round(74*f*f));
  }
 }
 return field;
}

// Height falloff and depth-dependent extinction, evaluated at the actual surface.
export const bankLight=`
 float glade(vec3 p){
  return smoothstep(-.72,.72,.51*sin(1.87*p.x-1.34*p.z)+.42*cos(3.42*p.z+1.62*p.x)+.24*sin(6.12*p.x+4.56*p.z));
 }
 vec3 haze(vec3 rgb,vec3 p){
  float depth=smoothstep(6.,20.,-p.z);
  float ripple=.15*sin(.87*p.x+.63*p.z+.055*clock)+.07*cos(2.05*p.x-.12*clock);
  float low=1.-smoothstep(.05,1.64,p.y-ripple);
  float amount=(.034+.32*depth)*(.33+.91*low+.48*ripple)*(.91+.17*glade(p));
  float qy=974.14+2011.73*(1.07-p.y)/(4.8-p.z);
  amount*=smoothstep(775.,879.,qy)*(1.-smoothstep(24.,28.4,-p.z));
  return mix(rgb,vec3(.415,.526,.606),amount*smoothstep(.02,.32,life));
 }
`;
