import bpy as b, math,random,sys,os
from math import *
from mathutils import Vector as V,noise
from pathlib import Path
R=Path(__file__).resolve().parents[1]
final='final' in sys.argv
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
random.seed(122); U=random.uniform
def group(n):
 global C
 C=b.data.collections.new(n); s.collection.children.link(C)
def link(o):
 for c in list(o.users_collection):c.objects.unlink(o)
 C.objects.link(o);return o
def mat(n,c,rough=.76,bump=0):
 m=b.data.materials.new(n);m.use_nodes=True;m.diffuse_color=(*c,1)
 t=m.node_tree;p=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED')
 p.inputs[0].default_value=(*c,1);p.inputs['Roughness'].default_value=rough
 if bump:
  a=t.nodes.new('ShaderNodeTexNoise');a.inputs['Scale'].default_value=5;a.inputs['Detail'].default_value=5
  q=t.nodes.new('ShaderNodeTexCoord');d=t.nodes.new('ShaderNodeBump');d.inputs['Distance'].default_value=bump;d.inputs['Strength'].default_value=.45
  for src,dst in [(q.outputs['Object'],a.inputs[0]),(a.outputs[0],d.inputs['Height']),(d.outputs[0],p.inputs['Normal'])]:t.links.new(src,dst)
 return m
wood=mat('象牙灰 · 裸枝',(.66,.625,.55),.75,.15)
earth=mat('干土石膏',(.46,.425,.38),.9,.07)
stone=mat('岩灰',(.37,.37,.365),.85,.115)
far=mat('远岩',(.20,.23,.26),.85,.13)
linen=mat('盘腿 · 亚麻白',(.77,.74,.67))
skin=mat('上身 · 临时轮廓',(.54,.52,.49))
hair=mat('发髻 · 灰泥',(.13,.125,.12))
def mesh(n,v,f,m,sm=True):
 a=b.data.meshes.new(n);a.from_pydata(v,[],f);a.update();o=b.data.objects.new(n,a);C.objects.link(o);a.materials.append(m)
 if sm:a.polygons.foreach_set('use_smooth',[True]*len(a.polygons))
 return o
def rings(n,rows,m,cap=True):
 k=len(rows[0]);v=sum(rows,[]);f=[(i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j) for i in range(len(rows)-1) for j in range(k)]
 if cap:f.extend([tuple(reversed(range(k))),tuple(range(len(v)-k,len(v)))])
 return mesh(n,v,f,m)
def ball(n,p,r,m,rot=(0,0,0)):
 b.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20,location=p);o=link(b.context.object);o.name=n;o.scale=r;o.rotation_euler=rot;o.data.materials.append(m)
 for a in o.data.polygons:a.use_smooth=True
 return o
def anchor(n,p):
 o=b.data.objects.new(n,None);C.objects.link(o);o.location=p;o.empty_display_size=.08;return o
def interp(P,steps):
 P=[V(x) for x in P];res=[]
 for i in range(len(P)-1):
  a,d=P[max(0,i-1)],P[min(i+2,len(P)-1)];x,y=P[i:i+2]
  for j in range(steps):
   t=j/steps;res.append(x+(y-a)*(.5*t)+(2*a-5*x+4*y-d)*(.5*t*t)+(3*x-3*y+d-a)*(.5*t**3))
 return res+[P[-1]]
def tube(n,P,m=wood,K=14,steps=4,fold=0):
 L=interp(P,steps);rows=[];axis=V((0,1,0));seed=U(0,6)
 for i,q in enumerate(L):
  c=q.xyz;r=max(.001,q.w);w=(L[min(i+1,len(L)-1)].xyz-L[max(i-1,0)].xyz).normalized()
  if abs(axis.dot(w))>.999:axis=V((1,0,0))
  v=w.cross(axis).normalized();axis=v.cross(w).normalized();row=[]
  for j in range(K):
   a=tau*j/K;h=i/(len(L)-1);k=a+seed+h*1.36+.04*sin(12*h)
   dr=1+(.117*sin(5*k)+.073*sin(9*k+h*6)+.052*cos(16*k)+.028*sin(23*k-i*.21) if m==wood else fold*(sin(8*a+4*sin(5*h))+sin(14*a-13*h)*.42+.8*sin(33*h+4*a)))
   pt=c+r*dr*(axis*cos(a)+v*sin(a))
   if m==wood and K>=24:
    pt+=min(r,.9)*(.098*N(*(pt*1.8))+.036*N(*(pt*5)))*(axis*cos(a)+v*sin(a))
   row.append(tuple(pt))
  rows.append(row)
 return rings(n,rows,m)
