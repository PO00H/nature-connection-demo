// Only person-l imports this scoped Three adapter. Use the combined depth-tested
// silhouette so sleeves and legs never get separate translucent rings.
export * from 'three';
import {WebGLRenderTarget as Target,LinearMipmapLinearFilter,ShaderMaterial as Base} from 'three';
import {form,beat} from './forms.js?pulse=2';
export class WebGLRenderTarget extends Target {
 constructor(...args){
  super(...args);
  // Filter the live silhouette at several radii, for the contour mode.
  this.texture.minFilter=LinearMipmapLinearFilter;
  this.texture.generateMipmaps=true;


 }
}
export class ShaderMaterial extends Base {
 constructor(opts){
  if(opts?.uniforms?.frame && opts.uniforms.bounds && opts.uniforms.blur){
   const fs=opts.fragmentShader.replace('float alpha=total.a;',`
    float alpha=total.a;
    if(form24==1 && !solid && phase>=0. && intensity>0. && alpha>.001){
     float gain=min(1.,intensity*1.33);
     float gate=smoothstep(0.,.065,phase)*(1.-smoothstep(.67,.97,phase));
     // Coverage at three scales gives a continuous field across wrists and gaps.
     float nearMask=textureLod(frame,uv0,3.6).a;
     float midMask=textureLod(frame,uv0,4.85).a;
     float farMask=textureLod(frame,uv0,6.15).a;
     float border=1.-smoothstep(.29,1.0,(nearMask*.18+midMask*.33+farMask*.49)/max(.22,alpha));
     float dt=phase-(.095+.335*border);
     float solidify=smoothstep(-.10,.045,dt)*(1.-smoothstep(.47,.89,phase));
     float crest=exp(-dt*dt/.021)*gate*(1.-smoothstep(.58,.72,phase));
     float mask=smoothstep(.0,.22,alpha);
     float body=mix(alpha*.54,max(alpha,.72*mask),solidify);
     alpha=mix(alpha,body,gain);
     rgb*=1.-.30*smoothstep(.54,.70,uv0.y)*solidify*gain;
     rgb+=intensity*crest*(.255+.23*border)*mix(vec3(1.,.75,.49),vec3(.64,.91,.96),border);
    }`);
   opts={...opts,uniforms:{...opts.uniforms,form24:form,...beat},fragmentShader:'uniform int form24; uniform float phase,intensity; uniform bool solid;\n'+fs};
  }
  super(opts);
 }
}
