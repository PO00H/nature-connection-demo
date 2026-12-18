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
earth=mat('干土石膏',(.225,.216,.199),.9,.07)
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
   a=tau*j/K;h=i/(len(L)-1);k=a+seed+h*.32+.115*sin(9*h+seed)+.055*cos(19*h-a*3)
   dr=1+(.055*sin(5*k)+.047*sin(9*k+h*6)+.027*cos(16*k)+.022*sin(23*k-i*.21)+.097*N(2*cos(a),2*sin(a),h*9+seed) if m==wood else fold*(sin(8*a+4*sin(5*h))+sin(14*a-13*h)*.42+.8*sin(33*h+4*a)))
   pt=c+r*dr*(axis*cos(a)+v*sin(a))
   if m==wood and K>=24:
    pt+=min(r,.9)*(.38*N(*(pt*.57))+.16*N(*(pt*1.42))+.086*N(*(pt*3.7)))*(axis*cos(a)+v*sin(a))
   row.append(tuple(pt))
  rows.append(row)
 return rings(n,rows,m)
def N(x,y,z=0):return noise.noise(V((x,y,z)),noise_basis='PERLIN_ORIGINAL')
def Z(x,y):
 a=abs(x);t=min(1,max(0,(y-1)/6))
 z=.025*sin(x*3+y*2)*min(1,hypot(x,y))-.013*y
 if y>0:
  D=hypot((x+.46*sin(1.53*y))/9.4,(y-6.25+.39*sin(x*1.42)+.13*sin(4*x))/4.98)
  z=min(z+.12*t,max(-1.72,(D-1)*1.88-.35))
 z+=max(0,y-10)*.041-max(0,y-31)*.012-max(0,y-63)*.095
 z+=t*(max(0,a-3.4-.13*y)*.176+max(0,a-5.4-.25*y)*.11)
 z+=min(1,hypot(x,y)*.95)*((.021+.36*t)*N(x*.35,y*.43)+(.012+.12*t)*N(x*1.9,y*1.58)+.013*N(x*6,y*6))
 z+=min(1,max(0,(y-11)/7))*(.75*N(x*.14,y*.16)+.14*sin(y*1.9+x*.36))
 return z
group('01｜干地 · 湖床 · 生长分区')
X=[i*.08+.000007*i**3 for i in range(-190,191)]
Y=[-4+i*.065+.000012*max(0,i-174)**3 for i in range(367)]
nx=len(X);ny=len(Y);verts=[(x,y,Z(x,y)) for y in Y for x in X]

g=mesh('NC_01_Ground_A',verts,[(a,a+1,a+1+nx,a+nx) for a in range(nx*(ny-1)) if a%nx!=nx-1],earth)
for name,test in [('禁种_坐台',lambda x,y,z:hypot(x,y)<1.1),('草花_两岸',lambda x,y,z:z>-.28 and abs(x)>1.2 and y<15),('荷叶_浅水',lambda x,y,z:-.92<z<-.35 and abs(x)>2)]:
 g.vertex_groups.new(name=name).add([i for i,p in enumerate(verts) if test(*p)],1,'REPLACE')
