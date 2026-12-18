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
   a=tau*j/K;h=i/(len(L)-1);tw=(1.88*h+.29*sin(7*h+seed)+.085*sin(14*h)) if m==wood and K>=24 else 0;k=a+seed+tw+h*.32+.115*sin(9*h+seed)+.055*cos(19*h-a*3)
   dr=1+(.055*sin(5*k)+.047*sin(9*k+h*6)+.027*cos(16*k)+.022*sin(23*k-i*.21)+.097*N(2*cos(a),2*sin(a),h*9+seed) if m==wood else fold*(sin(8*a+4*sin(5*h))+sin(14*a-13*h)*.42+.8*sin(33*h+4*a)))
   if m==wood and K>=24:dr+=.114*cos(3*k+seed)+.081*sin(2*k+5*h)-.086*max(0,cos(7*k-4*h))**6
   pt=c+r*dr*(axis*cos(a)+v*sin(a))
   if m==wood and K>=24:
    flute=.55+.45*N(c.x*.37,c.z*.42,7*cos(a))
    cycle=a+tw+.16*sin(9*h+seed)+.025*sin(25*h+3*a)+.038*N(4*cos(a),4*sin(a),h*14)
    groove=max(0,cos(39*cycle+2.3*sin(7*a+5*h)))**3
    pt+=min(r,2.75)*flute*(.055*sin(17*cycle)+.047*sin(24*cycle+1.4*sin(11*a))-.088*groove)*(axis*cos(a)+v*sin(a))
    pt+=min(r,.9)*( .64*N(*(pt*.57))+ .32*N(*(pt*1.42))+.17*N(*(pt*3.7))+.031*sin(a*31+4*sin(h*10+a)))*(axis*cos(a)+v*sin(a))
   row.append(tuple(pt))
  rows.append(row)
 o=rings(n,rows,m)
 if m==wood and K>=24:
  attr=o.data.attributes.new('GrainAxis','FLOAT_VECTOR','POINT');data=[];dist=0;avg=sum(max(q.w,0) for q in L)/len(L)
  for i,q in enumerate(L):
   if i:dist+=(q.xyz-L[i-1].xyz).length
   for j in range(K):
    h=i/(len(L)-1);t=tau*j/K+1.88*h+.29*sin(7*h+seed)+.085*sin(14*h)+.083*sin(dist*.38+seed)+.027*N(j/K,dist,seed);R0=avg*.68+.32*q.w
    data.extend([R0*cos(t),R0*sin(t),.147*dist+seed])
  attr.data.foreach_set('vector',data)
  from array import array
  uv=o.data.uv_layers.new(name='BarkFlow');uvs=array('f');du=max(1,round(tau*avg/4.6));dist=0
  for ii in range(len(L)-1):
   end=dist+(L[ii+1].xyz-L[ii].xyz).length
   def phase(ii):
    h=ii/(len(L)-1);return (1.88*h+.29*sin(7*h+seed)+.085*sin(14*h))/tau
   a0=phase(ii);a1=phase(ii+1)
   for j in range(K):
    u0=(j/K+a0)*du;u1=(j/K+a1)*du
    uvs.extend((u0,dist/6,u0+du/K,dist/6,u1+du/K,end/6,u1,end/6))
   dist=end
  uvs.extend([0.]*4*K);uv.data.foreach_set('uv',uvs)
 return o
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
 tube(n,P,wood,168,22)
 return P
random.seed(1744)
core=limb('NC_02_Elder_Core',[(585,420,115),(593,373,94),(558,344,81,59),(580,304,70,59),(625,266,66,60),(611,229,58,61),(566,197,49,60),(581,150,44,59),(579,108,33,62),(562,81,30),(528,68,20),(513,22,16),(478,-24,13),(508,-97,9),(445,-190,6),(392,-290,1)])
B=[]
B.append(limb('左低枝 · 先坠后抬',[(578,255,38),(527,222,28,59),(480,186,23,58),(441,187,19,58),(397,208,15,57),(351,228,17,56),(303,221,13,55),(240,204,12,54),(208,208,10,53),(173,222,12,52),(93,222,9,51),(25,236,6,52),(-64,196,3,53),(-140,178,1,51)]))
B.append(limb('左高枝 · 回折',[(606,289,50),(560,246,45),(518,216,39),(494,173,33),(452,149,26,62),(405,147,19,64),(368,130,17,66),(331,75,16,67),(290,43,13,68),(239,46,8,68),(194,16,9,68),(152,3,6,69),(99,10,5,69),(70,38,4,68),(-62,54,1,66)]))
B.append(limb('右侧长枝 · 迎光',[(593,316,42),(640,296,39,59),(679,271,29,58),(718,256,25,58),(747,218,26,57),(806,198,23,56),(840,213,20,54),(885,216,20,52),(906,190,16,52),(915,154,17,51),(947,123,15,51),(1020,114,12,52),(1083,93,9,53),(1144,57,8,54),(1245,39,4,56),(1350,-13,1,55)]))
B.append(limb('右侧低枝 · 短叉',[(682,271,23,58),(723,261,17,58),(758,248,13,60),(819,246,10,64),(857,269,7,66),(894,250,5,68),(949,258,3,70),(996,227,1,71)]))
B.append(limb('右内枝 · 折角',[(555,287,46,59),(608,247,41,58),(644,205,32,58),(650,164,20,57),(682,132,17,57),(709,137,17,56),(735,173,13,55),(768,147,12,57),(781,107,10,57),(819,137,8,59),(860,154,5,60),(903,127,2,60)]))
B.append(limb('偏冠 · 天窗',[(606,237,40),(633,188,33,61),(628,139,23,63),(640,107,21,64),(661,57,17,65),(665,18,12,65),(707,17,10,66),(750,-15,7,65),(761,-109,4,62),(827,-227,.6,61)]))
B.append(limb('左前短枝',[(504,189,20),(471,164,18,57),(449,143,15,55),(431,82,12,55),(404,66,10,55),(381,85,8,54),(377,114,6,54),(349,132,5,53),(326,163,1,52)]))
B.append(limb('向后分杈',[(589,214,32),(557,179,19,64),(531,116,13,68),(500,97,14,72),(482,52,11,76),(414,0,7,79),(378,-90,4,84),(366,-145,1,96)]))
limb('断茬',[(635,288,18,58),(661,243,15,56),(678,218,11,55),(689,215,9,55)])
limb('前绕根 · 横贯',[(644,257,18,60),(612,268,25,59),(549,275,26,57),(503,299,23,54),(541,317,20,51),(617,329,22,50),(674,351,20,52),(708,391,12,50),(785,410,2,49)])
limb('侧根 · 左岸',[(565,296,26,58),(542,348,25,55),(501,369,19,54),(428,381,16,53),(373,366,12,51),(325,377,10,51),(266,411,1,50)])
limb('侧根 · 右岸',[(631,293,32),(660,326,27,59),(684,367,20,56),(742,373,16,54),(791,388,9,52),(842,415,1,53)])
for i in range(14):
 a=i*tau/14;P=[]
 for j,(rad,z,r) in enumerate([(3,14,2.55),(5,8,2.2),(7,4.6,1.65),(10,2.2,1.35),(13,1.45,.84),(18,.48,.33),(23,-1,.08)]):
  t=a+.081*z+U(-.13,.13);P.append((rad*cos(t)-.9,60+rad*sin(t)*.74,z+U(-.49,.49),r*U(.7,1.25)))
 tube('板根',P,wood,39,7)
