"""Sample visible V014 roots and rock lips once. Python + NumPy, independent of cwd."""
from pathlib import Path
import struct, json, sys
import numpy as np

models=Path(__file__).resolve().parents[2]/'demo/资产/模型'
# Screen centres, radii, tilt, relative density, delayed emergence.
sites=[
 (1054,906,22,8,-.08,.49,.18),(1097,899,24,8,-.11,.71,.05),
 (1161,878,34,14,-.12,.96,.04),(1184,888,12,6,-.08,.39,.20),
 (1238,861,13,6,-.38,.43,.18),(1260,856,32,10,-.43,.88,.10),
 (1150,918,24,6,-.19,.51,.19),(1116,924,10,5,-.13,.46,.24),
 (1201,934,13,23,-.37,.78,.13),(1233,957,37,9,-.24,.83,.06),
 (1173,966,14,7,.11,.45,.19),(1292,949,14,6,-.35,.54,.21),
 (1327,927,19,8,.62,.60,.20),(1368,962,18,9,.18,.92,.09),
 (1360,982,28,6,-.23,.46,.18),(1420,953,18,6,-.33,.32,.21),
 (1508,947,29,10,.14,.79,.12),(1529,953,13,6,.1,.53,.18),
 (1545,960,19,7,-.26,.6,.12),(1630,953,23,7,-.25,.50,.21),
 (1720,938,23,10,.56,.79,.12),(1759,948,25,9,.22,.98,.06),
 (1799,958,29,7,-.25,.64,.15),(1808,925,12,18,-.3,.53,.21),
 (1597,970,25,6,-.14,.54,.26),(1642,965,16,6,.03,.48,.27),
 (1846,976,21,6,.19,.43,.24)]
branch='--branch' in sys.argv
if branch:
 # V014 right fork. Keep the bright ridges and the hanging tendril clear.
 sites=[
  (1567,687,19,9,-.58,.64,.08),(1604,671,10,5,-.87,.35,.18),
  (1628,633,14,16,-1.14,.75,.06),(1645,616,11,8,-.58,.42,.18),
  (1669,652,25,14,-.38,.90,.035),(1709,640,10,6,-.29,.51,.15),
  (1727,605,7,5,-.68,.35,.19),(1746,642,16,5,-.38,.33,.19),
  (1779,570,20,10,-.61,.59,.15),(1806,548,8,5,-.45,.34,.23),
  (1769,521,11,8,-.8,.31,.26),(1793,497,16,6,-.41,.32,.26),
  (1868,488,18,7,-.63,.37,.20),(1895,464,9,4,-.59,.25,.29),
  (1933,449,12,4,-.25,.23,.30),(1978,431,8,4,.10,.21,.32)]
with (models/'v014/lake.glb').open('rb') as f:
 f.seek(12)
 size,_=struct.unpack('<II',f.read(8))
 doc=json.loads(f.read(size));f.read(8);buf=f.read()
def data(i):
 a=doc['accessors'][i];v=doc['bufferViews'][a['bufferView']]
 return np.frombuffer(buf,{5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']],
   a['count']*(3 if a['type']=='VEC3' else 1),v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,3)
rng=np.random.default_rng(204 if branch else 203)
samples=[]
for x,y,w,h,s,k,d in sites:
 for _ in range(round(w*h*k*.235)):
  t=rng.uniform(0,6.283);r=rng.random()**.65*1.2
  dx=w*r*np.cos(t)
  samples.append((x+dx,y+dx*s+h*r*np.sin(t),r,k,d))
samples=np.array(sorted(samples))
X,Y=samples[:,:2].T
depth=np.full(len(X),np.inf)
norm=np.zeros((len(X),3))
owner=np.full(len(X),'',dtype='U12')
for node in doc['nodes']:
 name=node['name']
 if name not in ('Elder','Ground','Rocks','Gravel','Cliffs'):continue
 m=doc['meshes'][node['mesh']]['primitives'][0]
 pos=data(m['attributes']['POSITION']).astype(float);n=data(m['attributes']['NORMAL'])
 tri=data(m['indices']);z=4.8-pos[:,2]
 pts=np.column_stack((1472+2011.73*pos[:,0]/z,974.14+2011.73*(1.07-pos[:,1])/z))
 a=pts[tri];lo=a.min(axis=1);hi=a.max(axis=1)
 for j in np.where((hi[:,0]>=X.min())&(lo[:,0]<=X.max())&(hi[:,1]>=Y.min())&(lo[:,1]<=Y.max()))[0]:
  start,end=np.searchsorted(X,[lo[j,0],hi[j,0]])
  ids=np.where((Y[start:end]>=lo[j,1])&(Y[start:end]<=hi[j,1]))[0]+start
  if not len(ids):continue
  A,B,C=a[j];u,v=B-A,C-A;det=u[0]*v[1]-u[1]*v[0]
  if abs(det)<1e-8:continue
  dx=X[ids]-A[0];dy=Y[ids]-A[1]
  b=(dx*v[1]-dy*v[0])/det;c=(dy*u[0]-dx*u[1])/det
  weights=np.column_stack((1-b-c,b,c))/z[tri[j]]
  dist=1/weights.sum(axis=1)
  ok=(weights.min(axis=1)>=0)&(dist<depth[ids])
  hit=ids[ok];depth[hit]=dist[ok];owner[hit]=name
  norm[hit]=weights[ok]@n[tri[j]]
out=[]
for i in np.argsort(-depth):
 x,y,r,k,d=samples[i];z=depth[i]
 if not np.isfinite(z) or owner[i]=='Cliffs':continue
 if branch and owner[i]!='Elder':continue
 direction=np.array([(x-1472)/2011.73,(974.14-y)/2011.73,-1])
 axis=norm[i]/max(np.linalg.norm(norm[i]),1e-8)
 if axis@direction>0:axis=-axis
 if axis[1]<-.32 or axis@direction>-.06:continue
 scale={'Elder':1,'Rocks':.79,'Ground':.57,'Gravel':.58}[owner[i]]
 radius=(1.6+9*rng.random()**1.65)*(1.16-.51*r)*scale*z/2011.73
 if branch:
  rise=np.clip((680-y)/255,0.,1.)
  radius*=.91-.27*rise
  d+=.055
 out.append([*(direction*z+[0,1.07,4.8]),*axis,radius,.21+.245*r+d+rng.random()*.075,rng.random()])
print(len(out),np.unique(owner,return_counts=True))
dest=models/'v020b/slope'/('branch04.json' if branch else 'root-feet.json')
if branch:
 for lower,upper in [(600,750),(510,600),(390,510)]:
  band=depth[(Y>=lower)&(Y<upper)&(owner=='Elder')]
  print(lower, len(band),np.round(np.percentile(band,[0,50,100]),2))
 mirror=153.6+(.342*(974.14-Y)+1952/depth)
 print('reflection',mirror.min(),mirror.max())
dest.write_text(json.dumps(dict(sites=sites,pads=np.round(out,6).tolist()),separators=(',',':'))+'\n',encoding='utf8')
