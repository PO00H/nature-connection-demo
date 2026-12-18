import bpy as b,sys,random,json
from pathlib import Path
from math import *
from mathutils import Vector as V
R=Path(__file__).resolve().parents[1]
final='final' in sys.argv
b.ops.wm.open_mainfile(filepath=str(R/'场景总装/湖畔_林光_v007.blend'),load_ui=False,use_scripts=False)
s=b.context.scene
cols={c.name.split('｜')[0]:c for c in s.collection.children}
for k,c in cols.items():
 if k in '10 11 12 12B 13 14 15 16 17 17B 18 20 21 22 23 24 25 26 27'.split():
  c.hide_render=c.hide_viewport=True
for ob in cols['00'].objects:
 if '叶隙' in ob.name:ob.hide_render=ob.hide_viewport=True
for m in b.data.materials:
 if m.use_nodes:
  for n in m.node_tree.nodes:
   if n.name in ['TurfCover','MossCover']:n.outputs[0].default_value=0
def node(t):
 return nt.nodes.new('ShaderNode'+t)
def wire(a,b):
 if isinstance(a,bpy_socket):nt.links.new(a,b)
 else:b.default_value=a
bpy_socket=b.types.NodeSocket
def begin(m):
 global nt,bs,q,geo,out
 nt=m.node_tree;nt.nodes.clear()
 out=node('OutputMaterial');bs=node('BsdfPrincipled');q=node('TexCoord').outputs['Object'];geo=node('NewGeometry');wire(bs.outputs[0],out.inputs[0])
 bs.inputs['Roughness'].default_value=.75
def tex(v,k,d=5,w=0):
 t=node('TexNoise');wire(v,t.inputs['Vector']);t.inputs['Scale'].default_value=k;t.inputs['Detail'].default_value=d;t.inputs['Roughness'].default_value=.64;t.inputs['Distortion'].default_value=w
 return t.outputs[0]
def vmul(a,f):
 t=node('VectorMath');t.operation='MULTIPLY';wire(a,t.inputs[0]);wire(f,t.inputs[1]);return t.outputs[0]
def calc(op,a,b):
 t=node('Math');t.operation=op;wire(a,t.inputs[0]);wire(b,t.inputs[1]);return t.outputs[0]
def mul(a,b):return calc('MULTIPLY',a,b)
def add(a,b):return calc('ADD',a,b)
def zcoord(a):
 t=node('SeparateXYZ');wire(a,t.inputs[0]);return t.outputs[2]
def grad(a,points):
 t=node('ValToRGB');els=t.color_ramp.elements
 for i,(p,c) in enumerate(points):
  e=els[i] if i<2 else els.new(p);e.position=p;e.color=(*c,1)
 wire(a,t.inputs[0]);return t.outputs[0]
def mix(f,a,b,op='MIX'):
 t=node('MixRGB');t.blend_type=op;wire(f,t.inputs[0]);wire(a,t.inputs[1]);wire(b,t.inputs[2]);return t.outputs[0]
def height(h,strength,dist,old=None):
 t=node('Bump');wire(h,t.inputs['Height']);t.inputs['Distance'].default_value=dist;t.inputs['Strength'].default_value=strength
 if old:wire(old,t.inputs['Normal'])
 wire(t.outputs[0],bs.inputs['Normal']);return t.outputs[0]
def finish(c,r=.78,tr=0):
 wire(c,bs.inputs[0]);bs.inputs['Roughness'].default_value=r
 if tr:
  t=node('BsdfTranslucent');wire(c,t.inputs[0]);k=node('MixShader');k.inputs[0].default_value=tr;wire(bs.outputs[0],k.inputs[1]);wire(t.outputs[0],k.inputs[2]);wire(k.outputs[0],out.inputs[0])
 # Lay out each shader graph for editing.
 levels={}
 def spread(n,lev):
  if n in levels and levels[n]>=lev:return
  levels[n]=lev
  for sock in n.inputs:
   for link in sock.links:spread(link.from_node,lev+1)
 spread(out,0);yy={}
 for n,lev in levels.items():
  n.location=(500-lev*310,yy.get(lev,300));yy[lev]=n.location.y-(700 if n.type=='BSDF_PRINCIPLED' else 425)

