from pathlib import Path
import bpy as b, numpy as np,sys
from mathutils import Vector as V,Matrix as M
from math import pi
root=Path(__file__).resolve().parents[1]
save='save' in sys.argv
out=root/'场景总装/湖畔_骨骼盘坐_v019c.blend'
if save:
 if out.exists():raise FileExistsError(out)
 b.ops.wm.open_mainfile(filepath=str(root/'场景总装/湖畔_盘坐_v019.blend'),load_ui=False,use_scripts=False)
 for c in b.context.scene.collection.children:
  if c.name.startswith('19B'):c.hide_render=c.hide_viewport=True
else:b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
b.ops.object.select_all(action='DESELECT')
b.ops.import_scene.gltf(filepath=str(root/'素材_v019/NC_19_Monk_T.glb'))
a=next(o for o in b.context.selected_objects if o.type=='ARMATURE')
m=next(o for o in b.context.selected_objects if o.type=='MESH')
col=b.data.collections.new('19C｜骨骼盘坐');s.collection.children.link(col)
for o in [a,m]:
 for c in list(o.users_collection):c.objects.unlink(o)
 col.objects.link(o)
 o.animation_data_clear()
a.name='RIG_19_Monk';m.name='NC_19_Monk_A'
b.context.view_layer.objects.active=a;a.select_set(True)
b.ops.object.mode_set(mode='EDIT')
E=lambda n:a.data.edit_bones['mixamorig:'+n]
for e in a.data.edit_bones:e.use_connect=False
def joint(n,child,p):
 E(n).tail=E(child).head=V(p)
sides=[('Left',1),('Right',-1)]
for side,k in sides:
 x=lambda t:.0019+k*t
 joint(side+'Arm',side+'ForeArm',(x(.234),.029,.806))
 joint(side+'ForeArm',side+'Hand',(x(.369),.03,.813))
 E(side+'Hand').tail=E(side+'HandMiddle1').head
 E(side+'UpLeg').head=(x(.049),.01,.516)
 joint(side+'UpLeg',side+'Leg',(x(.074),.016,.306))
 joint(side+'Leg',side+'Foot',(x(.09),.027,.052))
 E(side+'Toe_End').tail.y=-.087
joint('Head','HeadTop_End',(.0019,.01,.989))
E('HeadTop_End').tail=(.0019,.01,.999)
E('Spine2').tail=E('Neck').head
b.ops.object.mode_set(mode='OBJECT')
P=lambda n:a.pose.bones['mixamorig:'+n]
def frame(d,h):
 u=V(d).normalized();v=u.cross(V(h)).normalized()
 return M((u,v.cross(u),v)).transposed()
def aim(n,d,h,ref=(0,-1,0)):
 p=P(n);r=p.bone.matrix_local
 R=frame(d,h)@frame(p.bone.tail_local-p.bone.head_local,ref).transposed()
 mat=(R@r.to_3x3()).to_4x4();mat.translation=p.head
 p.matrix=mat;b.context.view_layer.update()
b.context.view_layer.update()
for side,k in sides:
 up=V((k*.15,-.155,-.006));lo=V((-k*.235,-.131 if k==1 else -.047,.013 if k==1 else -.006))
 aim(side+'UpLeg',up,-lo)
 aim(side+'Leg',lo,up)
 aim(side+'Foot',(-k,.74,.06),(0,0,1),(0,0,1))
 aim(side+'Shoulder',(k,0,-.23),(0,-1,0))
 aim(side+'Arm',(k*.051,.005,-.124),(0,-1,0))
 aim(side+'ForeArm',(k*.03,-.082,-.108),(0,-1,1),(0,0,-1))
 aim(side+'Hand',(k*.08,-1,-.12),(0,0,1),(0,0,-1))
hips=m.vertex_groups['mixamorig:Hips']
for v in m.data.vertices:
 t=max(0,min(1,(v.co.z-.44)/.114));t=t*t*(3-2*t)
 if not t:continue
 for side,k in sides:
  g=m.vertex_groups['mixamorig:'+side+'UpLeg']
  w=next((j.weight for j in v.groups if j.group==g.index),0)
  if w:
   g.add([v.index],w*(1-t),'REPLACE');hips.add([v.index],w*t,'ADD')
for mod in m.modifiers:
 if mod.type=='ARMATURE':mod.use_deform_preserve_volume=True
smooth=m.vertex_groups.new(name='坐姿衣褶修整')
for v in m.data.vertices:
 if .065<v.co.z<.56:smooth.add([v.index],1,'REPLACE')
mod=m.modifiers.new('盘坐局部平滑','SMOOTH');mod.vertex_group=smooth.name;mod.factor=.65;mod.iterations=6
def vertices():
 b.context.view_layer.update()
 ob=m.evaluated_get(b.context.evaluated_depsgraph_get())
 return np.array([ob.matrix_world@v.co for v in ob.data.vertices])
p=vertices();print('bounds',p.min(0),p.max(0))
for y in [-.24,-.18,-.12,-.06,0,.06]:
 q=p[abs(p[:,1]-y)<.03];print('low',y,q[q[:,2].argmin()])
scale=1/np.ptp(p[:,2])
a.scale=(scale,)*3;a.rotation_mode='XYZ';a.rotation_euler.z=pi;a.location=(.0019*scale,.015,-scale*p[:,2].min()-.012)
p=vertices();print('final',p.min(0),p.max(0),flush=True)
# 根据盘坐后的高度调整裤底，保留原始顶点和骨架。
seat=m.vertex_groups.new(name='坐姿下缘')
for i,(x,y,z) in enumerate(p):
 if z>.19 or y>.28:continue
 t=max(0,min(1,(.19-z)/.10));t=t*t*(3-2*t)
 d=min(max(0,z+.009-.022*x),(.026+.083*np.exp(-(x/.136)**2))*t)*min(1,(.28-y)/.12)
 if d>0:seat.add([i],float(d/.115),'REPLACE')
deform=m.modifiers.new('坐姿贴地 · 站姿时禁用','DISPLACE')
deform.direction='Z';deform.mid_level=0;deform.strength=-.115/scale;deform.vertex_group=seat.name
b.context.view_layer.update()
if save:
 m.data.materials.clear();m.data.materials.append(b.data.materials['盘坐｜炭灰衣影'])
 s.render.filepath='//../渲染对照/V019/骨骼盘坐.png'
 b.ops.wm.save_as_mainfile(filepath=str(out),compress=True,relative_remap=True)
