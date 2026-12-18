import bpy as b,hashlib,array
from pathlib import Path
def read(name):
 b.ops.wm.open_mainfile(filepath=str(Path(__file__).resolve().parents[1]/'场景总装'/name),load_ui=False,use_scripts=False)
 s=b.context.scene;c=s.camera
 d=[tuple(c.matrix_world[i]) for i in range(4)]+[c.data.lens,c.data.shift_y,s.view_settings.exposure,s.render.resolution_percentage]
 for key in ['04','19']:
  col=next(x for x in s.collection.children if x.name.startswith(key+'｜'))
  obs=[o for o in col.objects if o.type=='MESH']
  print(name,key,len(obs),sum(len(o.data.vertices) for o in obs),d[4:8])
  for o in sorted(obs,key=lambda o:o.name):
   v=array.array('f',[0])*(3*len(o.data.vertices));o.data.vertices.foreach_get('co',v)
   d.append((o.name,hashlib.sha256(v).hexdigest(),tuple(tuple(r) for r in o.matrix_world)))
 return d
assert read('湖畔_林光_v007.blend')==read('湖畔_枯寂_v008.blend')
print('MATCH',len([c for c in b.context.scene.collection.children if c.hide_render]),[i.name for i in b.data.images if i.source=='FILE' and not i.packed_file])