group('03｜独立水位预览 · 可关闭')
water=mat('水位 · 银灰',(.085,.112,.119),.17,.018)
b.ops.mesh.primitive_plane_add(size=2,location=(0,7,-.35));o=link(b.context.object);o.scale=(11,6.95,1);o.name='NC_03_Lake_Level';o.data.materials.append(water)
wt=water.node_tree
wn=next(a for a in wt.nodes if a.type=='TEX_NOISE');wn.inputs['Scale'].default_value=5.8;wn.inputs['Detail'].default_value=2.9
wq=next(a for a in wt.nodes if a.type=='TEX_COORD')
ws=wt.nodes.new('ShaderNodeVectorMath');ws.operation='MULTIPLY';ws.inputs[1].default_value=(.74,2.2,1)
wt.links.new(wq.outputs['Object'],ws.inputs[0]);wt.links.new(ws.outputs[0],wn.inputs[0])
wn.inputs['Distortion'].default_value=.21
wb=next(a for a in wt.nodes if a.type=='BUMP');wb.inputs['Strength'].default_value=.63
group('05｜叠岩与卵石')
def block(x,y,z,w,d,h,material,angle=0,tilt=0):
 K=23 if w>.45 else 10;rows=[];phase=U(-3,3)
 for j,(t,fac) in enumerate([(-1,.67),(-.84,.94),(-.52,.99),(-.19,1),(.28,.91),(.55,.88),(.78,.79),(.91,.61),(1,.31),(1.02,.03)]):
  row=[]
  for i in range(K):
   a=tau*i/K;dx,dy=cos(a),sin(a)
   k=fac*(1+.24*N(dx*1.4+phase,dy*1.8,t*.45)+.083*N(dx*4+phase,dy*3,t*2)+.078*N(dx*6,dy*7,t*5))
   u=copysign(abs(dx)**.56,dx)*k+.13*t;v=copysign(abs(dy)**.6,dy)*k
   zz=h*(t+.1*v+.12*N(u*3+phase,v*3,t)+.046*N(u*7,v*5,t*7))+tilt*u*w
   row.append((x+w*u*cos(angle)-d*v*sin(angle),y+w*u*sin(angle)+d*v*cos(angle),z+zz))
  rows.append(row)
 return rings('沉积岩',rows,material)
random.seed(209)
for x,y,r,h in [(-6.5,8,1.7,1.23),(-8.8,9.6,2.32,1.49),(-5.6,10.5,1.62,.9),(4.78,11.85,1.51,1.15),(6.35,12,1.7,.82),(10.3,16,3.1,1.67),(-13,20,4,1.9),(14,23,5.4,3.85),(-17,29,5,2.8),(-11,31,4.2,1.61),(12,39,5,2.3),(22,44,6.1,4.3)]:
 z=Z(x,y)-.16;rot=U(-.5,.5)
 block(x,y,z,r,r*.65,h,stone,rot,U(-.32,.32))
 for i in range(9):
  a=U(0,tau);xx=x+r*cos(a);yy=y+r*sin(a)*.69;siz=r*U(.13,.58)
  block(xx,yy,Z(xx,yy)-.09,siz,siz*.67,siz*U(.45,1),stone,rot,U(-.3,.3))
for i in range(95):
 y=U(11.5,42);x=random.choice([-1,1])*U(1.5,11);w=U(.13,.86)
 block(x,y,Z(x,y)-.12,w,w*.51,w*U(.21,.58),stone,.08,.11)
for i in range(92):
 x=random.choice([-1,1])*U(.85,5.7);y=U(.77,2.7);r=U(.013,.107)
 block(x,y,Z(x,y)-r*.15,r,r*.55,r*.44,stone,U(-.5,.5),.03)
block(-1.59,.96,Z(-1.59,.96),.47,.22,.079,stone,.12,.02)

group('02｜古树 · 根颈与主枝')
# Reference landmarks in a 1200px compositional frame, with independent depths in metres.
def point(x,z,r,y=60):
 d=(y+4.8)/820
 return ((x-600)*d,y,1.07+(397-z)*d,r*d)
def limb(n,seq):
 P=[point(*p) for p in seq]
 tube(n,P,wood,64,11)
 return P
