"""Place V007-inspired plant communities directly on the V014 web terrain."""
from pathlib import Path
from mathutils.bvhtree import BVHTree
from math import sin, cos, hypot, tau
import bpy, json, random, struct
root=Path(__file__).resolve().parents[2]/'demo/资产/模型'
out=root/'v020b'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/'v014/lake.glb'))
surfaces=[]
for name in ('Ground','Rocks'):
    obj=bpy.data.objects[name]
    surfaces.append(BVHTree.FromPolygons([obj.matrix_world@v.co for v in obj.data.vertices],
                        [p.vertices[:] for p in obj.data.polygons],all_triangles=True))
rng=random.Random(20074)
u=rng.uniform
rows=[]
def place(x,y,h,kind,delay,angle=None):
    if abs(x)>.77*(y+4.8) or (y<1.5 and hypot(x,y)<.83):return
    hits=[tree.ray_cast((x,y,12),(0,0,-1),20) for tree in surfaces]
    hit=max((v for v in hits if v[0] is not None),key=lambda v:v[0].z,default=None)
    if not hit:return
    p,n=hit[:2]
    if n.z<.54 or p.z<-.338 or p.z>4.6:return
    if y<1.6 and p.z>.6:return
    if hit is hits[1]:
        if kind==2:
            if sin(x*3+y*4)+cos(y*7-x)<1.37:return
            h*=.56
        elif kind in (3,4,5):return
    if kind==2 and y<2:h*=.76+.19*sin(5*x+3*y)
    if kind==3:h*=.76
    # Preserve the independently controlled V020a sprout.
    sx=1472+2012*x/(4.8+y)
    sy=974-2012*(p.z-1.07)/(4.8+y)
    if 1850<sx<2430 and 946<sy<1140:return
    if sy<645 or sy>1750:return
    rows.append((x,p.z,-y,h,u(0,tau) if angle is None else angle,delay,kind))
for x,z,ny,h,a,d,k in json.loads((out/'sites.json').read_text()):
    place(x,-ny,h,k,d,a)
# Short grass follows the meadow and wind corridors, leaving the seat open.
for i in range(29500):
    y=u(-1.35,1.6) if i<5800 else u(5,31)
    x=u(-.74,.74)*(y+4.8)
    patch=.46*sin(x*2.1+y*.9)+.38*cos(y*3.6-x)+.16*sin(x*6+y*4)
    if patch<u(-1.2,.36):continue
    place(x,y,u(.054,.15)*(1+.024*y)*(.97+.27*patch),2,u(.045,.245)+max(y,0)*.003,.3+.52*sin(x+y)+u(-.62,.62))
# Near-bank blades, broadleaf rosettes, flowers and young reed clumps.
for cx,cy,r in [(-2.55,.28,.91),(2.68,.25,.95),(-1.66,.9,.44),(1.96,.74,.54),
                (-6.8,11,2.1),(5,12,1.5),(-3,12,2.2),(8.7,14,2),(0,16,3.8)]:
    for i in range(68):
        x=cx+u(-r,r);y=cy+u(-r,r)
        kind=rng.choice([3,3,4,4,4,1,5])
        place(x,y,u(.13,.39)*(1 if cy<2 else 1.53),kind,u(.14,.37))
# Woody groups are sparse and asymmetric, as in V007 collections 13 and 17.
for x,y,h in [(-2.91,.52,.94),(-2.31,1.11,1.36),(3.14,.54,1.22),(2.68,.98,.74),
 (-11.5,14,2.84),(-9.5,18,2.13),(-15,26,3.7),(12,20,3.3),(16,26,3.6),(10,15,1.73),
 (-8.3,14,1.33),(-7,20,1.02),(5.9,26,2.15),(8.6,24,1.24),(8.7,19,2.61),(-4,17,.88),(3,14,.76)]:
    for j in range(4):
        place(x+u(-.3,.3),y+u(-.26,.26),h*(1 if not j else u(.34,.79)),6+j%3,u(.13,.28))
rows.sort(key=lambda p:p[2])
(out/'roots.bin').write_bytes(b''.join(struct.pack('<7f',*row) for row in rows))
print('roots',len(rows),[sum(row[-1]==i for row in rows) for i in range(9)])