limb('前侧干筋',[(569,308,15,57),(540,252,14,56),(499,206,12,56),(484,152,9,58),(454,138,6,61),(421,138,1,63)])
limb('右侧绞枝',[(569,272,18,57),(609,232,19,55),(632,189,11,55),(631,156,8,56),(646,128,5,59),(641,105,2,63)])
keepstate=random.getstate()
limb('斜生扭筋',[(531,356,9,53),(567,314,18,54),(619,285,22,54),(641,257,20,55),(622,234,17,55),(575,216,12,54),(532,178,8,57),(506,168,2,61)])
limb('裂枝卷边',[(567,281,8,54),(587,247,14,54),(568,208,18,55),(555,187,12,56),(574,155,9,56),(589,96,4,58)])
limb('横枝翻卷',[(685,270,11,56),(741,241,12,54),(770,209,10,54),(816,189,8,56),(842,202,3,55)])
random.setstate(keepstate)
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
vm=b.data.materials.new('空气透视');vm.use_nodes=True;nt=vm.node_tree;nt.nodes.clear();out=nt.nodes.new('ShaderNodeOutputMaterial');vol=nt.nodes.new('ShaderNodeVolumeScatter');vol.inputs['Density'].default_value=.0036;vol.inputs['Color'].default_value=(.35,.64,1,1);nt.links.new(vol.outputs[0],out.inputs['Volume']);mist.data.materials.append(vm);mist.display_type='WIRE'
group('08｜断层山脊 · 远谷')
random.seed(779)
ridge=mat('背光山脊',(.145,.163,.198),.94,.45)
for x,y,w,h in [(-52,76,17,47),(60,81,18,53),(-44,108,12,14),(-67,121,20,42),(48,120,17,21),(73,115,19,48),(-55,150,25,40),(-14,161,19,39),(19,167,19,19),(74,170,21,19),(-110,185,40,105),(133,198,42,110),(-60,213,45,98),(11,232,62,83),(92,220,46,88)]:
 for i in range(5):
  xx=x+U(-w*.72,w*.72);yy=y+U(-w*.48,w*.48);ww=w*U(.38,.9);height=h*U(.58,1.12)
  tilt=U(-.62,.62);angle=U(-.52,.52)
  for j in range(4):
   z=height*(j*.235+U(.01,.15));r=ww*(1.3-.16*j)
   block(xx+tilt*z*.41,yy,z,r,r*.72,height*U(.22,.36),ridge,angle,tilt*.93)

group('09｜远谷 · 空气透视')
def haze(n,y,depth,density):
 b.ops.mesh.primitive_cube_add(location=(0,y,50));o=link(b.context.object);o.name=n;o.scale=(210,depth,105);o.display_type='WIRE'
 m=vm.copy();m.name=n;node=next(a for a in m.node_tree.nodes if a.type=='VOLUME_SCATTER');node.inputs['Density'].default_value=density;node.inputs['Color'].default_value=(.23,.48,.89,1);node.inputs['Anisotropy'].default_value=.25;o.data.materials.append(m)
haze('山谷冷雾',162,69,.0067)
# Relief follows trunk and root grain
random.seed(731)
grass=mat('银草 · 暗',(.18,.19,.169))
tip=mat('草尖 · 亮',(.356,.373,.328))
reeds=mat('枯茎',(.102,.094,.08))
pad=mat('荷叶 · 灰绿',(.174,.224,.197),.41)
white=mat('细花',(.99,.98,.92))
bs=next(a for a in white.node_tree.nodes if a.type=='BSDF_PRINCIPLED');bs.inputs['Emission Color'].default_value=(1,.96,.91,1);bs.inputs['Emission Strength'].default_value=.29
dark=mat('灌丛 · 深灰',(.132,.152,.136))
def flush(n,m):
 if verts2:mesh(n,verts2,faces,m)
 verts2.clear();faces.clear()
# Shader helpers. Inputs and palette are scene-linear.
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
def cover(base,kind):
 # Upper faces and damp root collars accumulate irregular velvet patches.
 up=zcoord(geo.outputs['Normal']);mottle=tex(q,.52 if kind else .225,6,.52);grain=tex(q,11 if kind else 4,4)
 heightz=zcoord(geo.outputs['Position'])
 slope=add(mul(up,.27 if kind else .18),mul(mottle,.84))
 if not kind:slope=add(slope,mul(calc('MAXIMUM',0,add(1,mul(heightz,-.044))),.229))
 slope=add(slope,mul(grain,.16))
 mask=grad(slope,[(.55 if kind else .697,(0,0,0)),(.64 if kind else .751,(1,1,1))])
 moss=grad(add(mul(grain,.46),mul(mottle,.54)),[(.22,(.006,.013,.003)),(.49,(.026,.059,.014)),(.73,(.222,.287,.044))])
 ctrl=node('Value');ctrl.label='苔藓覆盖 0–1';ctrl.name='MossCover';ctrl.outputs[0].default_value=1
 f=mul(mask,ctrl.outputs[0]);return mix(f,base,moss),f
begin(wood);wood.name='古树｜纵向木理 · 裂隙 · 根部苔衣'
axis=node('Attribute');axis.attribute_name='GrainAxis';v=axis.outputs['Vector']
# Curvilinear coordinates follow each branch, including horizontal boughs.
long=tex(v,2.55,7,.43);lines=tex(v,9.6,5,.37)
cracks=grad(long,[(.31,(.077,.058,.036)),(.403,(.185,.143,.094)),(.454,(.418,.349,.266)),(.576,(.665,.625,.521)),(.71,(.77,.687,.53))])
bark=mix(.44,cracks,grad(lines,[(.3,(.079,.045,.021)),(.67,(1,.95,.85))]),'MULTIPLY')
bark=mix(.48,bark,grad(tex(q,.48),[(.28,(.32,.288,.213)),(.73,(1,.97,.94))]),'MULTIPLY')
scar=grad(long,[(.36,(.17,.16,.14)),(.398,(.36,.32,.28)),(.429,(1,1,1)),(.515,(.95,.94,.93)),(.533,(.58,.56,.52)),(.546,(1,1,1))])
bark=mix(.58,bark,grad(tex(q,.63,6,.73),[(.34,(.064,.058,.041)),(.57,(.388,.376,.314)),(.69,(.85,.81,.69))]))
bark=mix(.55,bark,scar,'MULTIPLY')
def willow(name):
 im=node('TexImage');im.image=b.data.images.load(str(R/'素材_v006'/(name+'.jpg')),check_existing=True)
 if name!='Diffuse':im.image.colorspace_settings.name='Non-Color'
 im.image.pack();return im.outputs[0]