def replace(o,name):
 o.data.materials[0].use_fake_user=True
 m=b.data.materials.new(name);m.use_nodes=True;o.data.materials[0]=m;begin(m)
ground=b.data.objects['NC_01_Ground_A']
replace(ground,'干土｜泥板、风蚀与粉砂')
dust=tex(q,1.54,6,.5);fine=tex(q,42,5,.31);region=tex(q,.35,6,.37)
clay=grad(add(mul(dust,.52),mul(region,.48)),[(.28,(.044,.03,.022)),(.48,(.17,.106,.065)),(.68,(.38,.275,.175))])
warp=node('TexNoise');wire(q,warp.inputs[0]);warp.inputs['Scale'].default_value=6;warp.inputs['Detail'].default_value=5
distort=node('VectorMath');distort.operation='ADD';wire(q,distort.inputs[0]);wire(vmul(warp.outputs['Color'],(.058,.058,.03)),distort.inputs[1])
def plates(sc):
 v=node('TexVoronoi');v.voronoi_dimensions='2D';v.feature='DISTANCE_TO_EDGE';wire(distort.outputs[0],v.inputs['Vector']);v.inputs['Scale'].default_value=sc
 return grad(v.outputs[0],[(.001,(0,0,0)),(.014,(.33,.33,.33)),(.035,(1,1,1))])
p=plates(3.74);small=plates(13)
amt=grad(dust,[(.37,(.03,)*3),(.59,(.9,)*3)])
chips=mix(amt,(1,1,1,1),p);chips=mix(.21,chips,small,'MULTIPLY')
h=height(chips,.56,.012);height(fine,.6,.03,h)
finish(mix(.67,mix(.98,clay,chips,'MULTIPLY'),fine,'MULTIPLY'),.93)
water=b.data.objects['NC_03_Lake_Level']
replace(water,'湖面｜铅蓝静水')
h=height(tex(vmul(q,(.43,3.1,1)),4.4,4,.4),.64,.034)
bs.inputs['IOR'].default_value=1.333
finish(grad(tex(q,.46),[(.27,(.006,.013,.021)),(.72,(.054,.094,.113))]),.14)
for k in ['04','19']:
 for ob in cols[k].objects:
  if ob.type!='MESH':continue
  m=b.data.materials.get('盘坐｜炭灰衣影')
  if not m:
   m=b.data.materials.new('盘坐｜炭灰衣影');m.use_nodes=True;begin(m)
   height(tex(q,91,3),.23,.002);finish(grad(tex(q,5),[(.27,(.023,.023,.026)),(.7,(.094,.081,.073))]),.82)
  ob.material_slots[0].link='OBJECT';ob.material_slots[0].material=m
for k,d,power in [('06',.0057,.000071),('09',.008,.00023)]:
 m=cols[k].objects[0].data.materials[0];vol=next(n for n in m.node_tree.nodes if n.type=='PRINCIPLED_VOLUME')
 for key,val in [('Density',d),('Color',(.44,.55,.69,1)),('Emission Color',(.32,.45,.64,1)),('Emission Strength',power),('Anisotropy',.19)]:vol.inputs[key].default_value=val
for o in s.objects:
 if o.type!='LIGHT':continue
 l=o.data
 if l.type=='SUN':l.energy=1.95;l.angle=.2;l.color=(.71,.83,1)
 else:
  l.energy*=.13;l.color=(.69,.8,1);l.shadow_soft_size=1.2
  if '衣褶' in o.name:l.color=(1,.61,.34);l.energy=220;l.shadow_soft_size=.24
  if '天窗' in o.name:l.energy*=.79;l.spot_size*=1.6
bg=next(n for n in s.world.node_tree.nodes if n.type=='BACKGROUND');bg.inputs[0].default_value=(.34,.438,.56,1)
C=b.data.collections.new('28｜枯岸 · 砂砾和断枝');s.collection.children.link(C)
def mesh(n,v,f,m):
 me=b.data.meshes.new(n);me.from_pydata(v,[],f);me.update();o=b.data.objects.new(n,me);C.objects.link(o);me.materials.append(m);return o