random.seed(1744)
core=limb('NC_02_Elder_Core',[(585,420,115),(593,373,94),(573,344,80),(587,297,73),(614,262,62),(620,230,55),(585,197,46),(592,155,39),(587,108,34),(562,81,30),(528,68,20),(513,22,16),(478,-24,13),(508,-97,9),(445,-190,6),(392,-290,1)])
B=[]
B.append(limb('左低枝 · 先坠后抬',[(578,255,38),(527,222,28,59),(480,186,23,58),(441,187,19,58),(397,208,15,57),(361,225,15,56),(301,220,10,55),(240,204,12,54),(208,208,10,53),(173,222,12,52),(93,222,9,51),(25,236,6,52),(-64,196,3,53),(-140,178,1,51)]))
B.append(limb('左高枝 · 回折',[(606,289,50),(560,246,45),(518,216,39),(494,173,33),(452,149,26,62),(405,147,19,64),(368,130,17,66),(331,75,16,67),(290,43,13,68),(239,46,8,68),(194,16,9,68),(152,3,6,69),(99,10,5,69),(70,38,4,68),(-62,54,1,66)]))
B.append(limb('右侧长枝 · 迎光',[(593,316,42),(640,296,39,59),(679,271,29,58),(718,256,25,58),(746,225,22,57),(812,202,19,56),(845,204,19,54),(883,214,17,52),(906,190,16,52),(915,154,17,51),(947,123,15,51),(1020,114,12,52),(1083,93,9,53),(1144,57,8,54),(1245,39,4,56),(1350,-13,1,55)]))
B.append(limb('右侧低枝 · 短叉',[(682,271,23,58),(723,261,17,58),(758,248,13,60),(819,246,10,64),(857,269,7,66),(894,250,5,68),(949,258,3,70),(996,227,1,71)]))
B.append(limb('右内枝 · 折角',[(555,287,46,59),(608,247,41,58),(644,205,32,58),(650,164,20,57),(682,132,17,57),(710,132,14,56),(737,161,12,56),(764,147,10,57),(785,113,8,57),(816,148,6,59),(860,154,5,60),(903,127,2,60)]))
B.append(limb('偏冠 · 天窗',[(606,237,40),(633,188,33,61),(628,139,23,63),(640,107,21,64),(661,57,17,65),(665,18,12,65),(707,17,10,66),(750,-15,7,65),(761,-109,4,62),(827,-227,.6,61)]))
B.append(limb('左前短枝',[(504,189,20),(471,164,18,57),(449,143,15,55),(431,82,12,55),(404,66,10,55),(381,85,8,54),(377,114,6,54),(349,132,5,53),(326,163,1,52)]))
B.append(limb('向后分杈',[(589,214,32),(557,179,19,64),(531,116,13,68),(500,97,14,72),(482,52,11,76),(414,0,7,79),(378,-90,4,84),(366,-145,1,96)]))
limb('断茬',[(635,288,18,58),(661,243,15,56),(678,218,11,55),(689,215,9,55)])
limb('前绕根 · 横贯',[(644,257,18,60),(612,268,25,59),(549,275,26,57),(513,301,21,55),(541,317,15,53),(617,329,16,53),(668,353,18,52),(708,391,12,50),(785,410,2,49)])
limb('侧根 · 左岸',[(565,296,26,58),(542,348,25,55),(501,369,19,54),(428,381,16,53),(373,366,12,51),(325,377,10,51),(266,411,1,50)])
limb('侧根 · 右岸',[(631,293,32),(660,326,27,59),(684,367,20,56),(742,373,16,54),(791,388,9,52),(842,415,1,53)])
for i in range(14):
 a=i*tau/14;P=[]
 for j,(rad,z,r) in enumerate([(3,14,2.55),(5,8,2.2),(7,4.6,1.65),(10,2.2,1.35),(13,1.45,.84),(18,.48,.33),(23,-1,.08)]):
  t=a+.081*z+U(-.13,.13);P.append((rad*cos(t)-.9,60+rad*sin(t)*.74,z+U(-.49,.49),r*U(.7,1.25)))
 tube('板根',P,wood,39,7)
limb('前侧干筋',[(569,308,15,57),(540,252,14,56),(499,206,12,56),(484,152,9,58),(454,138,6,61),(421,138,1,63)])
limb('右侧绞枝',[(569,272,18,57),(609,232,19,55),(632,189,11,55),(631,156,8,56),(646,128,5,59),(641,105,2,63)])
group('02B｜生长枝与芽点')
def branch(p,a,dist,r,depth,tilt):
 P=[(*p,r)];q=V(p)
 for j in range(5):
  a+=U(-.81,.81);tilt+=U(-.55,.55)
  d=V((cos(a),sin(a),tilt)).normalized()*dist*U(.12,.31);q+=d
  P.append((*q,r*[.85,.61,.49,.21,.035][j]))
 tube('末枝' if depth==0 else '生长枝',P,wood,9 if depth==0 else 16,3)
 marker=anchor('ANC_02_Bud',q);marker.rotation_euler=d.to_track_quat('Z','Y').to_euler()
 if depth:
  for j in random.sample([1,2,3,4],random.choice([2,3])):
   branch(P[j][:3],a+random.choice([-1,1])*U(.6,1.5),dist*U(.36,.74),P[j][-1]*.68,depth-1,tilt+U(-.85,.6))
