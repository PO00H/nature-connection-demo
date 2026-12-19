"""Blender 4.5 background export. Bake evaluated V019d as the web bind pose."""
import bpy as b, numpy as np,json,heapq
from pathlib import Path
here=Path(__file__).resolve().parent
b.ops.wm.open_mainfile(filepath=str(here.parents[3]/'03_Blender工程/场景总装/湖畔_骨骼盘坐_v019d.blend'),load_ui=False,use_scripts=False)
dg=b.context.evaluated_depsgraph_get()
a=b.data.objects['RIG_19_Monk']
def xyz(p):return [p.x,p.z,-p.y]
bones=list(a.pose.bones)
names=[p.name for p in bones]
joints=[[p.name.split(':')[-1],names.index(p.parent.name) if p.parent else -1,xyz(a.matrix_world@p.head)] for p in bones]
for name,parent,pos in joints:
 if name.startswith('Left') and 'Hand' not in name or name in ['LeftHand','LeftHandMiddle1','Neck','Head','Spine2']:print(name,np.round(pos,3))
pts=[];faces=[];weights=[];indices=[];edges=[]
for key in ['NC_19_Monk_A','NC_04_Seated_D']:
 o=b.data.objects[key].evaluated_get(dg);mesh=o.data;mesh.calc_loop_triangles()
 offset=len(pts)
 for v in mesh.vertices:
  pts.append(xyz(o.matrix_world@v.co))
  if offset:continue
  pairs=sorted([(g.weight,names.index(o.vertex_groups[g.group].name)) for g in v.groups if o.vertex_groups[g.group].name in names],reverse=True)[:4]
  total=sum(w for w,i in pairs)
  assert total>0
  pairs+=[(0,0)]*(4-len(pairs))
  weights.append([w/total for w,i in pairs]);indices.append([i for w,i in pairs])
 faces.append(np.array([list(t.vertices) for t in mesh.loop_triangles],dtype='<u4'))
 edges.extend((i+offset,j+offset) for i,j in (e.vertices for e in mesh.edges))
P=np.array(pts);cut=offset
adj=[[] for _ in P]
def join(i,j):
 d=float(np.linalg.norm(P[i]-P[j]));adj[i].append((j,d));adj[j].append((i,d))
for i,j in edges:join(i,j)
# Bridge duplicated GLB seam vertices and disconnected clothing boundaries.
from mathutils.kdtree import KDTree
tree=KDTree(cut)
for i in range(cut):tree.insert(P[i],i)
tree.balance()
for i in range(cut):
 for _,j,d in tree.find_range(P[i],.005):
  if j<i:join(i,j)
upper=np.where((P[:cut,1]<.335)&(abs(P[:cut,0])<.20))[0]
lower=np.where(P[cut:,1]>.222)[0]+cut
bridges=[]
for i in lower:
 ds=np.linalg.norm(P[upper]-P[i],axis=1);j=upper[ds.argmin()]
 if ds.min()<.032:join(i,j);bridges.append((i,j))
assert bridges
D=np.full(len(P),np.inf);queue=[]
for i in range(cut):
 d=np.linalg.norm(P[i]-[-.03,.51,.15])
 if d<.115:D[i]=d;heapq.heappush(queue,(d,i))
while queue:
 d,i=heapq.heappop(queue)
 if d>D[i]:continue
 for j,w in adj[i]:
  if d+w<D[j]:D[j]=d+w;heapq.heappush(queue,(D[j],j))
ok=np.where(np.isfinite(D))[0]
print('vertices',cut,len(P)-cut,'unreached',len(P)-len(ok),'bridges',len(bridges))
assert len(ok)>len(P)*.5
reachable=KDTree(len(ok))
for i in ok:reachable.insert(P[i],int(i))
reachable.balance()
for i in np.where(~np.isfinite(D))[0]:
 _,j,d=reachable.find(P[i]);D[i]=D[j]+d
meta=dict(bones=joints,upper=cut,vertices=len(P),counts=[f.size for f in faces])
with (here/'seated.bin').open('wb') as f:
 for arr in [P.astype('<f4'),D.astype('<f4'),np.array(indices,'<u2'),np.array(weights,'<f4'),*faces]:arr.tofile(f)
(here/'seated.json').write_text(json.dumps(meta))
