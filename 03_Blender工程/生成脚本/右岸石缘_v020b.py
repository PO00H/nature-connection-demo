"""V014 right-bank transition. View rays select visible terrain only."""
from pathlib import Path
from math import sin,cos,tau,hypot
import bpy,random,struct,sys
from mathutils.bvhtree import BVHTree
base=Path(__file__).resolve().parents[2]/'demo/资产/模型'
out=base/'v020b/slope'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(base/'v014/lake.glb'))
trees=[]
for name in ('Ground','Rocks'):
    o=bpy.data.objects[name]
    trees.append(BVHTree.FromPolygons([o.matrix_world@v.co for v in o.data.vertices],
                       [p.vertices[:] for p in o.data.polygons],all_triangles=True))
import json
meta=json.loads((base/'v014/scene.json').read_text())
f=824*meta['projection'][1][1]
horizon=824*(1+meta['projection'][1][2])
rng=random.Random(201012)
u=rng.uniform
rows=[]
def plant(a,b,h,delay,kind):
    if a<2165 or a>2700:return
    hits=[tree.ray_cast((0,-4.8,1.07),((a-1472)/f,1,(horizon-b)/f),32) for tree in trees]
    valid=[(d,i,p,n) for i,(p,n,_,d) in enumerate(hits) if p]
    if not valid:return
    _,rock,p,n=min(valid)
    if p.z<-.319 or n.z<.62 or not 7.6<p.y<13.7:return
    if rock:
        if kind!=0 or rng.random()>.16:return
        h*=.41
    rows.append((p.x,p.z,-p.y,h,u(0,tau),delay,kind))
# Interleaved shelves connected by fine tufts. Leave a notch of damp soil.
for cx,cy,w,h,count in [(2328,1129,116,35,925),(2444,1094,120,34,1000),(2553,1038,119,55,1510)]:
    for _ in range(count):
        a=cx+u(-w,w);b=cy+u(-h,h)-.16*(a-cx)
        r=hypot((a-cx)/w,(b-cy+.16*(a-cx))/h)
        noise=.47*sin(.083*a+.052*b)+.33*cos(.14*b-.053*a)+.2*sin(.21*a+.11*b)
        if r>.94+.15*noise or rng.random()>.71+.37*noise:continue
        plant(a,b,u(.58,1.28)*(1.09-.52*r+.22*noise),u(.115,.25)+.09*r,0)
for a,b,h,k in [(2282,1124,.16,5),(2370,1117,.25,5),(2401,1096,.24,5),
                (2497,1071,.31,5),(2572,1040,.29,5),(2610,1020,.32,1),
                (2528,1031,.46,1),(2561,1010,.62,3)]:
    plant(a,b,h,u(.25,.32) if k!=3 else .385,k)
for a,b,n in [(2340,1133,5),(2483,1085,6),(2593,1037,4)]:
    for _ in range(n):plant(a+u(-15,15),b+u(-6,6),u(.105,.195),u(.425,.55),4)
# Small fans of fine grass cross the main belt at different angles.
for cx,cy,w,h,n in [(2237,1148,75,20,420),(2338,1158,32,24,160),
                    (2431,1123,45,34,235),(2542,1097,30,40,195),
                    (2653,1017,52,35,135),(2481,1031,32,24,110)]:
    for _ in range(n):
        a=u(-1,1);b=u(-1,1)
        r=hypot(a,b)
        if r>1 or rng.random()>1-.75*r:continue
        plant(cx+w*a,cy+h*b+.22*w*a,u(.39,.98)*(1-.58*r),u(.14,.30),0)
rows.sort(key=lambda r:r[2])
(out/'right.bin').write_bytes(b''.join(struct.pack('<7f',*r) for r in rows))
print('right',len(rows),[sum(r[-1]==i for r in rows) for i in range(6)])