def N(x,y,z=0):return noise.noise(V((x,y,z)),noise_basis='PERLIN_ORIGINAL')
def Z(x,y):
 D=hypot((x+sin(y)*.35)/10,(y-7+.45*sin(x*.71))/5)
 a=min(1,hypot(x,y)*.42)**2
 return a*(max(-1.65,min(.15,(D-1)*1.95-.35))+max(0,y-12)*.28+min(1,max(0,(y-11)/4))*.98+max(0,abs(x)-5)*.17 + .36*N(x*.34,y*.34)+.13*N(x*1.4,y*1.4)+.045*N(x*4,y*4)+.024*N(x*10,y*10))
group('01｜干地 · 湖床 · 生长分区')
nx=441;ny=421;verts=[(x,y,Z(x,y)) for j in range(ny) for i in range(nx) for x,y in [(i*.1-22,j*.1-10)]]
g=mesh('NC_01_Ground_A',verts,[(a,a+1,a+1+nx,a+nx) for a in range(nx*(ny-1)) if a%nx!=nx-1],earth)
for name,test in [('禁种_坐台',lambda x,y,z:hypot(x,y)<1.1),('草花_两岸',lambda x,y,z:z>-.28 and abs(x)>1.2 and y<15),('荷叶_浅水',lambda x,y,z:-.92<z<-.35 and abs(x)>2)]:
 g.vertex_groups.new(name=name).add([i for i,p in enumerate(verts) if test(*p)],1,'REPLACE')
group('03｜独立水位预览 · 可关闭')
water=mat('水位 · 银灰',(.24,.29,.31),.16,.008)
b.ops.mesh.primitive_plane_add(size=2,location=(0,7,-.35));o=link(b.context.object);o.scale=(11,6,1);o.name='NC_03_Lake_Level';o.data.materials.append(water)
group('05｜岸石与远山')
def rock(x,y,z,sx,sy,sz,m):
 b.ops.mesh.primitive_ico_sphere_add(subdivisions=4 if sx>.32 else 2,location=(x,y,z));o=link(b.context.object);o.name='岸石' if m==stone else '远壁';o.data.materials.append(m);o.rotation_euler=(U(-.3,.3),U(-.45,.45),U(-1,1))
 for a in o.data.polygons:a.use_smooth=True
 for p in o.data.vertices:
  v=p.co;f=1+.27*N(*(v*1.6+V((x,y,0))))+.105*N(*(v*4))
  p.co=[copysign(abs(t)**.64,t)*r*f for t,r in zip(v,(sx,sy,sz))]
for side in (-1,1):
 for i in range(38):
  x=side*U(4.95,16);y=U(7,21);r=U(.32,1.95);rock(x,y,Z(x,y)-.2,r,r*.85,r*U(.4,.94),stone)
 for i in range(85):
  x=side*U(.83,5);y=U(-1.6,3);r=U(.035,.28)*(1 if abs(x)>1.55 else .36);rock(x,y,Z(x,y),r,r*.67,r*.51,stone)
 for i in range(32):
  y=U(21,43);x=side*U(19,30);rock(x,y,2,U(2,6),U(3,6),U(6,17),far)
 for i in range(15):
  x=side*U(0,22);rock(x,U(40,49),2,5,5,U(6,19),far)
group('02｜巨树 · 扭干与根系')
def tree(P,n='结构枝',K=24,steps=5):
 return tube(n,[(x,18+y,3.07+z*.72+max(0,z-9)*.49,r) for x,y,z,r in P],wood,K,steps)
tree([(0,0,-1,3.25),(0,0,.4,2.65),(.65,0,2,2.09),(.35,.12,3.8,1.98),(-.4,0,5.4,1.76),(-.96,0,7.2,1.52),(-.35,.3,9.2,1.2),(-1,.3,11.6,1),(-.7,1,15,.55),(1,0,18,.26),(1.5,0,21,.04)],'NC_02_Elder_Core',72,8)
for i in range(13):
 a=i*tau/13;P=[]
 for j,(rad,z,r) in enumerate([(1.1,5.7,.53),(1.55,3.7,.61),(1.9,2,.65),(2.48,1,.71),(3.5,.45,.52),(4.7,.1,.34),(6.1,-.17,.16),(7,-.35,.02)]):
  t=a+z*.29+U(-.125,.125);x=rad*cos(t)+.43*sin(z);y=rad*sin(t)*.78;x+=max(0,-y-1)*.45*exp(-x*x/6)
  if y<0 and abs(x)<1.8:y=max(y,-2.65)
  h=z+U(-.16,.16)+min(0,y)*.23
  if j>=3:h=(Z(x,18+y)-3.07+r*(.55 if j<6 else -.35))/.72
  P.append((x,y,h,r*U(.72,1.28)))
 tree(P,'盘根',30)
