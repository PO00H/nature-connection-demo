"""在独立 Blender 4.5 后台运行。保留 V014 和已有 V019，禁止覆盖。"""
from pathlib import Path
from mathutils import Matrix
from math import pi
import bpy

root = Path(__file__).resolve().parents[1]
out = root / '场景总装/湖畔_盘坐_v019.blend'
src = root / '素材_v019/冥想人像3d模型.fbx'
if out.exists():
    raise FileExistsError(out)
bpy.ops.wm.open_mainfile(filepath=str(root / '场景总装/湖畔_岩岸_v014.blend'),
                         use_scripts=False, load_ui=False)
scene = bpy.context.scene
old = [c for c in scene.collection.children if c.name.startswith(('04｜','19｜'))]
assert len(old) == 2
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.import_scene.fbx(filepath=str(src), use_anim=False)
obj, = bpy.context.selected_objects
assert obj.type == 'MESH' and len(obj.data.vertices) == 5673
col = bpy.data.collections.new('19B｜盘坐人物 · V019')
scene.collection.children.link(col)
col.objects.link(obj)
for other in list(obj.users_collection):
    if other != col:
        other.objects.unlink(obj)
for c in old:
    c.hide_render = c.hide_viewport = True
obj.name = 'NC_19_Seated_A_v019'
mesh = obj.data
mesh.name = 'GEO_19_Seated_A'
# 原 FBX 的前方为 +X。保持等比，在 Z 轴转向湖心，腰部移至原坐点附近。
mesh.transform(Matrix.Translation((0,.08,0)) @ Matrix.Rotation(pi/2,4,'Z') @ obj.matrix_world)
obj.matrix_world = Matrix.Identity(4)
mesh.materials.clear()
mesh.materials.append(bpy.data.materials['盘坐｜炭灰衣影'])
for f in mesh.polygons:
    f.use_smooth = True
mesh.update()
bpy.context.view_layer.update()
ground = bpy.data.objects['NC_01_Ground_A'].evaluated_get(bpy.context.evaluated_depsgraph_get())
assert ground.matrix_world == Matrix.Identity(4)
obj.shape_key_add(name='Basis')
fit = obj.shape_key_add(name='坐台贴合 · 仅裤脚底部')
for v in fit.data:
    x,y,z = v.co
    if z >= .055:
        continue
    hit,p,_,_ = ground.ray_cast((x,y,1),(0,0,-1))
    assert hit
    t = min(1,max(0,(.055-z)/.04))
    v.co.z += t*t*(3-2*t)*(max(-.018,min(.012,p.z))-.003)
fit.value = 1
obj['源文件'] = '//../素材_v019/冥想人像3d模型.fbx'
scene.render.filepath = '//../渲染对照/V019/湖畔_盘坐_v019.png'
assert all(i.packed_file for i in bpy.data.images if i.source=='FILE')
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
bpy.ops.wm.save_as_mainfile(filepath=str(out),compress=True,relative_remap=True)
