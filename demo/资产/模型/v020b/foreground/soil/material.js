import * as T from 'three';
const loader=new T.TextureLoader();
const maps=await Promise.all(['diff','nor_gl','arm','disp'].map(async name=>{
 const t=await loader.loadAsync(new URL('brown_mud_03_'+name+'_1k.jpg',import.meta.url).href);
 t.wrapS=t.wrapT=T.RepeatWrapping;
 t.anisotropy=4;
 return {value:t};
}));

// Reuse the foreground depth draw. World coordinates keep grains and moss fixed
// as the wet front crosses the ground. The static base holds the original light.
export function earth(life,base,hydration){
 const [albedo,normalMap,arm,heightMap]=maps;
 return new T.ShaderMaterial({
  uniforms:{...hydration?.uniforms,life,base:{value:base},albedo,normalMap,arm,heightMap},side:T.DoubleSide,
  vertexShader:`varying vec3 point;
   void main(){ point=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader:`
  varying vec3 point;
  uniform sampler2D base,albedo,normalMap,arm,heightMap;
  uniform float life;
  ${hydration?.header??''}
  float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float noiseAt(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  void main(){
   vec2 screen=gl_FragCoord.xy/vec2(2944.,1648.);
   vec4 dry=texture2D(base,screen);
   if(point.z< -1.65||point.y<-.28||dry.a<.99){gl_FragColor=vec4(0.);return;}
   vec2 p=point.xz;
   vec2 uv=vec2(p.x,-p.y)/1.30+vec2(.13,.28);
   float relief=texture2D(heightMap,uv).r;
   vec3 V=normalize(cameraPosition-point);
   uv-=(relief-.5)*.009*vec2(V.x,-V.z)/max(.24,V.y);
   vec3 grain=texture2D(albedo,uv).rgb;
   vec3 packedMap=texture2D(arm,uv).rgb;
   vec3 n=texture2D(normalMap,uv).xyz*2.-1.;
   float mottling=.66*noiseAt(p*2.55)+.34*noiseAt(p*7.3);
   float hydration=life+.23*(mottling-.5)+.14*(.5-relief);
   float filled=smoothstep(.05,.43,hydration)*smoothstep(.04,.17,life);
   float wet=smoothstep(.33,.77,hydration);
   vec3 N=normalize(vec3(n.x*.75,n.z,-n.y*.75));
   vec3 L=normalize(vec3(.57,.93,-.43));
   float key=.59+.54*max(0.,dot(N,L));
   float pool=exp(-pow(abs(p.x-.24*p.y)*.83,2.));
   float rough=clamp(packedMap.g*(1.-wet*.49),.24,1.);
   vec3 H=normalize(L+V);
   float glint=pow(max(0.,dot(H,N)),mix(105.,12.,rough))*(1.-rough)*wet;
   // Capillary filling starts in low spots, then roughness falls on wet clods.
   vec3 soil=grain*mix(vec3(1.47,1.25,1.04),vec3(.91,.69,.55),wet);
   soil*=key*(.74+.26*packedMap.r)*(.71+.52*pool);
   soil+=vec3(.84,.88,.93)*glint*(.13+.17*pool);
   float pocket=1.-smoothstep(.26,.62,relief);
   float sheen=pow(max(0.,dot(N,normalize(vec3(.09,.97,-.21)))),18.);
   soil+=vec3(.11,.135,.16)*wet*wet*pocket*(.26+.74*sheen);
   // Fill the darkest fissures from adjacent clay before the wet phase.
   vec2 px=vec2(1.6/2944.,1.6/1648.);
   vec3 across=max(texture2D(base,screen+px).rgb,texture2D(base,screen-px).rgb);
   float crack=smoothstep(.055,.22,across.r-dry.r);
   vec3 earth=mix(dry.rgb,across,crack*smoothstep(.04,.32,life));
   vec3 c=mix(earth,soil,filled);
   float belt=length(vec2(p.x/.99,(p.y-.045)/.86));
   float fuzz=.42*noiseAt(p*9.)+.32*noiseAt(p*31.)+.26*noiseAt(p*122.);
   // Short branching moss filaments reach the hem before taller blades.
   float seat=length(p/vec2(.42,.21));
   float tendril=noiseAt(vec2(p.x*8.+noiseAt(p*9.)*1.6,p.y*27.+sin(p.x*14.)));
   float spread=smoothstep(.17,.91,belt+.25*(mottling-.5)+.13*(pocket-.5));
   float rim=1.-smoothstep(.74,1.14,belt);
   float colony=fuzz+.32*spread+.17*(mottling-.5)+.34*min(life,.85)
      +rim*(.12+.36*(tendril-.5))-.27*(1.-smoothstep(.48,1.26,seat));
   // The legacy path is still used on the left of the V020e divider.
   float bloom=${hydration?.bloom??'(life>.09?1.:0.)'};
   if(colony>.944&&bloom>0.){
    vec3 moss=mix(vec3(.116,.168,.073),vec3(.46,.54,.205),clamp((fuzz-.32)*1.62,0.,1.));
    c=mix(c,moss*(.69+.46*pool)*(.73+.36*relief)*(.8+.2*key),smoothstep(.944,.997,colony)*bloom);
   }
   float shore=smoothstep(-1.65,-1.14,point.z)*smoothstep(-.28,-.14,point.y);
   // Premultiplied alpha blends earth over the already lit, fogged ground.
   float coverage=${hydration?.coverage??'1.'};
   gl_FragColor=vec4(mix(dry.rgb,c,shore)*coverage,coverage);
  }`
 });
}
