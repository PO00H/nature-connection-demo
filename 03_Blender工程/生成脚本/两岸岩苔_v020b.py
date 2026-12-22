"""Sample visible V014 shore ledges and exposed soil once. Python + NumPy, independent of cwd."""
from pathlib import Path
import struct, json, sys
import numpy as np

models=Path(__file__).resolve().parents[2]/'demo/资产/模型'
# Coordinates are local to the two 1024px shore windows, relative to y=625.
left=[
 (65,191,58,16,.29,.44,.13),(139,213,22,11,.16,.21,.21),
 (193,241,69,21,-.28,.52,.11),(134,258,29,8,-.12,.31,.17),
 (304,213,30,14,-.13,.48,.15),(386,204,68,21,-.14,.76,.035),
 (344,238,28,35,-.32,.56,.07),(334,288,16,26,-.68,.36,.15),(316,323,10,18,-.36,.19,.20),(368,274,14,12,.21,.23,.23),
 (480,245,22,10,-.26,.25,.18),(456,220,27,12,-.08,.4,.19),(515,206,39,16,.06,.43,.14),
 (551,242,15,23,.49,.31,.17),(440,308,25,10,.19,.29,.21),(475,300,17,8,-.33,.3,.18),(169,278,40,12,-.5,.42,.15),
 (270,129,48,11,.04,.33,.19),(407,104,64,15,.04,.46,.17),
 (507,125,48,15,.21,.31,.24),(601,152,28,8,.17,.23,.22),
 (775,170,60,22,-.15,.47,.14),(717,193,22,12,-.5,.24,.21),
 (846,186,22,19,.72,.31,.25),(587,340,26,13,.62,.44,.11),
 (648,417,38,16,-.06,.5,.15),(814,445,76,24,-.16,.51,.08),
 (874,428,39,13,.03,.27,.19),(164,498,38,18,.25,.49,.11),
 (329,466,63,18,.21,.48,.08),(402,487,31,8,.11,.31,.21),
 (550,479,66,27,.14,.72,.05),(627,505,25,12,.44,.43,.18),
 (666,527,19,16,.66,.38,.19)]
right=[
 (256,100,42,17,-.64,.38,.17),(363,76,67,17,-.09,.42,.14),
 (447,64,24,10,.22,.29,.23),(499,134,52,17,-.49,.46,.13),
 (556,108,30,10,-.35,.3,.22),(646,87,87,28,-.17,.71,.08),
 (592,117,25,21,-.31,.5,.09),(710,69,30,11,-.1,.36,.17),
 (787,80,37,13,.19,.25,.21),(849,124,53,17,-.35,.37,.17),
 (357,254,46,13,-.42,.5,.17),(451,224,39,14,-.25,.3,.16),
 (547,209,84,21,-.28,.62,.08),(623,198,36,15,-.2,.46,.13),
 (705,158,52,13,-.17,.38,.16),(773,151,26,8,-.21,.23,.23),
 (416,266,21,25,-.58,.29,.18),(386,307,13,15,-.44,.19,.21),(826,217,29,10,-.04,.26,.19),(675,261,50,13,-.04,.45,.16),(615,286,26,14,-.59,.31,.2),
 (240,513,28,19,-.41,.57,.08),(299,495,30,13,-.34,.46,.11),(284,514,55,19,-.29,.61,.06),(359,484,44,15,-.45,.38,.14),
 (483,444,63,22,-.24,.6,.1),(532,391,45,15,.24,.47,.11),
 (507,365,39,14,-.28,.55,.11),(573,347,25,11,-.48,.5,.14),(647,345,23,14,-.35,.33,.2),(557,365,54,21,-.29,.65,.05),(607,362,26,12,.08,.48,.15),
 (700,335,56,19,-.36,.47,.08),(763,331,29,13,-.17,.36,.17),
 (946,262,31,13,-.3,.48,.1),(872,286,37,16,-.35,.41,.14),(990,267,45,17,-.42,.43,.18)]
sites=[(x+offset,y+625,*args) for offset,part in [(0,left),(1920,right)] for x,y,*args in part]
with (models/'v014/lake.glb').open('rb') as f:
 f.seek(12)
 size,_=struct.unpack('<II',f.read(8))
 doc=json.loads(f.read(size));f.read(8);buf=f.read()
def data(i):
 a=doc['accessors'][i];v=doc['bufferViews'][a['bufferView']]
 return np.frombuffer(buf,{5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']],
   a['count']*(3 if a['type']=='VEC3' else 1),v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,3)
rng=np.random.default_rng(205)
samples=[]
for x,y,w,h,s,k,d in sites:
 for _ in range(round(w*h*k*.052)):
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
grit=[]
stone=np.random.default_rng(154)
counts={}
for i in np.argsort(-depth):
 x,y,r,k,d=samples[i];z=depth[i]
 if owner[i] not in ('Ground','Rocks','Gravel'):continue
 direction=np.array([(x-1472)/2011.73,(974.14-y)/2011.73,-1])
 axis=norm[i]/max(np.linalg.norm(norm[i]),1e-8)
 if axis@direction>0:axis=-axis
 point=direction*z+[0,1.07,4.8]
 if point[1]<-.31 or axis[1]<-.24 or axis@direction>-.05:continue
 if owner[i]!='Rocks' and (x<2140 or y<840):continue
 zone='left' if x<1100 else ('top' if y<910 else 'seam')
 counts.setdefault((zone,owner[i]),[]).append(z)
 if owner[i]=='Ground' and x>2140 and y>850 and axis[1]>.22 and stone.random()<.61:
  grit.append([*point,*axis,(3.3+14*stone.random()**2)*z/2011.73,stone.random()])
 scale=.60 if owner[i]=='Rocks' else .58
 radius=(1.5+10.3*rng.random()**1.65)*(1.16-.46*r)*scale*z/2011.73
 out.append([*point,*axis,radius,.175+.23*r+d+rng.random()*.08,rng.random()])
for key,values in counts.items():print(key,len(values),np.round(np.percentile(values,[0,50,100]),2))
print('chips',len(grit))
print('pads',len(out),'candidate surfaces',np.unique(owner,return_counts=True))
dest=models/'v020b/slope/shore05.json'
dest.write_text(json.dumps(dict(sites=sites,grit=np.round(grit,6).tolist(),pads=np.round(out,6).tolist()),separators=(',',':'))+'\n',encoding='utf8')
