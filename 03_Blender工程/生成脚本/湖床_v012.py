import os,bpy,bmesh,random,math,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('03_Blender工程/场景总装/湖畔_磨损试样_v012.blend'),use_scripts=False)
ground=bpy.data.objects['Ground']
tree=BVHTree.FromObject(ground,bpy.context.evaluated_depsgraph_get())
rng=random.Random(12621)
def floor(x,y):
 return tree.ray_cast((x,y,18),(0,0,-1))[0].z
templates=[]
for sub in (1,2,3):
 bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1)
 bm.verts.index_update()
 templates.append(([v.co.copy() for v in bm.verts],[tuple(v.index for v in f.verts) for f in bm.faces]))
 bm.free()
vs=[];fs=[];tones=[];stones=[]
for cx,cy,rad in [(-2.4,2.37,.47),(1.54,2.66,.44),(3.34,3.42,.56),(-1.34,2.69,.27),(-3.47,2.45,.34),(-3.25,2.24,.48),(-2.75,2.78,.36),(-1.7,2.03,.28),(.95,2.42,.23),(2.12,2.87,.42),(3.38,3.25,.52),(4.6,3.55,.33),(-4.74,4.72,.52),(-5.4,6,.24),(5.4,6.23,.42),(-2.6,9.25,.31),(3.7,8.82,.51)]+[(rng.uniform(-5,5),rng.uniform(1.4,9.5),rng.uniform(.055,.20)) for _ in range(48)]:
 for i in range(75):
  size=rad if i==0 else rad*rng.uniform(.08,.65)/(1+i*.034)
  x=cx+rng.gauss(0,.25+rad*1.08);y=cy+rng.gauss(0,.24+rad*.6)
  z=floor(x,y);h=size*rng.uniform(.39,.76)
  if i==0:
   x,y=cx,cy;z=floor(x,y);h=min(size*.55,(-.35-z)*.63)
   if h<.034:continue
  if z+h*1.3>-.382 or y<.5 or any((x-u)**2+(y-v)**2<(.80*(size+r))**2 for u,v,r in stones):continue
  verts,faces=templates[2 if size>.15 else 1 if size>.049 else 0]
  a=rng.random()*math.pi;w=size*rng.uniform(.57,.89);start=len(vs)
  points=[]
  for v in verts:
   k=rng.uniform(.83,1.16)
   X,Y=v.x*size*k,v.y*w*k
   points.append((x+X*math.cos(a)-Y*math.sin(a),y+Y*math.cos(a)+X*math.sin(a),z+h*k*v.z+X*.095))
  if max(p[2] for p in points)>-.365:continue
  vs.extend(points);stones.append((x,y,size))
  fs.extend(tuple(start+k for k in f) for f in faces)
  tones.extend([rng.uniform(.55,1.36)]*len(faces))
mesh=bpy.data.meshes.new('Lakebed_Rock_A');mesh.from_pydata(vs,[],fs);mesh.update()
obj=bpy.data.objects.new('Lakebed_Rock_A',mesh)
col=bpy.data.collections.new('28｜湖床 · 半埋岩石与砾石')
bpy.context.scene.collection.children.link(col);col.objects.link(obj)
rock=BVHTree.FromPolygons(vs,fs,all_triangles=True)
print(len(stones),len(fs),max(v[2] for v in vs),flush=True)
W,H=1536,960
data=np.empty((H,W,2),np.float32)
for j in range(H):
 y=(j+.5)*14/H
 for i in range(W):
  x=(i+.5)*22/W-11
  z=floor(x,y);pt,n,k,_=rock.ray_cast((x,y,0),(0,0,-1))
  if pt and pt.z>z:data[j,i]=(pt.z,tones[k]*1.13)
  else:data[j,i]=(z,0)
z,c=data.transpose(2,0,1)
def smooth(a):
 return .5*a+.125*sum(np.roll(a,offset,axis) for axis in (0,1) for offset in (-1,1))
dy,dx=np.gradient(smooth(z),14/H,22/W)
sun=np.clip((.73-.45*dx-.54*dy)/np.sqrt(1+dx*dx+dy*dy),0,1)
shade=np.ones_like(z)
for r in (2,5,11,21):
 shade*=1-.24*np.clip((np.roll(z,(-r,-r),(0,1))-z)/(.011*r)-.52,0,1)
 for s in (1,-1):
  shade*=1-.088*np.clip((np.roll(z,s*r,1)-z)/(.009*r),0,1)
grain=np.random.default_rng(135).normal(0,1,z.shape)
albedo=np.where(c>0,c*(.94+grain*.058),.89+grain*.097+smooth(smooth(grain))*.17)
out=np.stack((np.clip((-.35-z)/2,0,1),np.clip(shade*(.21+.69*sun)*albedo,0,1)),axis=-1)
np.round(out*255).astype('uint8').tofile('demo/资产/模型/v012/bed.bin')
print('rock pixels',np.sum(c>0))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('03_Blender工程/场景总装/湖畔_湖床_v012.blend'))