for P in B+[core]:
 for i in range(3,len(P)-1):
  p=P[i]
  if U(0,1)<.34:continue
  branch(p[:3],(pi if p[0]<0 else 0)+U(-1.6,1.6),U(3.4,9),min(p[3]*.46,.71),2 if i%3 else 3,U(-.52,1.55))
# Fine trailing rootlets, sparse clusters
for P,j in [(B[0],4),(B[1],4),(B[2],3),(B[2],8),(B[3],3),(B[5],4)]:
 for i in range(5):
  x,y,z,r=P[j];h=U(1.3,6)
  tube('垂须',[(x+.36*sin(k*.73+i)+.2*i,y+.19*i-.3,z-h*k/10,.042*(1-k/11)) for k in range(11)],wood,6,2)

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
group('06｜微尘透视')
b.ops.mesh.primitive_cube_add(location=(0,62,32));mist=link(b.context.object);mist.scale=(105,56,64)
vm=b.data.materials.new('空气透视');vm.use_nodes=True;nt=vm.node_tree;nt.nodes.clear();out=nt.nodes.new('ShaderNodeOutputMaterial');vol=nt.nodes.new('ShaderNodeVolumeScatter');vol.inputs['Density'].default_value=.0036;vol.inputs['Color'].default_value=(.59,.77,1,1);nt.links.new(vol.outputs[0],out.inputs['Volume']);mist.data.materials.append(vm);mist.display_type='WIRE'
group('08｜断层山脊 · 远谷')
random.seed(779)
ridge=mat('背光山脊',(.145,.163,.198),.94,.45)
for x,y,w,h in [(-52,76,17,47),(60,81,18,53),(-44,108,12,11),(-67,121,20,42),(48,120,17,14),(73,115,19,48),(-55,150,25,40),(-14,161,19,39),(19,167,19,19),(74,170,21,19),(-110,185,40,105),(133,198,42,110),(-60,213,45,98),(11,232,62,83),(92,220,46,88)]:
 for i in range(5):
  xx=x+U(-w*.72,w*.72);yy=y+U(-w*.48,w*.48);ww=w*U(.38,.9);height=h*U(.58,1.12)
  tilt=U(-.62,.62);angle=U(-.52,.52)
  for j in range(4):
   z=height*(j*.235+U(.01,.15));r=ww*(1.3-.16*j)
   block(xx+tilt*z*.41,yy,z,r,r*.72,height*U(.22,.36),ridge,angle,tilt*.93)

group('09｜远谷 · 空气透视')
def haze(n,y,depth,density):
 b.ops.mesh.primitive_cube_add(location=(0,y,50));o=link(b.context.object);o.name=n;o.scale=(210,depth,105);o.display_type='WIRE'
 m=vm.copy();m.name=n;node=next(a for a in m.node_tree.nodes if a.type=='VOLUME_SCATTER');node.inputs['Density'].default_value=density;node.inputs['Color'].default_value=(.31,.58,1,1);node.inputs['Anisotropy'].default_value=.25;o.data.materials.append(m)
haze('山谷冷雾',162,69,.0067)
# Relief follows trunk and root grain
nt=wood.node_tree
tex=next(a for a in nt.nodes if a.type=='TEX_NOISE');tex.inputs['Scale'].default_value=3.8
coord=next(a for a in nt.nodes if a.type=='TEX_COORD')
stretch=nt.nodes.new('ShaderNodeVectorMath');stretch.operation='MULTIPLY';stretch.inputs[1].default_value=(2.8,2.8,.72)
nt.links.new(coord.outputs['Object'],stretch.inputs[0]);nt.links.new(stretch.outputs[0],tex.inputs['Vector'])
tex.inputs['Distortion'].default_value=.34
bump=next(a for a in nt.nodes if a.type=='BUMP');bump.inputs['Distance'].default_value=.24;bump.inputs['Strength'].default_value=.73
# All botanical studies are independent of the dormant substrate.
random.seed(731)
grass=mat('银草 · 暗',(.18,.19,.169))
tip=mat('草尖 · 亮',(.356,.373,.328))
reeds=mat('枯茎',(.102,.094,.08))
pad=mat('荷叶 · 灰绿',(.174,.224,.197),.41)
white=mat('细花',(.99,.98,.92))
bs=next(a for a in white.node_tree.nodes if a.type=='BSDF_PRINCIPLED');bs.inputs['Emission Color'].default_value=(1,.96,.91,1);bs.inputs['Emission Strength'].default_value=.49
dark=mat('灌丛 · 深灰',(.132,.152,.136))
def flush(n,m):
 if verts2:mesh(n,verts2,faces,m)
 verts2.clear();faces.clear()