albedo=willow('Diffuse');relief=willow('Displacement');roughMap=willow('Rough')
silver=grad(albedo,[(.012,(.042,.038,.026)),(.041,(.228,.205,.167)),(.079,(.523,.492,.398)),(.145,(.795,.762,.669)),(.256,(.84,.798,.684))])
bark=mix(.76,bark,silver)
bark,mf=cover(bark,False)
h=height(long,.39,.17);h=height(lines,.34,.041,h);h=height(relief,.72,.195,h);height(add(tex(q,21,3),mul(mf,3)),.32,.048,h);wire(add(.31,mul(roughMap,.62)),bs.inputs['Roughness']);finish(bark,.83)
for m in [stone,ridge]:
 begin(m)
 n=tex(vmul(q,(1,1,1.88)),1.5 if m==stone else .19,7,.27)
 base=grad(n,[(.28,(.032,.027,.021)),(.48,(.13,.117,.102)),(.57,(.23,.214,.194)),(.74,(.44,.407,.33))])
 if m==stone:base,f=cover(base,True)
 else:base=vmul(base,(.47,.51,.58))
 h=height(n,.8,.18 if m==stone else .98);height(tex(q,28 if m==stone else 4),.53,.067,h);finish(base)
begin(earth);earth.name='林地｜湿土与草甸'
broad=tex(q,.48,5,.26);mud=grad(broad,[(.27,(.021,.012,.005)),(.61,(.14,.07,.022))])
turf=grad(broad,[(.24,(.019,.044,.006)),(.51,(.041,.087,.011)),(.72,(.146,.173,.033))])
mask=grad(add(zcoord(geo.outputs['Position']),.41),[(.06,(0,0,0)),(.28,(1,1,1))])
ctrl=node('Value');ctrl.name='TurfCover';ctrl.label='草地底色 0–1';ctrl.outputs[0].default_value=1
height(tex(q,27),.57,.044);finish(mix(mul(mask,ctrl.outputs[0]),mud,turf))
begin(water);water.name='浅湖｜青碧波纹'
ripple=tex(vmul(q,(.39,3.92,1)),4.2,3,.34)
h=height(ripple,.56,.024);height(tex(vmul(q,(1,3,1)),16,2),.19,.009,h)
bs.inputs['IOR'].default_value=1.333
wc=grad(tex(q,.47),[(.22,(.004,.014,.01)),(.48,(.009,.041,.023)),(.75,(.046,.139,.062))])
wire(wc,bs.inputs['Emission Color']);bs.inputs['Emission Strength'].default_value=.15;finish(wc,.094)
red=mat('朱砂叶',(.46,.04,.006));berry=mat('野花｜绯红',(.73,.027,.007));amber=mat('风中金叶',(.6,.245,.017))
for m,lo,hi,sc,trans in [
(grass,(.018,.04,.005),(.126,.22,.038),3,.32),(tip,(.025,.069,.009),(.249,.331,.071),5,.4),
(reeds,(.03,.009,.003),(.222,.106,.03),4,.16),(pad,(.007,.045,.008),(.199,.442,.064),5,.35),
(dark,(.005,.017,.003),(.063,.162,.018),2,.31),(red,(.114,.003,.001),(.73,.08,.009),2,.35),
(linen,(.72,.58,.391),(.826,.691,.474),33,.04),(hair,(.012,.006,.004),(.047,.019,.009),29,0),
(skin,(.35,.152,.078),(.579,.302,.15),6,0)]:
 begin(m);nc=tex(q,sc,4);c=grad(nc,[(.305,lo),(.64,hi)])
 if m==linen:height(tex(q,260,2),.19,.00057)
 if m==pad:height(tex(q,26),.16,.003)
 finish(c,.53 if m in [dark,pad] else .78,trans)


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
  a=U(-.16,.68)+N(x,y)*1.27
  h=U(.04,.133)*(.88+.16*sin(4*x+y*7)+.4*N(x*2.1,y*2.7))*min(1,hypot(x,y)*1.25)
  for j in range(4):
   strip((x+U(-.04,.04),y+U(-.04,.04),z-.023),a+U(-.92,.92),h*U(.69,1.29),U(.006,.017),h*U(.92,2.24))
 flush('风向草坪',m)
flowers=[]
for i in range(64):
 x=random.choice([-1,1])*U(.66,3.95);y=U(-.32,1.28);z=Z(x,y)
 if z<-.17:continue
 for j in range(random.choice([1,2,4])):
  xx=x+U(-.1,.1);yy=y+U(-.1,.1);zz=Z(xx,yy);h=U(.093,.202)
  strip((xx,yy,zz-.012),0,h,.002,.02);flowers.append((xx+.02,yy,zz+h-.012,U(.016,.039)))
flush('花梗',grass)
for p in flowers:petals(*p)
flush('零星白花',white)
group('11｜水际 · 芦苇与荷叶')
heads=[]
for side in [-1,1]:
 for i in range(25 if side<0 else 11):
  x,y=random.choice([(-3.2,1.16),(-4.2,1.87),(-4.11,1.76)] if side<0 else [(3.25,1.01),(4.62,1.94)]);x+=U(-.46,.48);y+=U(-.26,.26)
  z=max(Z(x,y),-.47);a=U(0,tau);h=U(.21,1.26);r=U(.11,.45)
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
group('12｜远岸 · 草甸至根盘')
random.seed(483)
for m,base in [(grass,24500),(tip,12600)]:
 for i in range(base):
  y=U(8,26) if i<base*.66 else U(26,61);x=U(-1,1)*(8.2+y*.288);z=Z(x,y)
  if z<-.37 or (y>49 and abs(x)<4):continue
  patch=N(x*.76,y*.4)+.51*N(x*.33,y*.8)
  if U(0,1)>(.76 if m==grass else .57)+patch*.74:continue
  r=.048+.0034*y;h=U(.062,.165)*(1+patch*.58)*(1+y*.015);angle=N(.14*x,.28*y)*2
  for j in range(5):
   xx=x+U(-r,r);yy=y+U(-r,r)
   strip((xx,yy,Z(xx,yy)-.035),angle+U(-1.6,1.6),h*U(.76,1.31),r*U(.102,.24),h*U(.33,1.36))
 flush('依坡草丛',m)
