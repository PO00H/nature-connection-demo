import bpy as b,numpy as np,os,sys,bmesh
from mathutils import Vector as V,Matrix as M
from pathlib import Path
root=Path(__file__).resolve().parents[1]
b.ops.wm.open_mainfile(filepath=str(root/'场景总装/湖畔_骨骼盘坐_v019c.blend'),load_ui=False,use_scripts=False)
s=b.context.scene
m=b.data.objects['NC_19_Monk_A'];a=m.parent
if not a or a.type!='ARMATURE':a=b.data.objects['RIG_19_Monk']
ref=b.data.objects['NC_19_Seated_A_v019']
for c in ref.users_collection:c.hide_viewport=False
b.context.view_layer.update()
lower=b.data.objects.new('NC_04_Seated_D',b.data.meshes.new_from_object(ref.evaluated_get(b.context.evaluated_depsgraph_get())))
m.users_collection[0].objects.link(lower)
for c in ref.users_collection:c.hide_viewport=True
bm=bmesh.new();bm.from_mesh(lower.data)
bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),plane_co=(0,0,.268),plane_no=(0,0,1),clear_outer=True)
# Remove detached fragments after the cut.
pool=set(bm.verts)
while pool:
 todo=[pool.pop()];part=set(todo)
 while todo:
  v=todo.pop()
  for edge in v.link_edges:
   u=edge.other_vert(v)
   if u in pool:pool.remove(u);part.add(u);todo.append(u)
 print('part',len(part),flush=True)
 if len(part)<400:bmesh.ops.delete(bm,geom=list(part),context='VERTS')
bm.to_mesh(lower.data);bm.free()
lower.location.y=.035
for v in lower.data.vertices:
 x,y,z=v.co
 t=max(0,min(1,(z-.233)/.035))**2
 v.co.x*=1-.105*t
 v.co.y+=(-.043-y)*.19*t
 v.co.z+=.013*t
m.modifiers.remove(m.modifiers[-1])
mask=m.vertex_groups.new(name='长袖上身')
mask.add([v.index for v in m.data.vertices if v.co.z>.588],1,'REPLACE')
md=m.modifiers.new('坐姿隐藏原裤腿','MASK');md.vertex_group=mask.name;md.use_smooth=True
a.location.y-=.045;a.location.z-=.050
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

aim('Spine',(0,.21,1),(0,-1,0))
aim('Spine1',(0,-.01,1),(0,-1,0))
aim('Spine2',(0,-.235,1),(0,-1,0))
aim('Neck',(0,-.25,1),(0,-1,0))
aim('Head',(0,-.245,1),(0,-1,0))
P('Head').scale=(1.055,1.035,1.055)
for side,k in [('Left',1),('Right',-1)]:
 up=V((k*.148,-.141,.022));lo=V((-k*.24,-.109 if k==1 else -.046,-.014))
 aim(side+'UpLeg',up,-lo);aim(side+'Leg',lo,up)
 aim(side+'Foot',(-k,.64,.09),(-k*.2,.3,1),(0,0,1))
 aim(side+'Shoulder',(k,-.28,-.24),(0,-1,0))
 aim(side+'Arm',(k*.049,-.012,-.124),(0,-1,0))
 aim(side+'ForeArm',(k*.036,-.124,-.056),(-k*.65,-.5,1),(0,0,-1))
 aim(side+'Hand',(k*.49,-1,-.16),(-k*.24,0,1),(0,0,-1))
 for finger in ['Index','Middle','Ring','Pinky']:
  for j in range(1,4):
   pb=P(side+'Hand'+finger+str(j))
   mat=pb.matrix.copy();bend={'Index':.14,'Middle':.17,'Ring':.21,'Pinky':.24}[finger]
   rot=M.Rotation(bend*[.58,1.1,.65][j-1],3,V((-.85,-k*.5,-k*.48)))
   mat3=rot@mat.to_3x3();new=mat3.to_4x4();new.translation=mat.translation;pb.matrix=new;b.context.view_layer.update()
 for j in range(1,4):
  pb=P(side+'HandThumb'+str(j));mat=pb.matrix.copy()
  new=(M.Rotation([.46,.24,.14][j-1],3,V((.18,k*.3,-k*.85)))@mat.to_3x3()).to_4x4()
  new.translation=mat.translation;pb.matrix=new;b.context.view_layer.update()
if 'save' in sys.argv:
 out=root/'场景总装/湖畔_骨骼盘坐_v019d.blend'
 assert not out.exists()
 s.render.filepath='//../渲染对照/V019/松肩盘坐.png'
 b.ops.wm.save_as_mainfile(filepath=str(out),compress=True,relative_remap=True)
