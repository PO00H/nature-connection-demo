import bpy as b,sys,json,math,time
from pathlib import Path
from mathutils import Vector,Matrix
R=Path(__file__).resolve().parents[2]
A=R/'demo/资产/模型/v010';A.mkdir(exist_ok=True,parents=True)
b.ops.wm.open_mainfile(filepath=str(R/'03_Blender工程/场景总装/湖畔_枯寂_v008.blend'),load_ui=False,use_scripts=False)
s=b.context.scene;cam=s.camera;dg=b.context.evaluated_depsgraph_get()

cols={c.name.split('｜')[0]:c for c in s.collection.children}
for k in ('04','19'):cols[k].hide_render=True
import numpy as np, struct
W,H=2944,1648
proj=cam.calc_matrix_camera(dg,x=W,y=H)
def rows(m):return [list(r) for r in m]
T=Matrix.Rotation(-math.pi/2,4,'X')
meta={'projection':rows(proj),'matrix':rows(T@cam.matrix_world),'width':W,'height':H,'lens':cam.data.lens,'sensor':cam.data.sensor_width,'shiftY':cam.data.shift_y,'near':cam.data.clip_start,'far':cam.data.clip_end,'layers':{},'anchors':{},'lights':[]}
for o in s.objects:
 if o.type=='EMPTY' and o.name.startswith('ANC_'):meta['anchors'][o.name]=rows(T@o.matrix_world)
 if o.type=='LIGHT':meta['lights'].append([o.name,o.data.type,o.data.energy,list(o.data.color),rows(T@o.matrix_world)])
doc={'asset':{'version':'2.0','generator':'Nature Connection V010'},'scene':0,'scenes':[{'nodes':[]}],'nodes':[],'meshes':[],'materials':[],'accessors':[],'bufferViews':[],'buffers':[]}
data=bytearray()
def acc(ar,kind,fmt):
 ar=np.ascontiguousarray(ar);n=len(doc['accessors'])
 doc['bufferViews'].append(dict(buffer=0,byteLength=ar.nbytes,byteOffset=len(data),target=34963 if kind=='SCALAR' else 34962));data.extend(ar.tobytes())
 doc['accessors'].append(dict(bufferView=n,componentType=fmt,type=kind,count=len(ar),min=np.atleast_1d(ar.min(0)).tolist(),max=np.atleast_1d(ar.max(0)).tolist()))
 return n
import bmesh
from mathutils.kdtree import KDTree
src=[];indices=[];verts=[];faces=[]
for o in sorted(cols['19'].objects,key=lambda ob:ob.name):
 if o.type!='MESH':continue
 indices.append([o.name,len(src),len(o.data.vertices)])
 src.extend([tuple(T@o.matrix_world@v.co) for v in o.data.vertices])
 ob=o.evaluated_get(dg);m=ob.data;start=len(verts)
 if o.name.startswith('垂袖'):continue
 for v in m.vertices:
  pos=ob.matrix_world@v.co
  verts.append(tuple(pos))
 faces.extend([tuple(i+start for i in p.vertices) for p in m.polygons])
# Short cuff, relaxed upper arm, continuous shoulder.
from math import sin,cos,tau
for side in (-1,1):
 rows=[
 (.376,.209,.338,.047,.066),
 (.382,.203,.344,.045,.073),
 (.397,.197,.342,.041,.076),
 (.402,.199,.338,.04,.073),
 (.414,.182,.343,.033,.086),
 (.435,.164,.338,.023,.096),
 (.471,.15,.317,.011,.107),
 (.51,.135,.293,.002,.113),
 (.552,.122,.272,.001,.119),
 (.596,.109,.248,0,.112),
 (.63,.096,.224,.002,.103),
 (.651,.087,.186,.002,.088),
 (.665,.082,.151,.002,.062),
 (.671,.091,.13,0,.036)]
 n=88;start=len(verts)
 for j,(z,a,bx,y,d) in enumerate(rows):
  t=j/(len(rows)-1);cx=(a+bx)/2
  for i in range(n):
   u=tau*i/n;phase=u+.46*t+.14*sin(4*t+side)
   ripple=(.049*sin(6*phase+side)+.031*sin(10*phase+1.4)+.019*cos(15*phase+7*t))*(1.05-.7*t)
   r=1+ripple*.62+.015*sin(9*phase+12*t+side)*sin(math.pi*t)**2
   x=cx+(bx-a)*.5*r*cos(u)
   yy=y+d*r*sin(u)-.013*sin(3*phase+1)*sin(math.pi*t)
   yy+=.005*sin(11*phase+4*t+1.35*sin(5*phase+5*t))*sin(math.pi*t)**2*max(0,-sin(u))
   zz=z-.012*cos(u)*(1-t)**3+(.009*cos(3*u+side)+.005*sin(7*phase))*sin(math.pi*t)
   verts.append((side*x,yy,zz))
   if j:
    k=start+(j-1)*n+i;l=start+(j-1)*n+(i+1)%n
    f=(k,l,l+n,k+n);faces.append(f if side>0 else f[::-1])
 cap=tuple(range(start,start+n));last=tuple(i+n*(len(rows)-1) for i in cap)
 faces.extend([cap[::-1] if side>0 else cap,last if side>0 else last[::-1]])
