"""Rebuild V007 in an empty Blender process. Keep original .blend files untouched."""
from pathlib import Path
import bpy
import json
src=Path(__file__).with_name('湖畔林光_v007.py')
out=src.parents[2]/'demo/资产/模型/v020b'
env={'__file__':str(src),'__name__':'__main__'}
exec(compile(src.read_text().split('if final:b.context.preferences')[0],str(src),'exec'),env)
s=bpy.context.scene
groups={c.name.split('｜')[0]:c for c in s.collection.children}
# The original Fab slope and distant fern placements remain live in Three.js.
sites=[]
for key in ('26','27'):
    for o in groups[key].objects:
        x,y,z=o.location
        if y<4 or abs(x)>.76*(y+4.8):continue
        sites.append([round(v,5) for v in (x,z,-y,o.scale.z,o.rotation_euler.z,.09+.16*min(1,y/36),int(key=='27'))])
(out/'sites.json').write_text(json.dumps(sites,separators=(',',':')))
print('V007 sites',len(sites),sum(r[-1] for r in sites),flush=True)