for m in [white,berry]:
 for i in range(29):
  x=random.choice([-1,1])*U(2.2,11);y=U(10.5,25)
  for j in range(random.randint(4,26)):
   xx=x+U(-1.3,1.3);yy=y+U(-.45,.45);petals(xx,yy,Z(xx,yy)+.214,U(.026,.063))
 flush('岸边花田',m)

# Leaves attach in alternating pairs on divided twigs, with a folded midrib.
def blade(origin,vec,width,arch,roll):
 f=vec.normalized();lat=f.cross(V((0,0,1))).normalized();up=lat.cross(f)
 lat=lat*cos(roll)+up*sin(roll);up=lat.cross(f);idx=len(verts2)
 for i in range(7):
  t=i/6;w=width*(.01+sin(pi*t)**.8)*(1.2-.47*t)
  mid=origin+vec*t+up*(arch*sin(pi*t))+lat*(.13*width*sin(t*5))
  for u in [-1,0,1]:verts2.append(tuple(mid+lat*(w*u)+up*(w*(abs(u)*.34+.28*u*sin(pi*t)))))
  if i:
   for j in [0,1]:
    h=idx+3*(i-1)+j;faces.append((h,h+1,h+4,h+3))
def spray(start,end,L,quantity):
 v=end-start;a=atan2(v.y,v.x)
 for j in range(quantity):
  t=(j+U(.1,.9))/quantity;direction=a+(-1)**j*U(.49,1.86)
  l=L*U(.5,1.2)*(1-.43*t)
  blade(start+t*v,V((l*cos(direction),l*sin(direction),U(-.75,.48)*l)),l*U(.18,.38),l*U(.12,.38),U(-1.1,1.1))
def scrub(x,y,H,n,lean,m,leafsize):
 z=Z(x,y)-.05
 for j in range(n):
  a=U(0,tau);h=H*(1 if j==0 else U(.28,.88));dx=h*(lean+cos(a)*U(.02,.4));dy=h*sin(a)*U(.08,.44)
  p=[V((x+dx*t**1.22+sin(7*t)*h*.042+.028*h*sin(17*t),y+dy*t,z+h*t)) for t in [0,.2,.5,.735,.85,1]]
  tube('林下枝条',[(*v,h*w) for v,w in zip(p,[.008,.006,.005,.004,.002,.0008])],reeds,7,3)
  for k in range(2,6):
   if U(0,1)<.115:continue
   phi=a+k*2.38;dist=h*U(.133,.32)*(1.37-.14*k)
   start=p[k];end=start+V((cos(phi),sin(phi),U(.25,.97)))*dist
   tube('叶柄细枝',[(*start,.0037*h),(*end,.0007*h)],reeds,5,1)
   spray(start,end,leafsize,random.randint(9,17))
   for l in range(random.randint(1,4)):
    u=start.lerp(end,U(.28,.96));v=u+V((cos(phi+l*2),sin(phi+l*2),U(-.3,.8)))*dist*.42
    tube('叶柄',[(*u,.0018*h),(*v,.0004*h)],reeds,4,1)
    spray(u,v,leafsize*.83,random.randint(7,14))
 flush('簇生叶片',m)
group('13｜坡岸 · 林缘与红叶')
random.seed(221)
for x,y,h,n,l in [(-11.5,14,3.42,3,-.1),(-9.5,18,2.2,4,-.25),(-15,26,5.4,5,.12),(12,20,3.85,4,-.055),(16,26,5.8,6,-.14),(10,15,1.6,2,.33)]:
 scrub(x,y,h,n,l,red,.096*h)
for x,y,h,n,l in [(-8.3,14,1.3,5,.13),(-7,20,.74,3,-.15),(-7.6,34,3.1,2,.12),(5.9,26,2.27,2,-.2),(8.6,24,1.35,3,.19),(8.7,19,4.65,2,.13),(17,28,6.4,5,.16),(-18,42,6,7,.1)]:
 scrub(x,y,h,n,l,dark,.063*h)

group('14｜树梢叶团 · 可隐藏的疏冠预览')
random.seed(78)
for anc in list(b.data.objects):
 if not anc.name.startswith('ANC_02_Bud'):continue
 x,y,z=anc.location
 px=x*820/(y+4.8)+600;py=397-(z-1.07)*820/(y+4.8)
 if py>220 or (py>80 and abs(px-600)<311) or U(0,1)<.48:continue
 R0=U(1.7,5.3)
 for j in range(465):
  a=U(0,tau);u=U(-1,1);rad=R0*sqrt(U(.015,1));rr=U(.21,.63)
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
group('17｜近岸 · 疏密与探枝')
random.seed(337)
scrub(-3.49,.41,2.78,1,.29,dark,.215)
scrub(-2.91,.52,.86,3,.32,red,.1)
scrub(-2.22,1.12,1.48,2,.119,reeds,.088)
scrub(3.62,.92,2.64,2,-.242,dark,.164)
scrub(3.23,.54,1.09,2,-.175,dark,.105)
scrub(2.99,1.66,.74,2,-.21,red,.08)
for x,y,h in [(-2.31,.94,.32),(-1.95,1,.18),(-3.4,-.31,.58),(2.12,.4,.29),(1.78,.7,.2),(2.42,.63,.49),(3.61,.11,.55)]:
 for j in range(28):
  a=U(0,tau);sx=x+U(-.16,.16);sy=y+U(-.19,.19);r=h*U(.45,1)
  blade(V((sx,sy,Z(sx,sy))),V((cos(a)*r,sin(a)*r,r*U(.19,.81))),r*.133,r*.29,U(-.52,.52))
flush('低矮阔叶',pad)

# Dry seed clusters mixed with irregular folded leaf sprays
random.seed(560)
for xx,yy,h,dx in [(-3.35,.43,3.21,1.69),(-2.06,1.27,1.77,.37),(3.23,.31,2.89,-.83)]:
 p=V((xx,yy,Z(xx,yy)))
 for j in range(1,10):
  t=j/9
  end=V((xx+dx*t+.075*sin(t*9),yy+.3*t+.08*cos(t*17),Z(xx,yy)+h*t))
  tube('交错枝',[(*p,.019*(1-.71*t)),(*end,.017*(1-.72*t))],reeds,8,2)
  if j in [3,5,7,8,9]:
   for k in range(1 if j<7 else 3):
    sub=end+V((U(-.31,.36),U(-.15,.21),U(.08,.39)))
    tube('细枝分叉',[(*end,.006),(*sub,.002)],reeds,6,3)
    spray(end,sub,.11,random.randint(3,8))
    for f in range(3):
     base=sub.lerp(end,U(.01,.7))
     bud=base+V((U(-.12,.11),U(-.12,.11),U(-.16,.1)))
     tube('干花序柄',[(*base,.0035),(*bud,.0013)],reeds,5,1)
     for l in range(4):
      a=tau*l/4;blade(bud,V((.038*cos(a),.038*sin(a),U(-.08,-.03))),.019,.014,U(-1.2,1.2))
  p=end
 flush('晚季褐叶',reeds if xx<0 else dark)
