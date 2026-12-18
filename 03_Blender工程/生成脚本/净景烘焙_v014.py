import bpy as b,sys,json,math,time
from pathlib import Path
from mathutils import Vector,Matrix
R=Path(__file__).resolve().parents[2]
A=R/'demo/资产/模型/v014';A.mkdir(exist_ok=True,parents=True)
b.ops.wm.open_mainfile(filepath=str(R/'03_Blender工程/场景总装/湖畔_岩岸_v014.blend'),load_ui=False,use_scripts=False)
s=b.context.scene;cam=s.camera;dg=b.context.evaluated_depsgraph_get()

cols={c.name.split('｜')[0]:c for c in s.collection.children}
for k in ('04','19'):cols[k].hide_render=True
D=R/'03_Blender工程/烘焙_v014';D.mkdir(exist_ok=True)
p=b.context.preferences.addons['cycles'].preferences;p.compute_device_type='OPTIX';p.get_devices()
for dev in p.devices:dev.use=dev.type=='OPTIX'
if any(dev.use for dev in p.devices):s.cycles.device='GPU'
s.cycles.samples=88;s.cycles.use_denoising=True
s.render.resolution_percentage=100
s.use_nodes=True;nt=s.node_tree;nt.nodes.clear()
v=s.view_layers[0]
for prop in ['use_pass_z','use_pass_diffuse_color','use_pass_emit','use_pass_environment','use_pass_glossy_direct','use_pass_glossy_indirect']:setattr(v,prop,True)
v.cycles.use_pass_volume_direct=True;v.cycles.use_pass_volume_indirect=True
v.use_pass_normal=True;v.use_pass_ambient_occlusion=True
rl=nt.nodes.new('CompositorNodeRLayers')
print([o.name for o in rl.outputs if o.enabled],flush=True)
def combine(op,a,d):
 n=nt.nodes.new('CompositorNodeMixRGB');n.blend_type=op;n.inputs[0].default_value=1
 nt.links.new(a,n.inputs[1]);nt.links.new(d,n.inputs[2]);return n.outputs[0]
out=nt.nodes.new('CompositorNodeOutputFile');out.base_path=str(D);out.format.file_format='OPEN_EXR';out.format.color_depth='16';out.format.color_mode='RGB';out.file_slots.clear()
def save(name,socket):
 port=out.file_slots.new(name);nt.links.new(socket,port)
def clean(src):
 n=nt.nodes.new('CompositorNodeDenoise');nt.links.new(src,n.inputs[0]);return n.outputs[0]
fog=clean(combine('ADD',combine('ADD',rl.outputs['VolumeDir'],rl.outputs['VolumeInd']),rl.outputs['Emit']))
save('fog',fog);save('albedo',rl.outputs['DiffCol']);save('depth',rl.outputs['Depth']);save('sky',rl.outputs['Env'])
save('surface',combine('SUBTRACT',rl.outputs['Image'],fog))
save('normal',rl.outputs['Normal']);save('ao',clean(rl.outputs['AO']))
b.ops.render.render()
