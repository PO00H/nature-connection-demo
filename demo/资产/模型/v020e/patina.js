import {cliffs} from './strata.mjs?rev=1';
import {shade as old} from '../v020d/relief.js?rev=1';
// V014 BarkFlow, projected at native camera resolution. R holds fine
// relief, G is the height of the flakes, B a broader moisture field.
const bark=`
 if(gl_FragCoord.x>=limitE && id==1. && gl_FragCoord.y>=496.){
  vec3 grain=texture2D(willow,vec2(uv.x,(gl_FragCoord.y-496.)/1152.)).rgb;
  float coat=1.-plant;
  float f=grain.r-.5;
  float low=1.-smoothstep(.19,.46,grain.g+.31*f);
  float high=smoothstep(.55,.93,grain.g+.29*f);
  float rot=1.-smoothstep(.18,.59,grain.b+.27*f+.29*m.x);
  float foot=1.-smoothstep(.4,.66,uv.y);
  float west=exp(-sq((uv.x-.261)*5.7)-sq((uv.y-.675)*10.2));
  float lateral=exp(-sq((uv.x-.687)*6.9)-sq((uv.y-.665-.21*(uv.x-.68))*10.3));
  float collar=exp(-sq((uv.x-.488)*9.)-sq((uv.y-.51+.29*(uv.x-.48))*17.4));
  float face=smoothstep(.035,.71,m.x*.68+.58*m.y+.21*m.x*sun);
  float open=(.94*west+1.51*lateral+1.48*collar)*wood;
  float rimLight=m.x*m.x*(.41+.56*sun);
  vec3 silver=lit*vec3(.89,.926,.924);
  silver*=1.-.12*wood*(1.-rimLight);
  silver+=open*(vec3(.148,.142,.101)*(.57+.43*face)+vec3(.068,.073,.04)*m.y);
  silver*=clamp(1.+.418*f-.24*low+.094*high,.43,1.61);
  silver+=vec3(.071,.068,.047)*high*(.27+m.x)*(.32+wood);
  silver+=vec3(.157,.14,.115)*(high+.11)*rimLight*wood;
  // Damp cracked fibres take the first dark stains. The smooth, worn
  // undersides retain their silvery grain between the moss colonies.
  float damp=rot*wood*(.21+.56*foot);
  float lichen=smoothstep(.485,.82,.57*rot+.19*low+.26*(1.-m.x)+.14*foot-.14*high);
  vec3 wet=vec3(.035,.054,.042)+silver*vec3(.35,.455,.375);
  silver=mix(silver,wet,clamp((damp*.58+lichen*wood*(.16+.39*foot)),0.,.86));
  float heart=exp(-sq((uv.x-.493)*8.6)-sq((uv.y-.731)*7.2));
  silver*=1.-.138*wood*heart;
  silver/=1.+wood*max(vec3(0.),silver-.34)*(.41+1.16*heart);
  lit=mix(lit,silver,coat*step(.001,grain.b)*(.67+.33*wood));
 }`;
export const shade={
 ...old,header:old.header+' uniform sampler2D willow; uniform float limitE; uniform sampler2D ridgeE;',
 ground:old.ground+bark+cliffs
};