# scattered low clumps, tiny flowers and runners on the flooded edge
for cx,cy,r in [(-1.5,.88,.41),(1.1,.71,.21),(.55,1.4,.12),(2.1,1.1,.6),(-.93,1.14,.11),(-2.1,-.6,.27)]:
 for j in range(45):
  x=cx+U(-r,r);y=cy+U(-r*.55,r*.55);z=Z(x,y)
  a=U(0,tau);size=U(.043,.17)
  blade(V((x,y,z)),V((cos(a)*size,sin(a)*size,size*U(.62,1.14))),.24*size,.25*size,U(-1.1,1.1))
flush('浅岸叶簇',pad)
for cx,cy in [(-1.17,-.54),(-2.16,-1.22),(.28,-1.05),(1.7,-.62),(2.2,-.17)]:
 for j in range(25):
  x=cx+U(-.25,.25);y=cy+U(-.12,.12)
  petals(x,y,Z(x,y)+U(.063,.11),U(.009,.022))
flush('草坪细花',berry)
# Small moss hummocks and hanging aerial roots
group('20｜根苔与垂须')
for seq,idx in [(B[0],4),(B[0],6),(B[1],3),(B[2],5),(B[4],4),(B[5],4)]:
 x,y,z,r=seq[idx]
 for j in range(10):
  h=U(1.2,5.6);off=U(-1.25,1.25)
  tube('细须',[(x+off+.16*sin(k*.74+j),y-.34*j/10+.22*cos(k*.59+j),z-h*k/10,.04*(1-.083*k)) for k in range(11)],reeds,5,2)
  for k in range(14):
   t=U(.12,.84)
   blade(V((x+off+.16*sin(t*7.4+j),y-.34*j/10+.22*cos(t*5.9+j),z-h*t)),V((U(-.19,.19),.054,U(-.32,-.09))),.063,.054,.72)
flush('垂蔓小叶',dark)
group('18｜局部 · 零落叶片')
for j in range(247):
 y=U(3,47);x=U(-.69,.69)*(y+4.8)
 z=U(1.2,1.07+.47*(y+4.8))
 if abs(x)<(y+4.8)*.145 and z<7:continue
 size=min(.5,U(.035,.19)*(y+4.8)**.53)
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
for o in list(C.objects):
 o.data.materials.append(amber);o.data.materials.append(red)
 for j in range(0,len(o.data.polygons),44):
  idx=random.choice([0,0,0,1,1,2])
  for k in range(j,min(j+44,len(o.data.polygons))):o.data.polygons[k].material_index=idx
group('12B｜坡脚短草 · 连片地被')
random.seed(2027)
for m,n in [(grass,36000),(tip,16500)]:
 for i in range(n):
  if i<n*.36:
   y=U(4.8,16);x=U(.48,.77)*(y+4.8)*random.choice([1,1,-1])
  else:
   y=U(10.65,53);x=U(-1,1)*(.42*(y+4.8))
  z=Z(x,y);mask=N(x*.45,y*.41)+.45*N(x*1.03,y*.88)
  if z<-.29 or z>4.35 or mask<-.56:continue
  h=U(.062,.138)*(1+.018*y)*(1+.45*mask)
  for k in range(4):
   a=k*1.67+mask*2
   xx=x+.28*h*cos(a);yy=y+.28*h*sin(a)
   strip((xx,yy,Z(xx,yy)-.016),a,h*U(.62,1.2),h*U(.068,.164),h*U(.47,1.22))
 flush('矮草地被',m)
group('17B｜枝节 · 过渡叶丛')
random.seed(192)
for obj in list(b.data.collections['17｜近岸 · 疏密与探枝'].objects):
 if not obj.name.startswith(('林下枝条','交错枝')):continue
 vs=obj.data.vertices
 for j in range(3):
  v=V(vs[int(len(vs)*U(.34,.91))].co)
  if v.z<.2 or (v.x<0 and v.z<1.32) or (v.x>0 and U(0,1)<.46):continue
  w=v+V((U(-.21,.22),U(-.24,.21),U(.1,.37)))
  tube('新生侧枝',[(*v,.005),(*w,.001)],reeds,5,1)
  spray(v,w,U(.081,.14),random.randint(5,11))
  if j==2:
   end=w+V((.074,.057,-.19));spray(w,end,.11,7)
flush('嫩叶分枝',dark)
for i in range(242):
 x=random.choice([-1,1])*U(1.1,4.4);y=U(.45,1.48);z=Z(x,y)
 if z<-.24:continue
 a=U(0,tau);size=U(.052,.112)
 blade(V((x,y,z)),V((cos(a)*size,sin(a)*size,size*U(.71,1.31))),size*.22,size*.4,.21)
flush('草缝新叶',tip)
group('21｜微尘 · 逆光亮点')
random.seed(2318)
dust=mat('浮尘',(.85,.76,.48))
bs=next(a for a in dust.node_tree.nodes if a.type=='BSDF_PRINCIPLED')
bs.inputs['Emission Color'].default_value=(1,.9,.68,1);bs.inputs['Emission Strength'].default_value=1.3
for j in range(340):
 y=U(2.1,48);x=U(-.71,.71)*(y+4.8);z=U(.3,.44*y+1.7);r=(y+4.8)*U(.000247,.00089)
 if abs(x)<.123*(y+4.8) and z<2:continue
 i=len(verts2);verts2.extend([(x-r,y,z),(x,y,z+r*.58),(x+r,y,z),(x,y,z-r*.58)]);faces.append((i,i+1,i+2,i+3))
flush('亮尘',dust)
group('22｜古树 · 迎光叶缘与浓荫')
random.seed(454)
for X,Y,D,Rc in [(45,4,43,104),(185,2,57,53),(384,54,56,43),(465,13,61,44),(653,35,54,60),(743,0,61,65),(881,58,56,68),(1085,15,44,147),(1184,166,53,70),(904,220,58,40),(340,127,58,23)]:
 x,y,z,r=point(X,Y,Rc,D)
 for j in range(24):
  a=U(0,tau);d=r*U(.12,.88);q0=V((x+d*cos(a),y+U(-.4,.4)*r,z+.64*d*sin(a)));size=r*U(.2,.53)
  for i in range(225):
   a=U(0,tau);f=U(-1,1);l=size*U(.42,1);rad=l*sqrt(1-f*f);w=U(.13,.42)*min(1,size)
   p=q0+V((cos(a)*rad,sin(a)*rad,f*l*.73))
   strip(p,U(0,tau),U(-.68,.76)*w,w*.52,w*1.68,1)