verts2=[];faces=[]
def strip(p,d,h,w,bend,mode=0):
 x,y,z=p;dx=cos(d);dy=sin(d);k=len(verts2)
 for i in range(5):
  t=i/4;f=bend*t*t;u=w*(sin(pi*t)**.6+.015 if mode else (1-t**1.7)+.02)
  verts2.extend([(x+dx*f-dy*u*a,y+dy*f+dx*u*a,z+h*t+abs(u)*.25*a) for a in [-1,1]])
  if i:faces.append((k,k+1,k+3,k+2));k+=2
def petals(x,y,z,r):
 for j in range(8):
  a=tau*j/8;strip((x,y,z),a,r*U(.31,1.06),r*.25,r,1)
def leaf(x,y,z,r,slant):
 k=len(verts2);verts2.append((x,y,z));seed=U(0,tau)
 for i in range(43):
  a=seed+i*.147;f=r*(1+.07*sin(5*a+seed)+.035*sin(7*a))
  verts2.append((x+cos(a)*f,y+sin(a)*f,z+r*(.14+.052*cos(6*a)+slant*cos(a))))
  if i:faces.append((k,k+i,k+i+1))
group('10｜近岸 · 低草与星花')
for m,count in [(grass,14200),(tip,7600)]:
 for i in range(count):
  x=U(-3.65,3.65);y=U(-1.76,1.57);z=Z(x,y)
  if z<-.21 or (abs(x)<.56 and -.26<y<.5):continue
  a=U(-.12,.79)+N(x,y)*1.17
  h=U(.038,.12)*(.95+.28*sin(4*x+y*7))*min(1,hypot(x,y)*1.25)
  for j in range(4):
   strip((x+U(-.04,.04),y+U(-.04,.04),z-.023),a+U(-.91,.91),h*U(.69,1.29),U(.005,.015),h*U(.81,2.57))
 flush('风向草坪',m)
flowers=[]
for i in range(64):
 x=random.choice([-1,1])*U(.66,3.95);y=U(-.32,1.28);z=Z(x,y)
 if z<-.17:continue
 for j in range(random.choice([1,2,4])):
  xx=x+U(-.1,.1);yy=y+U(-.1,.1);zz=Z(xx,yy);h=U(.093,.202)
  strip((xx,yy,zz-.012),0,h,.002,.02);flowers.append((xx+.02,yy,zz+h-.012,U(.012,.034)))
flush('花梗',grass)
for p in flowers:petals(*p)
flush('零星白花',white)
group('11｜水际 · 芦苇与荷叶')
heads=[]
for side in [-1,1]:
 for i in range(64):
  x=side*U(3.03,5.82);y=U(.86,2.77);z=max(Z(x,y),-.45);a=U(0,tau);h=U(.38,1.94);r=U(.07,.52)
  strip((x,y,z-.06),a,h,.014,r)
  if i%4==1:tube('苇茎',[(x+r*t*t*cos(a),y+r*t*t*sin(a),z-.06+h*t,.009) for t in [0,.32,.66,1]],reeds,7,3)
  if i%4==1:heads.append((x+r*cos(a),y+r*sin(a),z+h-.06,a))
  for j in range(4):strip((x,y,z-.06),a+j,h*U(.28,.79),.017,r*1.3)
flush('岸边苇丛',reeds)
for x,y,z,a in heads:
 tube('蒲棒',[(x-.026*cos(a),y-.026*sin(a),z-.05,.011),(x,y,z,.025),(x+.06*cos(a),y+.06*sin(a),z+.15,.018),(x+.07*cos(a),y+.07*sin(a),z+.19,.001)],reeds,8,3)