for phase in (2.1,4.2):
 P=[]
 for j in range(16):
  t=j*.41+phase+.32*sin(j*.51);z=j*.58-.4*max(0,1-j/3);rad=2.46-j*.09-.88*max(0,1-j/3)-.75*max(0,(j-11)/4)
  P.append((rad*cos(t)+.58*sin(z*.75),rad*sin(t),z,.53-.024*j+.13*sin(j*.8)))
 tree(P,'绞合干脉',36)
group('02｜一级横枝 · 分叉 · 芽点')
paths=[
[(0,0,4.7,1.32),(-2,-.3,5.8,1.13),(-3.9,-.6,6.5,.84),(-6.1,-.45,5.68,.62),(-8.1,-.1,5.02,.49),(-10.3,-.8,6.85,.4),(-12.2,-1.2,5.42,.28),(-15,-1,5.27,.19),(-18,.3,6.15,.03)],
[(0,0,3.25,1.25),(1.85,-.36,4.1,1),(3,-.8,5,.88),(5.2,-1.2,6,.73),(7.7,-1.5,5.12,.5),(8.9,-1.1,6.99,.45),(10.7,-1,6.87,.36),(13,-2,8,.25),(16,-2,7.9,.05)],
[(-.3,0,5.2,1.4),(-2.5,.2,7.5,1.12),(-4,.7,8.7,.88),(-6.2,0,8.4,.56),(-7.8,-1,10.6,.5),(-10,-.5,11.1,.41),(-12,-1,11,.28),(-15,1,12.6,.06)],
[(0,0,4,1.44),(1.68,.6,6.6,1.13),(2,.4,8.6,.94),(3.8,.5,10,.66),(5.5,0,9.5,.48),(7.5,.3,10.6,.36),(9,0,12,.15),(11,0,12,.03)],
[(-.7,0,6,1),(-1.8,-1,8.5,.86),(-2.7,-1.4,10.4,.64),(-2,-2,12.1,.6),(-4,-3,14,.31),(-4.3,-3,16,.2),(-6,-2,18,.03)]]
for i in range(8):
 a=i*tau/8+.42;z=U(5,10);paths.append([(cos(a)*j*1.54+sin(j)*.6,sin(a)*j*1.36,z+j*U(.78,1.4),.99-.15*j) for j in range(7)])
def bud(p,d):
 o=anchor('ANC_02_Bud',V((p[0],18+p[1],3.07+.72*p[2]+max(0,p[2]-9)*.49)));o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
def twig(p,a,l,r,depth):
 P=[p[:3]+(r,)];q=V(p[:3]);slope=U(.15,1.05)
 for j in range(4):
  t=a+U(-.65,.65);d=V((cos(t),sin(t),slope+U(-.78,.73)))*l/4;q+=d;P.append((*q,r*[.74,.52,.29,.06][j]))
 tree(P,'末枝' if not depth else '副枝',9 if not depth else 15,3);bud(P[-1],d)
 if depth:
  for j in [1,2,3]:twig(P[j],a+(-1)**j*U(.45,1.55),l*U(.36,.66),P[j][-1]*.63,depth-1)
for P in paths:
 tree(P,'一级横枝',58,8)
 for i,p in enumerate(P[2:-1]):
  a=atan2(p[1],p[0])+(-1)**i*U(.45,1.4);twig(p,a,U(1.6,4.4),p[-1]*.52,2 if i%2==0 else 1)
group('04｜盘腿 · 腰口')
def cloth(n,seq,m,amp=.025):
 rows=[]
 for z,x,y,w,h in seq:
  row=[]
  for i in range(80):
   t=i*tau/80;k=1+amp*(sin(t*13+z*19)+.55*sin(19*t-z*29)+.33*sin(29*t+z*45));row.append((x+w*k*cos(t),y+h*k*sin(t),z))
  rows.append(row)
 o=rings(n,rows,m);q=o.modifiers.new('柔化','SUBSURF');q.levels=2;q.render_levels=2