flush('层叠树冠 · 外缘碎叶',dark)
group('23｜水岸蕨丛 · 羽状复叶')
for x,y,h,n in [(-2.75,-.34,.57,12),(-2.34,-.45,.32,7),(-1.63,.75,.21,6),(2.65,-.12,.58,12),(2.21,.05,.43,9),(1.84,.08,.25,5),(3.43,.8,.69,9),(-3.2,.74,.86,9)]:
 for j in range(n):
  a=j*2.4;L=h*U(.58,1.19);v=V((cos(a),sin(a),0));lat=V((-sin(a),cos(a),0));up=V((0,0,1));p=V((x,y,Z(x,y)-.014));lift=U(.11,.94)
  def frond(t):return p+L*(v*t*(.68+.28*t)+up*(lift*t+.35*sin(t*pi))+.065*lat*sin(6*t))
  tube('羽轴',[(*frond(t/10),.007*L*(1.05-t/10)) for t in range(11)],grass,5,1)
  for k in range(3,20):
   for side in [-1,1]:
    t=(k+.26*side)/20;w=L*.205*sin(pi*t)**.7*U(.77,1.12)
    blade(frond(t),(lat*side+v*(.29+t*.56)+up*(lift-t))*w,w*.142,w*.19,side*.31)
flush('岸边蕨叶',dark)
group('24｜草甸 · 风向折叶')
for j in range(965):
 x=U(-3.15,3.15);y=U(-1.61,1.07);z=Z(x,y)
 if z<-.17 or hypot(x,y)<.62:continue
 a=N(x,y)*.84+U(-.47,.5);L=U(.071,.224)*(.92+.24*sin(x*4+y*7))
 for i in range(5):
  d=a+U(-.56,.56);l=L*U(.62,1.13)
  blade(V((x+U(-.06,.06),y+U(-.04,.04),z-.015)),V((cos(d)*l,sin(d)*l,l*U(.29,.89))),U(.006,.018),l*.23,U(-1.19,1.22))
flush('逐风折叶',grass)
group('25｜Fab · 近岸草簇')
P=R/'素材_v007'
credits="""Realistic Grass Pack For Games Free! — Nicholas 3D https://www.fab.com/listings/de42da54-9196-4832-870d-577549132888
Fern Bush — docjana https://www.fab.com/listings/3b06215e-c151-496a-b821-72290658cf4a
CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
V007 对两款原作做了缩放、材质调整、组合和实例散布。"""
b.data.texts.new('Fab 植被署名').write(credits)
s['Fab']=credits
from mathutils import Matrix
random.seed(6327)
with b.data.libraries.load(str(next(P.rglob('Grass_For_Games.blend'))),link=False) as (src,dst):dst.objects=sorted(src.objects)
grasses=[]
for ob in dst.objects:
 if ob.type!='MESH':continue
 me=ob.data;me.transform(ob.matrix_basis.to_3x3().to_4x4())
 vs=[v.co.copy() for v in me.vertices]
 bottom=min(v.z for v in vs);top=max(v.z for v in vs)
 base=V(tuple((min(v[i] for v in vs)+max(v[i] for v in vs))/2 for i in range(2))+(bottom,))
 me.transform(Matrix.Scale(1/(top-bottom),4)@Matrix.Translation(-base))
 me.name=ob.name;grasses.append(me)
for m in {me.materials[0] for me in grasses}:
 nt=m.node_tree
 bs1=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
 tex1=bs1.inputs['Base Color'].links[0].from_socket
 mask1=bs1.inputs['Alpha'].links[0].from_socket
 out1=next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL')
 nt.links.new(bs1.outputs[0],out1.inputs['Surface'])
 def tint(tex1,mult):
  c=nt.nodes.new('ShaderNodeMixRGB');c.blend_type='MULTIPLY';c.inputs[0].default_value=1;c.inputs[2].default_value=(*mult,1)
  nt.links.new(tex1,c.inputs[1]);nt.links.new(c.outputs[0],bs1.inputs['Base Color'])
 tint(tex1,(1.16,1.09,.78))
 light=nt.nodes.new('ShaderNodeBsdfTranslucent');nt.links.new(bs1.inputs['Base Color'].links[0].from_socket,light.inputs[0])
 blend=nt.nodes.new('ShaderNodeMixShader');blend.inputs[0].default_value=.37;nt.links.new(bs1.outputs[0],blend.inputs[1]);nt.links.new(light.outputs[0],blend.inputs[2])
 clear=nt.nodes.new('ShaderNodeBsdfTransparent');alphaMix=nt.nodes.new('ShaderNodeMixShader');nt.links.new(clear.outputs[0],alphaMix.inputs[1]);nt.links.new(blend.outputs[0],alphaMix.inputs[2]);nt.links.new(alphaMix.outputs[0],out1.inputs['Surface'])
 cut=nt.nodes.new('ShaderNodeMath');cut.operation='GREATER_THAN';cut.inputs[1].default_value=.55
 nt.links.new(mask1,cut.inputs[0]);nt.links.new(cut.outputs[0],alphaMix.inputs[0]);nt.links.remove(bs1.inputs['Alpha'].links[0]);bs1.inputs['Alpha'].default_value=1
 bs1.inputs['Roughness'].default_value=.62
 for n in nt.nodes:
  if n.type=='NORMAL_MAP':n.inputs['Strength'].default_value=.49
def patchplant(me,x,y,h,spread=1):
 o=b.data.objects.new('Fab_'+me.name,me);C.objects.link(o)
 o.location=(x,y,Z(x,y)-.045*h-.006);o.rotation_euler=(U(-.09,.09),U(-.095,.095),U(0,tau))
 if me in grasses:
  angle=U(-.25,.56)+N(x,y)
  lean=U(.48,.95) if y<2 else U(.15,.51)
  o.rotation_euler=(Euler((0,0,angle)).to_matrix()@Euler((0,lean,U(-pi,pi))).to_matrix()).to_euler()
  o.location.z-=h*.1
 o.scale=(h*spread*U(.84,1.17),h*spread,h)
from mathutils import Euler
for cx,cy,rx,ry,count,H in [(-2.42,.14,.82,.69,76,.22),(-1.31,-.53,.49,.41,45,.135),(-.43,-1.25,.86,.25,62,.122),(.96,-.62,.57,.38,46,.145),(2.05,-.13,.6,.43,83,.209),(3.08,.93,.49,.6,46,.29),(-1.03,.84,.53,.25,28,.147)]:
 for i in range(int(count*.42)):
  a=U(0,tau);d=U(.08,1)**.68;x=cx+cos(a)*rx*d;y=cy+sin(a)*ry*d
  if hypot(x,y)<.74 or Z(x,y)<-.21:continue
  patchplant(random.choice(grasses),x,y,H*(1.08-.46*d)*U(.67,1.18),.89)