buds=[];spots=[]
for i in range(85):
 x=random.choice([-1,1])*U(.85,7.76);y=U(1.36,10.5)
 if abs(x)<1.74 and y<7:continue
 for j in range(6):
  xx=x+U(-.48,.48);yy=y+U(-.47,.47);r=U(.064,.221)
  if Z(xx,yy)>-.373 or any((xx-lx)**2+(yy-ly)**2<(.92*(r+lr))**2 for lx,ly,lr in spots):continue
  spots.append((xx,yy,r))
  z=-.331+U(.0,.07)
  leaf(xx,yy,z,r,U(-.25,.26));strip((xx,yy,-.45),0,z+.45,.009,.004)
  if j==0:buds.append((xx,yy,z))
flush('水面浮叶',pad)
for x,y,z in buds:
 petals(x,y,z+.031,.054)
flush('水花',white)
group('12｜远岸 · 地被与花坡')
for m in [grass,tip]:
 for i in range(7100):
  x=U(-14,14);y=U(7,28);z=Z(x,y)
  if z<-.37:continue
  h=U(.08,.36)*(.9+.29*sin(x*1.1+y))
  for j in range(5):strip((x+U(-.11,.11),y+U(-.1,.1),z-.075),U(-2,3),h*U(.65,1.25),U(.014,.049),h*.51)
 flush('远岸草坡',m)
for i in range(27):
 x=random.choice([-1,1])*U(3,13);y=U(10.7,24)
 for j in range(14):
  xx=x+U(-1,1);yy=y+U(-.39,.39);petals(xx,yy,Z(xx,yy)+.21,.048)
flush('远岸花带',white)
random.seed(117)
group('13｜岸边灌木 · 细枝与簇叶')
for x,y,h in [(-12,16,3.5),(-10.2,14,2.9),(-14,23,5.6),(10.6,19,5.75),(15,25,6),(7.2,14,3.38),(-7.2,27,2.86),(6.8,32,5.47),(-17,49,8.14),(19,44,6)]:
 z=Z(x,y)-.27
 for j in range(5):
  a=U(0,tau);H=h*U(.46,1.26);dx=cos(a)*H*.46;dy=sin(a)*H*.46
  tube('细干',[(x,y,z,.024*h),(x+dx*.3,y+dy*.3,z+H*.48,.011*h),(x+dx*.82,y+dy*.86,z+H*.73,.01*h),(x+dx,y+dy,z+H,.003*h)],reeds,8,4)
  for k in range(96):
   r=U(.017,.066)*h;t=U(0,tau);rad=U(0,.22)*h
   strip((x+dx+rad*cos(t),y+dy+rad*sin(t),z+H+U(-.125,.096)*h),t,U(-.76,1.3)*r,r*.41,r*1.35,1)
flush('灌木叶丛',dark)

group('14｜树梢叶团 · 可隐藏的疏冠预览')
random.seed(78)
for anc in list(b.data.objects):
 if not anc.name.startswith('ANC_02_Bud'):continue
 x,y,z=anc.location
 px=x*820/(y+4.8)+600;py=397-(z-1.07)*820/(y+4.8)
 if py>220 or (py>80 and abs(px-600)<311) or U(0,1)<.64:continue
 R0=U(1.4,4.92)
 for j in range(250):
  a=U(0,tau);u=U(-1,1);rad=R0*sqrt(U(.015,1));rr=U(.27,.74)
  strip((x+rad*cos(a),y+rad*sin(a),z+u*(R0-rad*.54)*.69),U(0,tau),U(-.3,.32),rr*.48,rr,1)
flush('末枝 · 疏叶群',dark)
group('15｜近景 · 荷叶与水边小花')
for x,y in [(-2.49,-1.11),(-2.28,-1.02),(-2.55,-.92),(3.51,-.88),(-3.14,.06)]:
 z=Z(x,y)
 leaf(x,y,z+.113,U(.15,.31),U(.14,.47))