cloth('腰胯',[(z,0,0,w,h) for z,w,h in [(0,.23,.14),(.065,.315,.2),(.17,.282,.194),(.26,.184,.14),(.3,.172,.13)]],linen,.064)
for side in (-1,1):
 tube('折膝衣褶',[(side*x,y,z,r) for x,y,z,r in [(.08,0,.145,.105),(.23,.018,.14,.144),(.354,.094,.13,.14),(.4,.20,.119,.114),(.31,.29,.106,.108),(.12,.416,.09,.086),(-.13,.43,.078,.073),(-.25,.34,.056,.038)]],linen,64,14,.084)
for i in range(3):
 cloth('束腰',[(.236+i*.027+j*.013,0,0,.183+.005*sin(j),.14+.006*sin(j)) for j in range(4)],linen,.007)
for nm,x in zip('LCR',[-.18,0,.18]):anchor('ANC_04_Waist_'+nm,(x,0,.32))
group('19｜临时上身 · 后续替换为实时剪影')
cloth('上衣占位',[(z,0,y,w,h) for z,y,w,h in [(.28,0,.16,.115),(.32,0,.18,.135),(.36,-.006,.195,.149),(.42,0,.169,.124),(.55,0,.199,.14),(.683,0,.22,.126),(.724,0,.211,.114),(.754,0,.147,.094),(.786,0,.07,.066)]],linen,.062)
ball('颈',(0,0,.793),(.063,.069,.108),skin);ball('头',(0,.008,.925),(.102,.113,.143),skin)
ball('发',(0,-.012,.971),(.11,.118,.129),hair)
for i in range(26):
 t=i*tau/26+U(-.085,.085)
 tube('发束',[(.086*cos(t),.089*sin(t),.906,.014),(.09*cos(t+.25),.09*sin(t+.25)-.018,.981,.024),(.069*cos(t+.5),.069*sin(t+.5)-.024,1.049,.018),(.021*cos(t+1),.02*sin(t+1)-.03,U(1.06,1.105),.011)],hair,10)
for d in [-1,1]:
 ball('耳',(.098*d,.001,.908),(.018,.022,.035),skin)
 tube('垂袖',[(d*x,y,z,r) for x,y,z,r in [(.127,0,.706,.047),(.191,0,.66,.086),(.23,0,.562,.083),(.261,.01,.454,.104),(.267,.01,.417,.112)]],linen,48,9,.065)
 tube('前臂',[(d*x,y,z,r) for x,y,z,r in [(.25,0,.49,.052),(.272,.024,.387,.046),(.33,.103,.302,.036),(.395,.18,.247,.026),(.43,.192,.246,.03)]],skin,24)
 ball('掌',(d*.434,.192,.25),(.054,.036,.022),skin,(0,-d*.38,0))
 for j in range(4):
  tube('指',[(d*.45,.17+j*.015,.25,.009),(d*(.485+.008*sin(j)),.17+j*.015,.267,.008),(d*.497,.17+j*.015,.295+j*.004,.006)],skin,10)
 tube('拇指',[(d*.425,.168,.25,.013),(d*.443,.147,.285,.01),(d*.464,.157,.287,.007)],skin)
for ob in list(C.objects):
 ob.location.z=.32+(ob.location.z-.32)*.86;ob.scale.z*=.86
for i in range(12):
 a=i*tau/12
 ball('发卷',(.065*cos(a),.066*sin(a)-.022,.32+.86*(1.035-.32)),(.035,.039,.045+.012*sin(a*4)),hair,(0,.36*sin(a),a))
group('07｜岸线碎岩')
for d in [-1,1]:
 for j in range(45):
  x=d*U(1.8,5.7);y=U(1.7,2.85);r=U(.05,.26)
  rock(x,y,Z(x,y)-r*.23,r*1.4,r,r*.8,stone)
 for j in range(13):
  x=d*U(1.7,3.5);y=U(-1.65,-.9);r=U(.08,.46)
  rock(x,y,Z(x,y)-r*.3,r*1.6,r,r*.9,stone)
for side in [-1,1]:
 for i in range(24):
  x=side*U(.98,5.4);y=U(12.3,14.4);r=U(.08,.47)
  rock(x,y,Z(x,y)-r*.28,r*1.5,r,r*.7,stone)
# Preserve near shore. Stretch the far bank into a long approach to the monumental tree.
def stretch(x,y,z):
 if y<=12:return x,y,z
 t=min(1,(y-12)/3)
 return x*(1+2.55*t),12+min(y-12,3)*12.45+max(0,y-15)*3.55,z*(1+2.0*t)-t*3.35