saved=random.getstate()
for x,y,h,n in [(-1.73,-.86,.169,22),(-.88,-1.12,.126,12),(.55,-1.25,.147,14),(1.92,-.69,.171,26),(1.16,.47,.134,11)]:
 for k in range(n):
  xx=x+random.gauss(0,.221);yy=y+random.gauss(0,.106)
  if hypot(xx,yy)>.76:patchplant(random.choice(grasses),xx,yy,h*U(.64,1.23),.82)
random.setstate(saved)
group('26｜Fab · 林缘草坡')
for j in range(87):
 cx=U(-12,12);cy=U(11,36);H=U(.18,.42)
 for i in range(random.randint(4,16)):
  x=cx+random.gauss(0,1.02);y=cy+random.gauss(0,.57)
  if Z(x,y)<-.23:continue
  patchplant(random.choice(grasses),x,y,H*U(.61,1.15),1.04)
group('27｜Fab · 岸蕨')
b.ops.object.select_all(action='DESELECT')
b.ops.import_scene.fbx(filepath=str(next(P.rglob('*.fbx'))))
parts=[o for o in b.context.selected_objects if o.type=='MESH']
assert len(parts)==10
b.context.view_layer.objects.active=parts[0];b.ops.object.join()
fern=b.context.object;fm=fern.data;fm.transform(fern.matrix_world)
fm.name='Fern_Bush';low=min(v.co.z for v in fm.vertices);high=max(v.co.z for v in fm.vertices)
fm.transform(Matrix.Scale(1/(high-low),4)@Matrix.Translation((0,0,-low)))
fm.materials.clear();b.data.objects.remove(fern,do_unlink=True)
frmat=mat('docjana｜水岸蕨 · 透光',(.07,.16,.025),.56)
fm.materials.append(frmat)
for f in fm.polygons:f.material_index=0;f.use_smooth=True
begin(frmat);leaftex=node('TexImage');leaftex.image=b.data.images.load(str(next(P.rglob('PM3D_ZSphere_1_TXTR.png'))));leaftex.image.pack()
fc=vmul(leaftex.outputs[0],(2.3,.91,1.25));finish(mix(.13,fc,(.2,.27,.047,1)),.69,.25)
for x,y,h in [(-2.73,-.43,.48),(-2.31,-.22,.29),(-2.58,.32,.49),(-1.78,.66,.18),(-3.04,.73,.74),(1.81,.78,.15),(2.62,-.27,.21),(2.87,-.12,.46),(2.7,.58,.35),(3.5,1.04,.84)]:
 patchplant(fm,x,y,h,1.1)
for x,y,H in [(-7,12,.72),(-6.2,14,.87),(7.61,13,.92),(10,17,1.26),(-11.2,18,1.14),(4.6,12,.45),(-3.5,12,.42),(8,28,1.14),(-13,30,1.42)]:
 for j in range(random.randint(3,8)):
  xx=x+U(-1,1);yy=y+U(-.65,.65)
  if Z(xx,yy)>-.21:patchplant(fm,xx,yy,H*U(.45,1),1.16)
group('00｜构图与光照')
b.ops.object.camera_add(location=(0,-4.8,1.07),rotation=(pi/2,0,0));cam=link(b.context.object);cam.name='主镜头 · 湖畔';s.camera=cam;cam.data.lens=24.6;cam.data.shift_y=.051;cam.data.clip_end=450
b.ops.object.light_add(type='SUN',location=(8,2,12));sun=link(b.context.object);sun.rotation_euler=V((-.92,-1.26,-1.73)).to_track_quat('-Z','Y').to_euler();sun.data.energy=13.6;sun.data.angle=.019;sun.data.color=(1,.923,.81)
b.ops.object.light_add(type='AREA',location=(-4,5,8));l=link(b.context.object);l.data.energy=1010;l.data.shape='DISK';l.data.size=6;l.rotation_euler=V((4,-5,-7)).to_track_quat('-Z','Y').to_euler()
b.ops.object.light_add(type='AREA',location=(-27,38,37));fill=link(b.context.object);fill.name='左前方 · 树干柔光';fill.data.energy=4300;fill.data.shape='DISK';fill.data.size=18;fill.rotation_euler=V((26,23,-23)).to_track_quat('-Z','Y').to_euler()
# Cool particulate haze only beyond the lake, and sun shafts behind the crown
def foglight(obj,rgb,density,power,anis):
 m=obj.data.materials[0];nt=m.node_tree;nt.nodes.clear()
 out=nt.nodes.new('ShaderNodeOutputMaterial');v=nt.nodes.new('ShaderNodeVolumePrincipled')
 v.inputs['Color'].default_value=(*rgb,1);v.inputs['Density'].default_value=density;v.inputs['Anisotropy'].default_value=anis
 v.inputs['Emission Color'].default_value=(.238,.386,.698,1);v.inputs['Emission Strength'].default_value=power
 nt.links.new(v.outputs[0],out.inputs['Volume']);v.location=(-420,0)
mist.location.y=56;mist.scale.y=45
foglight(mist,(.34,.54,.86),.0027,.000038,.37)
hinter=next(iter(b.data.collections['09｜远谷 · 空气透视'].objects))
hinter.location.y=155;hinter.scale.y=86
foglight(hinter,(.082,.235,.63),.006,.00032,.24)
def beam(n,p,goal,r,energy,color,blend=.83):
 b.ops.object.light_add(type='SPOT',location=p);ob=link(b.context.object);ob.name=n;ob.rotation_euler=(V(goal)-V(p)).to_track_quat('-Z','Y').to_euler()
 ob.data.spot_size=r;ob.data.spot_blend=blend;ob.data.shadow_soft_size=.36;ob.data.color=color;ob.data.energy=energy
 return ob