flush('前景大叶',pad)
for x,y in [(-1.8,.32),(-1.57,.26),(1.6,.45),(1.85,.72),(.87,.18),(-2.14,.6)]:
 for i in range(14):
  xx=x+U(-.26,.26);yy=y+U(-.2,.2);z=Z(xx,yy)
  strip((xx,yy,z-.01),0,.166,.003,.03)
  flowers.append((xx+.03,yy,z+.156,U(.028,.049)))
flush('近景花茎',grass)
for p in flowers[-84:]:petals(*p)
flush('近岸花朵',white)
random.seed(117)
group('16｜光影 · 镜外树隙')
# Light blockers outside the main field of view, shadow-only.
for z,cx,cy,r,amount in [(7,0,0,4.2,54),(21,0,17,17,65),(82,-5,62,43,72)]:
 for j in range(amount):
  x=U(-r,r);y=U(-r*.61,r*.61)
  if hypot(x-.23*r,y-.13*r)<r*.23:continue
  for k in range(13):
   ax=cx+x+z*.92/1.73+U(-r*.12,r*.12);ay=cy+y+z*1.26/1.73+U(-r*.1,r*.1)
   q=U(.012,.089)*r;ix=len(verts2)
   verts2.extend([(ax+q*cos(i*tau/6),ay+q*.79*sin(i*tau/6),z) for i in range(6)]);faces.append(tuple(range(ix,ix+6)))
 o=mesh('树隙投影',verts2,faces,dark,False);o.visible_camera=False;o.visible_glossy=False;o.visible_diffuse=False;o.display_type='WIRE'
 verts2.clear();faces.clear()
# Multiscale value breakup on plaster, preserving neutral clay base
for m,size,lo,hi in [(wood,.76,.49,1.06),(stone,1.2,.43,.97),(ridge,.24,.26,.89),(earth,2.2,.43,.93),(water,5,.54,1.04)]:
 nt=m.node_tree;bs=next(a for a in nt.nodes if a.type=='BSDF_PRINCIPLED');q=nt.nodes.new('ShaderNodeTexCoord');tex=nt.nodes.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=size;tex.inputs['Detail'].default_value=7;tex.inputs['Roughness'].default_value=.69
 rr=nt.nodes.new('ShaderNodeValToRGB');c=bs.inputs[0].default_value[:3]
 for el,f,pos in zip(rr.color_ramp.elements,[lo,hi],[.362,.623]):el.color=(*[a*f for a in c],1);el.position=pos
 nt.links.new(q.outputs['Object'],tex.inputs[0]);nt.links.new(tex.outputs['Fac'],rr.inputs[0]);nt.links.new(rr.outputs[0],bs.inputs[0])
group('17｜近岸 · 探入镜头的细枝')
random.seed(235)
for side in [-1,1]:
 for i in range(3):
  y=U(.19,.99);x=side*(y+4.8)*U(.641,.78);z=Z(x,y)
  h=U(2.24,3.95);P=[(x,y,z-.1,.023)]
  for j in range(6):
   dx=-side*(.118+U(-.1,.102));x+=dx;y+=U(-.12,.11)
   P.append((x,y,z+(j+1)*h/6,.019*(1-j*.154)))
  tube('近景弯茎',P,reeds,9,4)
  for j in [2,4,5,6]:
   px,py,pz,_=P[j];a=U(0,tau);r=U(.14,.46);dx=cos(a)*r;dy=sin(a)*r
   tube('细叉',[(px,py,pz,.009),(px+dx*.53,py+dy*.53,pz+.13,.006),(px+dx,py+dy,pz+.2,.002)],reeds,6,3)
   for k in range(11):
    t=U(-1,1)
    strip((px+dx+U(-.065,.065),py+dy+U(-.064,.064),pz+.2+t*.085),U(0,tau),U(-.149,.103),.029,U(.04,.12),1)