for v in g.data.vertices:
 x,y,z=v.co
 if y>12:
  t=min(1,(y-12)/3)
  v.co=(x*(1+2.55*t),12+min(y-12,3)*12.45+max(0,y-15)*3.55,z*(1+2*t)-t*3.35*(max(0,(y-12)/3)**2 if y<15 else 1))
for ob in list(s.objects):
 if ob.name.startswith('远壁'):
  if ob.location.y>=40:ob.hide_render=True;ob.hide_viewport=True
  else:
   ob.location.x*=2.55;ob.location.y*=3.16;ob.location.z-=3;ob.scale=(3.1,3.4,2.2)
 if ob.name.startswith('岸石') and ob.location.y>12:
  x,y,z=ob.location;t=min(1,(y-12)/3);ob.location=(x*(1+2.55*t),12+min(y-12,3)*12.45+max(0,y-15)*3.55,z*(1+2*t)-t**3*3.35);ob.scale=(1+2*t,)*3
 if ob.users_collection[0].name.startswith('02'):
  ob.scale=(3.55,3.55,3);ob.location=(ob.location.x*3.55,(ob.location.y-18)*3.55+60,ob.location.z*3-3.35)
  if ob.type=='MESH':
   mod=ob.modifiers.new('枝脉柔化','SUBSURF');mod.levels=0;mod.render_levels=1
group('06｜微尘透视')
b.ops.mesh.primitive_cube_add(location=(0,62,32));mist=link(b.context.object);mist.scale=(105,56,64)
vm=b.data.materials.new('空气透视');vm.use_nodes=True;nt=vm.node_tree;nt.nodes.clear();out=nt.nodes.new('ShaderNodeOutputMaterial');vol=nt.nodes.new('ShaderNodeVolumeScatter');vol.inputs['Density'].default_value=.0023;vol.inputs['Color'].default_value=(.77,.86,1,1);nt.links.new(vol.outputs[0],out.inputs['Volume']);mist.data.materials.append(vm);mist.display_type='WIRE'
# Broken granite ridges, with an open saddle to camera right
group('08｜远谷 · 双层花岗岩')
random.seed(803)
ridge=mat('背光山脊',(.19,.205,.22),.95,.32)
def crag(x,y,width,depth,height):
 rows=[];offset=U(0,6);tilt=U(-.32,.32);lean=U(-.19,.19)
 for j in range(30):
  t=j/29;row=[]
  for i in range(50):
   a=i*tau/50;u=cos(a);v=sin(a)
   fac=(1-.39*t-.54*max(0,(t-.83)/.17)**2)*(1+.18*N(u*3+offset,v*3,t*2)+.13*N(u*6,v*6,t*4)+.056*sin(a*16+2*t))
   xx=x+width*(tilt*t+copysign(abs(u)**.7,u)*fac)
   yy=y+depth*(lean*t+copysign(abs(v)**.7,v)*fac)
   zz=-8+(height+8)*t+width*(.32*u+.18*N(xx*.21,yy*.21,offset))
   row.append((xx,yy,zz))
  rows.append(row)
 rings('折断岩柱',rows,ridge,True)
for y,centers in [(207,[(-135,93),(-85,84),(-55,40),(-29,70),(0,83),(36,45),(60,29),(95,93),(138,110)]),(142,[(-94,78),(-70,62),(-47,24),(-30,15),(-8,43),(15,37),(30,17),(55,14),(77,62),(103,68)])]:
 for x,h in centers:
  for k in range(4):
   crag(x+U(-11,11),y+U(-8,8),U(9,22),U(8,15),h*U(.57,1.06))
group('09｜远谷 · 空气透视')
def haze(n,y,depth,density):
 b.ops.mesh.primitive_cube_add(location=(0,y,50));o=link(b.context.object);o.name=n;o.scale=(210,depth,105);o.display_type='WIRE'
 m=vm.copy();m.name=n;node=next(a for a in m.node_tree.nodes if a.type=='VOLUME_SCATTER');node.inputs['Density'].default_value=density;node.inputs['Color'].default_value=(.55,.76,1,1);node.inputs['Anisotropy'].default_value=.25;o.data.materials.append(m)
