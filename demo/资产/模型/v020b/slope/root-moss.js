import * as T from 'three';

// Fixed V014 camera. Cull once, keeping triangles that straddle the sample.
export function rootPatch(tree,uniforms){
 const {index,attributes:{position,normal}}=tree.geometry;
 const p=new T.Vector3(),outside=new Uint8Array(position.count);
 for(let i=0;i<position.count;i++){
  p.fromBufferAttribute(position,i).applyMatrix4(tree.matrixWorld);
  const scale=2011.73/(4.8-p.z),x=1472+p.x*scale,y=974.14+(1.07-p.y)*scale;
  outside[i]=(x<1210?1:x>1810?2:0)|(y<742?4:y>980?8:0);
 }
 const ids=[],count=index?index.count:position.count;
 for(let i=0;i<count;i+=3){
  const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2;
  if(!(outside[a]&outside[b]&outside[c]))ids.push(a,b,c);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',position);
 geo.setAttribute('normal',normal);
 geo.setIndex(ids);
 const mat=new T.ShaderMaterial({
  uniforms,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-.2,polygonOffsetUnits:-1,
  vertexShader:`
   varying vec3 world,slope;
   void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;
    slope=mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 world,slope;
   uniform float life;
   uniform vec4 box;
   uniform sampler2D cached,soil;
   float hash(vec2 p){
    vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
   }
   float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
   }
   void main(){
    // Locate the same bark in the main and reflected views.
    vec2 q=vec2(1472.,974.14)+2011.73*vec2(world.x,1.07-world.y)/(4.8-world.z);
    float x=q.x-1550.;
    float y=q.y-785.-.18*x-.0026*pow(max(x-38.,0.),2.);
    vec2 st=world.xy+world.z*vec2(.31,.53);
    float tuft=noise(st*9.),grain=noise(st*38.);
    float bed=min(length(vec2((x-32.)/135.,y/31.)),
                  length(vec2((x+118.)/90.,(y-24.)/17.))+.19);
    bed=min(bed,length(vec2((x-133.)/60.,(y-39.)/23.))+.12);
    vec3 n=normalize(slope);
    float edge=bed+.52*(noise(st*3.)-.5)+.35*(tuft-.5)+.22*(grain-.5)-.26*n.y+.14;
    float front=smoothstep(.24,.97,life)*1.14-.18-edge;
    float limit=smoothstep(747.,774.,q.y)*(1.-smoothstep(944.,970.,q.y));
    if(front<-.13||limit<=0.||life<=.24)discard;
    vec3 bark=texture2D(cached,(gl_FragCoord.xy-box.xy)/box.zw).rgb;
    float grit=texture2D(soil,st*.47).r;
    float light=clamp(.12+1.35*bark.g+.27*n.y+.21*tuft+.17*grain+.2*grit,0.,1.);
    vec3 green=mix(vec3(.065,.102,.047),vec3(.34,.405,.154),light*light);
    vec3 wet=bark*(1.-.18*smoothstep(-.13,.01,front)*limit);
    gl_FragColor=vec4(mix(wet,green+.29*bark,.78*limit*smoothstep(.0,.105,front)),1.);
   }`
 });
 const mesh=new T.Mesh(geo,mat);
 mesh.matrixAutoUpdate=false;
 mesh.matrix.copy(tree.matrixWorld);
 return mesh;
}