def floor(x,y):
 hit,p,_,_=ground.ray_cast((x,y,15),(0,0,-1))
 return p.z if hit else -10
random.seed(802);U=random.uniform
for j,color in enumerate([(.061,.04,.022),(.21,.153,.109),(.116,.106,.095)]):
 mat=b.data.materials.new('岸砾'+str(j));mat.diffuse_color=(*color,1);mat.use_nodes=True;begin(mat);finish((*color,1),.95)
 vs=[];fs=[]
 for i in range(85):
  x=U(-3.45,3.45);y=U(-1.65,2.3);r=.018
  if i>54:x=U(-10,10);y=U(10.5,14.5);r=.081
  for k in range(random.randint(4,22)):
   xx=x+random.gauss(0,10*r);yy=y+random.gauss(0,5*r);z=floor(xx,yy)
   if z<-.42 or hypot(xx,yy)<.68:continue
   w=r*U(.13,1.13)**2*(2 if z<-.13 else 1);a=U(0,tau);idx=len(vs)
   for t in range(6):
    b1=t*tau/6;u=w*U(.77,1.19)*cos(b1);v=w*.68*sin(b1)
    vs.append((xx+u*cos(a)-v*sin(a),yy+u*sin(a)+v*cos(a),z-w*.19))
   vs.append((xx+.25*w,yy,z+w*U(.21,.71)))
   for t in range(6):fs.append((idx+t,idx+(t+1)%6,idx+6))
 mesh('砂砾带',vs,fs,mat)
for key in ['13']:
 for ob in list(cols[key].objects):
  if ob.name.startswith(('林下枝条','叶柄细枝','细枝分叉','交错枝')):
   if key=='17' and max(v.co.z for v in ob.data.vertices)>1.19:continue
   if key=='17' and not ob.name.startswith('林下枝条'):continue
   if key=='13' and not ob.name.startswith(('林下枝条','叶柄细枝')):continue
   ghost=ob.copy();C.objects.link(ghost)
   if key=='17':ghost.scale.z=.74
def area(n,p,t,power,size,col):
 data=b.data.lights.new(n,'AREA');data.energy=power;data.color=col;data.shape='DISK';data.size=size
 if '倒影' in n:data.shape='ELLIPSE';data.size=21;data.size_y=6;data.specular_factor=.26
 o=b.data.objects.new(n,data);cols['00'].objects.link(o);o.location=p;o.rotation_euler=(V(t)-V(p)).to_track_quat('-Z','Y').to_euler()
area('余温 · 身体边缘',(-.45,1.15,1.49),(0,0,.64),29,.69,(1,.55,.29))
area('天光 · 远岸倒影',(0,11,2.6),(0,5,-.35),137,7.6,(.48,.71,1))
area('天光 · 侧岸',(-4,1,2.2),(0,0,0),42,3.6,(.58,.76,1))
area('天光 · 树下薄雾',(12,42,14),(2,56,8),1050,15,(.55,.68,.9))

s['场景说明']='V008 枯寂初态 | E=0 B=0.2 设计预设 | 19 为不透明上身参考，完整保留原网格，非摄像头输入。隐去植被、树隙投影和能量粒子。'
s['E']=0.;s['B']=.2
try:
 p=b.context.preferences.addons['cycles'].preferences;p.compute_device_type='OPTIX';p.get_devices()
 for dev in p.devices:dev.use=dev.type=='OPTIX'
 if any(dev.use for dev in p.devices):s.cycles.device='GPU'
except Exception as e:print(e)

s.render.resolution_percentage=100 if final else 38;s.cycles.samples=128 if final else 16
s.render.filepath=str(R/'渲染对照'/('湖畔_枯寂_v008.png' if final else '湖畔_构图检验_v008.png'))
if final:
 for a in b.context.screen.areas:
  if a.type=='VIEW_3D':a.spaces.active.region_3d.view_perspective='CAMERA';a.spaces.active.overlay.show_overlays=False
 b.context.preferences.filepaths.save_version=0
 b.ops.wm.save_as_mainfile(filepath=str(R/'场景总装/湖畔_枯寂_v008.blend'),compress=True)
b.ops.render.render(write_still=True)