haze('山谷冷雾',162,69,.0065)
# Relief follows trunk and root grain
nt=wood.node_tree
tex=next(a for a in nt.nodes if a.type=='TEX_NOISE');tex.inputs['Scale'].default_value=3.8
coord=next(a for a in nt.nodes if a.type=='TEX_COORD')
stretch=nt.nodes.new('ShaderNodeVectorMath');stretch.operation='MULTIPLY';stretch.inputs[1].default_value=(2.8,2.8,.72)
nt.links.new(coord.outputs['Object'],stretch.inputs[0]);nt.links.new(stretch.outputs[0],tex.inputs['Vector'])
tex.inputs['Distortion'].default_value=.34
bump=next(a for a in nt.nodes if a.type=='BUMP');bump.inputs['Distance'].default_value=.24;bump.inputs['Strength'].default_value=.73
# Finer secondary forks on the low boughs, maintaining original anchor locations
group('02B｜侧枝剪影')
for branch in paths[:4]:
 for i in range(2,len(branch)-1):
  p=branch[i];a=atan2(p[1],p[0])+U(-.9,.9)
  twig(p,a,U(1.6,3.9),p[-1]*.41,2)
for o in C.objects:
 o.scale=(3.55,3.55,3);o.location=(o.location.x*3.55,(o.location.y-18)*3.55+60,o.location.z*3-3.35)
group('00｜构图与光照')
b.ops.object.camera_add(location=(0,-4.8,1.07),rotation=(pi/2,0,0));cam=link(b.context.object);cam.name='主镜头 · 湖畔';s.camera=cam;cam.data.lens=24.6;cam.data.shift_y=.051;cam.data.clip_end=450
b.ops.object.light_add(type='SUN',location=(8,2,12));sun=link(b.context.object);sun.rotation_euler=V((-.78,-1.26,-1.18)).to_track_quat('-Z','Y').to_euler();sun.data.energy=6.8;sun.data.angle=.055;sun.data.color=(1,.98,.94)
b.ops.object.light_add(type='AREA',location=(-4,5,8));l=link(b.context.object);l.data.energy=630;l.data.shape='DISK';l.data.size=6;l.rotation_euler=V((4,-5,-7)).to_track_quat('-Z','Y').to_euler()
b.ops.object.light_add(type='AREA',location=(-27,38,37));fill=link(b.context.object);fill.name='左前方 · 树干柔光';fill.data.energy=4800;fill.data.shape='DISK';fill.data.size=18;fill.rotation_euler=V((26,23,-23)).to_track_quat('-Z','Y').to_euler()
s.world=b.data.worlds.new('天空');s.world.use_nodes=True;bg=next(x for x in s.world.node_tree.nodes if x.type=='BACKGROUND');bg.inputs[0].default_value=(.36,.59,.97,1);bg.inputs[1].default_value=.56
nt=s.world.node_tree
lightpath=nt.nodes.new('ShaderNodeLightPath');add=nt.nodes.new('ShaderNodeMath');add.operation='MULTIPLY_ADD';add.inputs[1].default_value=1.45;add.inputs[2].default_value=.37;nt.links.new(lightpath.outputs[0],add.inputs[0]);nt.links.new(add.outputs[0],bg.inputs[1])
s.render.engine='CYCLES';s.cycles.samples=64 if final else 9;s.cycles.use_denoising=True;s.cycles.max_bounces=4
try:
 p=b.context.preferences.addons['cycles'].preferences;p.compute_device_type='OPTIX';p.get_devices()
 for dev in p.devices:dev.use=dev.type=='OPTIX'
 if any(dev.use for dev in p.devices):s.cycles.device='GPU'
except Exception as e:print(e)
s.render.resolution_x=2944;s.render.resolution_y=1648;s.render.resolution_percentage=100 if final else 38
s.view_settings.look='AgX - Medium High Contrast'
s.render.filepath=str(R/'渲染对照'/('湖畔_白模_v002.png' if final else '远谷试拍.png'))
for area in b.context.screen.areas:
 if area.type=='VIEW_3D':area.spaces.active.region_3d.view_perspective='CAMERA';area.spaces.active.overlay.show_overlays=False
b.context.view_layer.update()
for obj in b.context.selected_objects:obj.select_set(False)
cam.select_set(True);b.context.view_layer.objects.active=cam
s['场景说明']='V002 | 固定主相机。08 远山、09 远雾、06 近雾可独立关闭。19 为临时上身。'
if final:b.ops.wm.save_as_mainfile(filepath=str(R/'场景总装'/'湖畔_白模_v002.blend'))
b.ops.render.render(write_still=True)
