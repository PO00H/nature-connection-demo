"""Bake pulse travel distance along the original indexed body surface, metres."""
from pathlib import Path
from collections import defaultdict
from heapq import heappop, heappush
import struct, json, numpy as np
here = Path(__file__).resolve().parent
with (here.parent/'v010/body.glb').open('rb') as f:
    f.seek(12)
    size, kind = struct.unpack('<II', f.read(8))
    doc = json.loads(f.read(size))
    f.read(8)
    buf = f.read()
def read(i):
    a=doc['accessors'][i]
    view=doc['bufferViews'][a['bufferView']]
    dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']]
    return np.frombuffer(buf,dtype,a['count']*3 if a['type']=='VEC3' else a['count'],
                         view['byteOffset']+a.get('byteOffset',0)).reshape(-1,3)
points,faces=[],[]
for name in ('Torso','Legs'):
    m=next(m for m in doc['meshes'] if m['name']==name)['primitives'][0]
    faces.append(read(m['indices']).astype('int32')+sum(map(len,points)))
    points.append(read(m['attributes']['POSITION']))
P=np.vstack(points)
cut=len(points[0])
F=np.vstack(faces)
edges=np.unique(np.sort(np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[0,2]]]),axis=1),axis=0)
adj=[[] for p in P]
def join(a,b,d):
    adj[a].append((b,d))
    adj[b].append((a,d))
for (a,b),d in zip(edges.tolist(),np.linalg.norm(P[edges[:,0]]-P[edges[:,1]],axis=1).tolist()):
    join(a,b,d)
# Bridge only neighbouring waist surfaces, never the wrists against the knees.
arms=np.fromfile(here.parent/'v010/sleeves.bin','<f4')
assert len(arms)==cut
upper=np.where((P[:cut,1]<.352)&(abs(P[:cut,0])<.185)&(arms<.05))[0]
lower=np.where((P[cut:,1]>.249)&(abs(P[cut:,0])<.204))[0]+cut
bridges=[]
for i in lower:
    ds=np.linalg.norm(P[upper]-P[i],axis=1)
    k=ds.argmin()
    if ds[k]<.016:
        join(int(i),int(upper[k]),float(ds[k]))
        bridges.append((i,upper[k]))
assert bridges
queue=[]
D=np.full(len(P),np.inf)
# A soft patch behind the sternum, on the visible back of the seated figure.
for i in np.where((P[:cut,2]>.03)&(arms<.05))[0]:
    x,y,z=map(float,P[i])
    d=((x+.038)**2+(.91*(y-.558))**2+(.42*(z-.1))**2)**.5
    if d<.103:
        D[i]=d
        heappush(queue,(d,int(i)))
while queue:
    d,i=heappop(queue)
    if d>D[i]:continue
    for j,w in adj[i]:
        if d+w<D[j]:
            D[j]=d+w
            heappush(queue,(D[j],j))
print('waist',len(bridges),'unreachable',sum(~np.isfinite(D)),'distance',np.nanpercentile(D,[1,50,95,99]))
# Isolated garment details use the nearest reachable surface.
ok=np.where(np.isfinite(D))[0]
for i in np.where(~np.isfinite(D))[0]:
    delta=np.linalg.norm(P[ok]-P[i],axis=1)
    j=delta.argmin()
    D[i]=D[ok[j]]+delta[j]
assert np.all(np.isfinite(D))
print('max seam delta',max(abs(D[i]-D[j]) for i,j in bridges),'max travel',D.max())
D.astype('<f4').tofile(here/'surface.bin')