flush('细枝叶',dark)
group('18｜局部 · 零落叶片')
for j in range(160):
 y=U(4,47);x=U(-.69,.69)*(y+4.8)
 z=U(1.2,1.07+.47*(y+4.8))
 if abs(x)<(y+4.8)*.145 and z<7:continue
 size=min(.5,U(.029,.165)*(y+4.8)**.53)
 a=U(0,tau);tilt=U(-.95,1.21);roll=U(0,tau)
 fwd=V((cos(a)*cos(tilt),sin(a)*cos(tilt),sin(tilt)))
 side=V((-sin(a),cos(a),0));side=side*cos(roll)+fwd.cross(side)*sin(roll)
 up=fwd.cross(side);start=len(verts2)
 for k in range(12):
  t=k/11;w=(sin(pi*t)**.85)*.21*(1.12-.41*t)+.001
  mid=V((x,y,z))+size*(t*fwd+up*(sin(pi*t)*.123)+side*(.07*t*t))
  for j in [-1,-.08,0,.08,1]:
   verts2.append(tuple(mid+size*w*(side*j+up*(.34*abs(j)-.115*(j==0)+.35*j*sin(t*4)))))
  if k:
   for i in range(4):
    idx=start+(k-1)*5+i;faces.append((idx,idx+1,idx+6,idx+5))
flush('空中叶 · 演示位置',dark)
group('00｜构图与光照')
b.ops.object.camera_add(location=(0,-4.8,1.07),rotation=(pi/2,0,0));cam=link(b.context.object);cam.name='主镜头 · 湖畔';s.camera=cam;cam.data.lens=24.6;cam.data.shift_y=.051;cam.data.clip_end=450
b.ops.object.light_add(type='SUN',location=(8,2,12));sun=link(b.context.object);sun.rotation_euler=V((-.92,-1.26,-1.73)).to_track_quat('-Z','Y').to_euler();sun.data.energy=9.6;sun.data.angle=.025;sun.data.color=(1,.98,.94)
b.ops.object.light_add(type='AREA',location=(-4,5,8));l=link(b.context.object);l.data.energy=1800;l.data.shape='DISK';l.data.size=6;l.rotation_euler=V((4,-5,-7)).to_track_quat('-Z','Y').to_euler()
b.ops.object.light_add(type='AREA',location=(-27,38,37));fill=link(b.context.object);fill.name='左前方 · 树干柔光';fill.data.energy=6450;fill.data.shape='DISK';fill.data.size=18;fill.rotation_euler=V((26,23,-23)).to_track_quat('-Z','Y').to_euler()
s.world=b.data.worlds.new('天空');s.world.use_nodes=True;bg=next(x for x in s.world.node_tree.nodes if x.type=='BACKGROUND');bg.inputs[0].default_value=(.265,.48,.89,1);bg.inputs[1].default_value=.56
nt=s.world.node_tree
lightpath=nt.nodes.new('ShaderNodeLightPath');add=nt.nodes.new('ShaderNodeMath');add.operation='MULTIPLY_ADD';add.inputs[1].default_value=.65;add.inputs[2].default_value=.278;nt.links.new(lightpath.outputs[0],add.inputs[0]);nt.links.new(add.outputs[0],bg.inputs[1])
s.render.engine='CYCLES';s.cycles.samples=96 if final else 12;s.cycles.use_denoising=True;s.cycles.max_bounces=4
try:
 p=b.context.preferences.addons['cycles'].preferences;p.compute_device_type='OPTIX';p.get_devices()
 for dev in p.devices:dev.use=dev.type=='OPTIX'
 if any(dev.use for dev in p.devices):s.cycles.device='GPU'
except Exception as e:print(e)
s.render.use_persistent_data=False
s.render.resolution_x=2944;s.render.resolution_y=1648;s.render.resolution_percentage=100 if final else 38
s.view_settings.look='AgX - Medium High Contrast'
s.render.filepath=str(R/'渲染对照'/('湖畔_白模_v003.png' if final else '湖畔_构图检验_v003.png'))
for area in b.context.screen.areas:
 if area.type=='VIEW_3D':area.spaces.active.region_3d.view_perspective='CAMERA';area.spaces.active.overlay.show_overlays=False
b.context.view_layer.update()
for obj in b.context.selected_objects:obj.select_set(False)
cam.select_set(True);b.context.view_layer.objects.active=cam
s['场景说明']='V003 | 10–15、17、18 植被预览均可关闭。16 树隙投影。19 上身占位。06 和 09 为双层雾。'
if final:b.context.preferences.filepaths.save_version=0;b.ops.wm.save_as_mainfile(compress=True,filepath=str(R/'场景总装'/'湖畔_白模_v003.blend'))
b.ops.render.render(write_still=True)
