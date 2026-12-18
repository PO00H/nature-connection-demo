import bpy as b,os,math,numpy as np
from mathutils import Vector
b.ops.wm.open_mainfile(filepath=os.path.abspath('03_Blender工程/场景总装/湖畔_枯寂_v008.blend'),load_ui=False,use_scripts=False)
s=b.context.scene
cols={c.name.split('｜')[0]:c for c in s.collection.children}
g=b.data.objects['NC_01_Ground_A']
m=g.data.materials[0].copy()
nt=m.node_tree
h=next(n for n in nt.nodes if n.type=='BUMP' and abs(n.inputs['Distance'].default_value-.012)<.001).inputs['Height'].links[0].from_socket
emit=nt.nodes.new('ShaderNodeEmission');nt.links.new(h,emit.inputs[0]);nt.links.new(emit.outputs[0],next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL').inputs[0])
for o in s.objects:o.hide_render=o!=g
g.data.materials[0]=m
print('ground',g.matrix_world, [tuple(v.co) for v in list(g.data.vertices)[:3]])
s.camera.hide_render=False;s.camera.matrix_world=__import__('mathutils').Matrix.Translation((0,-.36,10))
s.camera.data.type='ORTHO';s.camera.data.ortho_scale=8.;s.camera.data.shift_x=s.camera.data.shift_y=0
s.render.resolution_x=3072;s.render.resolution_y=1536;s.render.resolution_percentage=100
s.cycles.samples=1;s.cycles.use_denoising=False;s.use_nodes=False;s.render.filter_size=.1
s.render.image_settings.file_format='OPEN_EXR';s.render.image_settings.color_depth='16'
s.render.filepath=os.path.abspath('03_Blender工程/烘焙_v013/plates.exr')
b.ops.render.render(write_still=True)
