"""Blender 4.5 background export. Does not write a .blend or change source assets."""
import bpy as b
from pathlib import Path
import json, shutil
from mathutils import Vector
root=Path(__file__).resolve().parents[2]
assets=root/'03_Blender工程/素材_v007'
out=root/'demo/资产/模型/v020a'
out.mkdir(exist_ok=True)
data={}
def export(key,objects,grass=False):
    coords=[]
    for ob in objects:
        matrix=ob.matrix_basis.to_3x3() if grass else ob.matrix_world
        coords.extend(matrix@v.co for v in ob.data.vertices)
    low,high=min(p.z for p in coords),max(p.z for p in coords)
    origin=Vector([.5*(min(p[i] for p in coords)+max(p[i] for p in coords)) if grass else 0 for i in range(2)]+[low])
    vertices=[];indices=[];lookup={};offset=0
    for ob in objects:
        mesh=ob.data
        mesh.calc_loop_triangles()
        for tri in mesh.loop_triangles:
            for i in tri.loops:
                v=(coords[offset+mesh.loops[i].vertex_index]-origin)/(high-low)
                uv=mesh.uv_layers.active.data[i].uv
                row=tuple(round(f,5) for f in (v.x,v.z,-v.y,uv.x,uv.y))
                if row not in lookup:
                    lookup[row]=len(lookup)
                    vertices.extend(row)
                indices.append(lookup[row])
        offset+=len(mesh.vertices)
    data[key]=dict(vertices=vertices,indices=indices)
    print(key,len(lookup),len(indices)//3,[round(max(abs(v) for v in vertices[i::5]),3) for i in range(3)])
with b.data.libraries.load(str(next(assets.rglob('Grass_For_Games.blend')))) as (src,dst):
    dst.objects=['Grass_Jumbled_Low_Dense']
grass=dst.objects[0]
export('grass',[grass],True)
for n in grass.data.materials[0].node_tree.nodes:
    if n.type=='TEX_IMAGE' and 'Opacity' in n.image.name:
        (out/'grass.png').write_bytes(n.image.packed_file.data)
b.ops.object.select_all(action='DESELECT')
b.ops.import_scene.fbx(filepath=str(next(assets.rglob('*.fbx'))))
parts=sorted([o for o in b.context.selected_objects if o.type=='MESH'],key=lambda o:o.name)
assert len(parts)==10
export('fern',parts)
shutil.copyfile(next(assets.rglob('PM3D_ZSphere_1_TXTR.png')),out/'fern.png')
(out/'plants.json').write_text(json.dumps(data,separators=(',',':')))
