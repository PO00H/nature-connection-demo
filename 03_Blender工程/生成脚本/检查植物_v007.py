import bpy as b
from pathlib import Path
p=Path.cwd()/'素材_v007'
with b.data.libraries.load(str(next(p.rglob('*.blend')))) as (src,dst):dst.objects=src.objects
for o in dst.objects:print(o.name,o.rotation_euler[:],o.scale[:],len(o.data.uv_layers))
for im in b.data.images:
 if 'Opacity' in im.name or '_3.png' in im.name:print(im.name,im.depth,im.pixels[:4],im.colorspace_settings.name)