beam('天窗 · 右侧', (37,91,49),(12,63,0),.298,750000,(.58,.78,1))
beam('天窗 · 光隙', (46,94,49),(24,73,0),.107,277000,(.58,.8,1))
beam('天窗 · 左侧', (-9,99,58),(-37,68,0),.28,418000,(.6,.78,1))
beam('银色树皮',(21,46,38),(-2,60,16),.88,7100,(1,.94,.78))
beam('林下散射光',(-14,36,25),(-10,61,19),1.34,5700,(.84,.93,1))
beam('衣褶轮廓',(1.8,2,2.78),(0,0,.66),.54,540,(1,.84,.6))
# Narrow pools of sunlight following the diagonals of the overhead openings.
beam('暖边 · 横枝',(24,65,41),(17,56,14),.81,59000,(1,.91,.76))
beam('树根侧光',(-21,63,21),(-12,50,2),.62,32500,(1,.94,.79))
beam('草坡 · 右岸',(7,11,10),(5.6,13,0),.81,5200,(1,.86,.6))
beam('草坡 · 左岸',(-5.6,15,13),(-7,9,0),.64,7200,(1,.85,.65))
beam('远端 · 林下',(4,30,23),(3.6,23,0),.51,15700,(1,.88,.55))
beam('前沿 · 湖光',(2.8,3,5),(1.9,1,0),1.28,1550,(1,.84,.63))
beam('红叶边缘',(-9,15,10),(-10,14,3.7),1.14,3600,(1,.85,.68))
beam('枝上高光',(10,21,13),(12,19,5),.93,4000,(1,.91,.73))
beam('近岸透光',(-2,2,3),(-2.3,.8,0),.92,285,(1,.88,.67))
beam('后坡轮廓',(8,53,12),(10,48,0),.82,4600,(1,.91,.72))
beam('远崖光斑',(-15,92,60),(-46,118,22),.69,156000,(.85,.92,1))
beam('群峰光斑',(22,85,45),(58,106,14),.82,110000,(.78,.93,1))
beam('左横枝轮廓',(-24,59,34),(-24,56,14),.53,195000,(1,.98,.88))
beam('右横枝轮廓',(20,62,27),(22,55,16),.58,115000,(1,.956,.82))
beam('树心轮廓',(9,66,49),(3,60,23),.55,438000,(1,.94,.86))
beam('右侧岩面',(11,18,13),(8,14,0),.57,11300,(1,.94,.78))
beam('斜光 · 对岸',(-4,22,17),(-1,12,0),.37,10200,(1,.91,.79))
beam('草尖微光',(-2,2.2,3.7),(-.9,-.5,.1),.79,438,(1,.88,.7))
for i,(px,py,depth,offset,cone,power) in enumerate([
 (796,199,56,(3,-2,7),.87,6900),(910,180,52,(4,-2,7),.92,4700),
 (653,164,57,(6,-1,8),.72,6000),(586,120,60,(6,1,10),.78,7900),
 (633,324,54,(8,-3,6),1.03,3640),(262,209,54,(1,-2,6),1.05,6500),
 (362,220,56,(3,-2,6),.87,3800),(455,158,61,(4,-3,6),.78,4600),
 (715,269,58,(5,-3,7),.69,4700),(506,365,56,(-6,-4,7),.86,4000)]):
 target=V(point(px,py,0,depth)[:3])
 beam('枝隙日照 %02d'%i,target+V(offset),target,cone,power,(1,.965,.84),.72)
beam('藤根擦光',(-9,45,12),(-1.8,50,6.3),.82,6540,(1,.935,.78))
beam('树心漫射',(7,36,22),(0,57,16),1.21,10300,(.81,.9,1))
beam('树瘤斑光',(4,49,27),(-2,54,18),.43,3340,(1,.93,.79))
beam('崖顶树隙',(-11,53,25),(-16,57,15),.33,6140,(1,.93,.79))
beam('碎光 · 右主枝',(12,48,24),(14,55,16),.63,4350,(1,.97,.83))
beam('向光尘雾',(18,78,44),(-5,39,2),.097,106000,(.75,.85,1))
s.world=b.data.worlds.new('天空');s.world.use_nodes=True;bg=next(x for x in s.world.node_tree.nodes if x.type=='BACKGROUND');bg.inputs[0].default_value=(.32,.471,.784,1);bg.inputs[1].default_value=.56
nt=s.world.node_tree
lightpath=nt.nodes.new('ShaderNodeLightPath');add=nt.nodes.new('ShaderNodeMath');add.operation='MULTIPLY_ADD';add.inputs[1].default_value=.1;add.inputs[2].default_value=.28;nt.links.new(lightpath.outputs[0],add.inputs[0]);nt.links.new(add.outputs[0],bg.inputs[1])
s.render.engine='CYCLES';s.cycles.samples=128 if final else 18;s.cycles.use_denoising=True;s.cycles.max_bounces=4;s.cycles.transparent_max_bounces=42
try:
 p=b.context.preferences.addons['cycles'].preferences;p.compute_device_type='OPTIX';p.get_devices()
 for dev in p.devices:dev.use=dev.type=='OPTIX'
 if any(dev.use for dev in p.devices):s.cycles.device='GPU'
except Exception as e:print(e)
random.seed(2334)
for j in range(64):
 cx=random.choice([-2.3,2.8,-1.92,1.8,.2])+U(-.94,.94);cy=U(-2,.72)
 if abs(cx)<.81 and cy>-.81:continue
 for k in range(6):
  x=cx+U(-.32,.32)+2.12;y=cy+U(-.21,.21)+2.91;w=U(.042,.198);a=U(0,tau);i=len(verts2)
  verts2.extend([(x+w*cos(t*pi/4)*cos(a)-.53*w*sin(t*pi/4)*sin(a),y+w*cos(t*pi/4)*sin(a)+.53*w*sin(t*pi/4)*cos(a),4) for t in range(8)])
  faces.append(tuple(range(i,i+8)))
o=mesh('近景投影 · 叶隙',verts2,faces,dark,False);o.visible_camera=False;o.visible_glossy=False;o.visible_diffuse=False;o.display_type='WIRE'
s.render.use_persistent_data=False
s.render.resolution_x=2944;s.render.resolution_y=1648;s.render.resolution_percentage=100 if final else 38
s.view_settings.look='AgX - Medium High Contrast'
s.render.filepath=str(R/'渲染对照'/('湖畔_林光_v007.png' if final else '湖畔_构图检验_v007.png'))
for area in b.context.screen.areas:
 if area.type=='VIEW_3D':area.spaces.active.region_3d.view_perspective='CAMERA';area.spaces.active.overlay.show_overlays=False
b.context.view_layer.update()
for obj in b.context.selected_objects:obj.select_set(False)
cam.select_set(True);b.context.view_layer.objects.active=cam
s['场景说明']='V007 | 25–27 为可独立控制的 Fab 草簇、林缘草坡和岸蕨。柳树皮 Bark Willow · Poly Haven https://polyhaven.com/a/bark_willow ｜ 10–15、17、18、20、22–24 为植被层。16 树隙投影。19 临时上身。06、09 为近远雾。MossCover / TurfCover 调整苔藓和草地底色。'
if final:b.context.preferences.filepaths.save_version=0;b.ops.wm.save_as_mainfile(compress=True,filepath=str(R/'场景总装'/'湖畔_林光_v007.blend'))
b.ops.render.render(write_still=True)