mesh=b.data.meshes.new('NC_19_LiveTorso');mesh.from_pydata(verts,[],faces);mesh.update()
col=b.data.collections.new('29｜连续人物外壳');s.collection.children.link(col)
body=b.data.objects.new('NC_19_LiveTorso',mesh);col.objects.link(body)
b.ops.object.select_all(action='DESELECT');body.select_set(True);b.context.view_layer.objects.active=body
mesh.remesh_voxel_size=.005;mesh.use_remesh_preserve_volume=True
b.ops.object.voxel_remesh()
bm=bmesh.new();bm.from_mesh(body.data);pending=set(bm.verts);parts=[]
while pending:
 a=pending.pop();comp=[a]
 for v in comp:
  for e in v.link_edges:
   w=e.other_vert(v)
   if w in pending:pending.remove(w);comp.append(w)
 parts.append(comp)
parts.sort(key=len,reverse=True)
print('components',list(map(len,parts))[:15])
if len(parts)>1:bmesh.ops.delete(bm,geom=sum(parts[1:],[]),context='VERTS')
bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
for _ in range(3):bmesh.ops.smooth_vert(bm,verts=list(bm.verts),factor=.56,use_axis_x=True,use_axis_y=True,use_axis_z=True)
print('nonmanifold',sum(not e.is_manifold for e in bm.edges))
bm.verts.index_update()
attr=bm.verts.layers.float.new('ArmInfluence')
for v in bm.verts:
 w=max(0,min(1,(abs(v.co.x)-.104)/.105))
 v[attr]=w*w*(3-2*w)*max(0,min(1,(.69-v.co.z)/.095))
bm.to_mesh(body.data);bm.free();body.data.update()
for f in body.data.polygons:f.use_smooth=True
for k in ['04','19']:cols[k].hide_render=False
cols['19'].hide_render=cols['19'].hide_viewport=True
kd=KDTree(len(body.data.vertices))
for v in body.data.vertices:kd.insert(T@v.co,v.index)
kd.balance()
matches=[kd.find(p)[1] for p in src]
(A/'source.json').write_text(json.dumps(dict(space='Three.js world meters',objects=indices,positions=src,nearestShellVertex=matches),ensure_ascii=False),encoding='utf8')
weights=np.zeros(len(body.data.vertices),dtype='f')
body.data.attributes['ArmInfluence'].data.foreach_get('value',weights)
(A/'sleeves.bin').write_bytes(weights.tobytes())
body['mapping']='demo/资产/模型/v010/source.json'
print('shell',len(body.data.vertices),[tuple(round(i,3) for i in p) for p in body.bound_box])
body.data.materials.append(b.data.materials['盘坐｜炭灰衣影'])
s['场景说明']='V010 | 19 原始部件隐藏保留，29 单体外壳。实时虚化与顶点变形在网页执行。'
s.render.filepath=str(R/'03_Blender工程/渲染对照/湖畔_外壳_v010.png')
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(R/'03_Blender工程/场景总装/湖畔_人物_v010.blend'),compress=True)
dg=b.context.evaluated_depsgraph_get()
groups={'04':'Legs','29':'Torso'}
for c in s.collection.children:
 k=c.name.split('｜')[0]
 if k not in groups:continue
 pos=[];norm=[];inds=[];offs=0
 for o in c.objects:
  if o.type!='MESH' or o.hide_render or not o.visible_camera:continue
  ob=o.evaluated_get(dg);m=ob.data;M=np.array(T@ob.matrix_world,dtype='f')
  a=np.empty((len(m.vertices),3),'f');m.vertices.foreach_get('co',a.ravel());pos.append(a@M[:3,:3].T+M[:3,3])
  m.vertices.foreach_get('normal',a.ravel());a=a@np.linalg.inv(M[:3,:3]);norm.append(a/np.maximum(np.linalg.norm(a,axis=1,keepdims=True),1e-8))
  f=np.empty((len(m.loop_triangles),3),'i');m.loop_triangles.foreach_get('vertices',f.ravel());inds.append(f+offs);offs+=len(a)
 v=np.vstack(pos);n=np.vstack(norm);f=np.vstack(inds).astype('<u4')
 name=groups[k];i=len(doc['nodes']);doc['scenes'][0]['nodes'].append(i);doc['nodes'].append(dict(name=name,mesh=i))
 meta['layers'][name]=dict(label=c.name,vertices=len(v),triangles=len(f))
 doc['materials'].append(dict(name=c.name,doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=[.18,.17,.16,1],roughnessFactor=.85,metallicFactor=0)))
 doc['meshes'].append(dict(name=name,primitives=[dict(attributes={'POSITION':acc(v,'VEC3',5126),'NORMAL':acc(n,'VEC3',5126)},indices=acc(f.ravel(),'SCALAR',5125),material=i)]))
doc['buffers'].append(dict(byteLength=len(data)))
j=json.dumps(doc,ensure_ascii=False).encode();j+=b' '*(-len(j)%4)
with (A/'body.glb').open('wb') as out:
 out.write(struct.pack('<4sIII4s',b'glTF',2,28+len(j)+len(data),len(j),b'JSON'));out.write(j);out.write(struct.pack('<I4s',len(data),b'BIN\0'));out.write(data)
(A/'body.json').write_text(json.dumps(meta,ensure_ascii=False),encoding='utf8')
print(meta['layers'],meta['matrix'],len(data))
