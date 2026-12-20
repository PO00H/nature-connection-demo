"""Offline V014 placement. One small plot, attached to the left rock apron."""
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
rng=random.Random(201010)
u=rng.uniform
extension=False
rows=[]
def plant(x,y,h,delay,kind):
    if not (-5.18<x< (-.28 if extension else -1.23) and 10.32<y<15.45):return
    hits=[tree.ray_cast((x,y,8),(0,0,-1),12) for tree in trees]
    p,n,_,_=max([a for a in hits if a[0] is not None],key=lambda a:a[0].z)
    if p.z<-.323 or n.z<.62:return
    if hits[1][0] is not None and p.z==hits[1][0].z:
        if kind!=0 or rng.random()>.11:return
        h*=.45
    rows.append((x,p.z,-y,h,u(0,tau),delay,kind))
for i in range(6700):
    x=u(-5.17,-1.24);y=u(10.35,15.4)
    r=hypot((x+3.21)/1.98,(y-12.92)/2.52)
    patch=.44*sin(6*x+3*y)+.33*cos(9*y-4*x)+.23*sin(17*x+13*y)
    if r>.93+.14*patch or rng.random()>.75+.36*patch:continue
    plant(x,y,u(.64,1.54)*(1+.27*patch),u(.085,.26)+.07*r,0)
for x,y,h,kind in [(-4.04,13.76,.79,1),(-3.5,14.12,.51,2),(-3.18,11.64,.32,1),
                    (-2.14,12.85,.46,2),(-2.48,12.55,.37,1),(-4.34,14.2,1.22,3),
                    (-3.77,14.44,.96,3),(-2.04,13.12,.74,3)]:
    plant(x,y,h,u(.235,.31) if kind!=3 else u(.34,.405),kind)
for x,y,n in [(-2.8,11.27,8),(-3.65,13.66,6),(-1.86,12.18,5),(-3.1,12.1,4)]:
    for i in range(n):plant(x+u(-.24,.24),y+u(-.14,.14),u(.135,.255),u(.405,.55),4)
extension='--edge' in sys.argv
if extension:
    rows=[]
    rng.seed(201011)
    # A low tongue of grass following the water, broken by an exposed inlet.
    for i in range(3000):
        x=u(-2.07,-.29);y=u(10.5,14.45)
        t=(x+2.07)/1.78
        edge=12.58+.38*sin(4*x)-.23*t
        d=abs(y-edge)/(.52+1.15*(1-t))
        patch=.46*sin(9*x-4*y)+.31*cos(7*y+6*x)+.23*sin(18*x+11*y)
        if d>1+.18*patch or rng.random()>(.75+.31*patch)*min(1,t*3.8)*(1-.57*t):continue
        plant(x,y,u(.55,1.26)*(1-.52*t)*(.97+.22*patch),u(.12,.29)+.10*t,0)
    for x,y,h in [(-1.58,13.18,.44),(-1.24,12.97,.32),(-1.49,11.86,.24),
                  (-.94,12.44,.28),(-.79,12.32,.18),(-1.82,11.46,.29)]:
        plant(x,y,h,u(.24,.32),5)
    for x,y,n in [(-1.32,12.74,7),(-1.74,11.66,4),(-.71,12.22,3)]:
        for i in range(n):plant(x+u(-.13,.13),y+u(-.11,.11),u(.16,.29),u(.42,.54),4)
rows.sort(key=lambda row:row[2])
(out/('edge.bin' if extension else 'roots.bin')).write_bytes(b''.join(struct.pack('<7f',*row) for row in rows))
print('slope',len(rows),[sum(r[-1]==k for r in rows) for k in range(6)])
