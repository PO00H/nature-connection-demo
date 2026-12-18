import bpy as b,sys,json,math,time
from pathlib import Path
from mathutils import Vector,Matrix
R=Path(__file__).resolve().parents[2]
A=R/'demo/资产/模型/v014';A.mkdir(exist_ok=True,parents=True)
b.ops.wm.open_mainfile(filepath=str(R/'03_Blender工程/场景总装/湖畔_岩岸_v014.blend'),load_ui=False,use_scripts=False)
s=b.context.scene;cam=s.camera;dg=b.context.evaluated_depsgraph_get()

cols={c.name.split('｜')[0]:c for c in s.collection.children}
for k in ('04','19'):cols[k].hide_render=True
# Export only: keep Cycles detail in camera maps, simplify geometry for WebGL.
for layer,ratio in [('02',.15),('02B',.29),('01',.19),('08',.32),('28',.72)]:
 for o in cols[layer].objects:
  if o.type!='MESH' or o.hide_render or len(o.data.vertices)<80:continue
  dec=o.modifiers.new('Web LOD','DECIMATE')
  dec.ratio=ratio
  dec.use_collapse_triangulate=True
b.context.view_layer.update()
dg=b.context.evaluated_depsgraph_get()

import numpy as np, struct
W,H=2944,1648
proj=cam.calc_matrix_camera(dg,x=W,y=H)
def rows(m):return [list(r) for r in m]
T=Matrix.Rotation(-math.pi/2,4,'X')
meta={'projection':rows(proj),'matrix':rows(T@cam.matrix_world),'width':W,'height':H,'lens':cam.data.lens,'sensor':cam.data.sensor_width,'shiftY':cam.data.shift_y,'near':cam.data.clip_start,'far':cam.data.clip_end,'layers':{},'anchors':{},'lights':[]}
for o in s.objects:
 if o.type=='EMPTY' and o.name.startswith('ANC_'):meta['anchors'][o.name]=rows(T@o.matrix_world)
 if o.type=='LIGHT':meta['lights'].append([o.name,o.data.type,o.data.energy,list(o.data.color),rows(T@o.matrix_world)])
doc={'asset':{'version':'2.0','generator':'Nature Connection V014'},'scene':0,'scenes':[{'nodes':[]}],'nodes':[],'meshes':[],'materials':[],'accessors':[],'bufferViews':[],'buffers':[]}
data=bytearray()
def acc(ar,kind,fmt):
 ar=np.ascontiguousarray(ar);n=len(doc['accessors'])
 doc['bufferViews'].append(dict(buffer=0,byteLength=ar.nbytes,byteOffset=len(data),target=34963 if kind=='SCALAR' else 34962));data.extend(ar.tobytes())
 doc['accessors'].append(dict(bufferView=n,componentType=fmt,type=kind,count=len(ar),min=np.atleast_1d(ar.min(0)).tolist(),max=np.atleast_1d(ar.max(0)).tolist()))
 return n
groups={'01':'Ground','02':'Elder','02B':'Twigs','03':'Lake','05':'Rocks','08':'Cliffs','28':'Gravel'}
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
with (A/'lake.glb').open('wb') as out:
 out.write(struct.pack('<4sIII4s',b'glTF',2,28+len(j)+len(data),len(j),b'JSON'));out.write(j);out.write(struct.pack('<I4s',len(data),b'BIN\0'));out.write(data)
(A/'scene.json').write_text(json.dumps(meta,ensure_ascii=False),encoding='utf8')
print(meta['layers'],meta['matrix'],len(data))
