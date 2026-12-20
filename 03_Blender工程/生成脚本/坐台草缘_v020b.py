"""Sample just the transition belt inside the approved rev7 meadow."""
import bpy, math, random, struct
from mathutils.bvhtree import BVHTree
from pathlib import Path
base=Path(__file__).resolve().parents[2]/'demo/资产/模型'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(base/'v014/lake.glb'))
ground=bpy.data.objects['Ground']
bvh=BVHTree.FromPolygons([ground.matrix_world@v.co for v in ground.data.vertices],
                          [p.vertices[:] for p in ground.data.polygons],all_triangles=True)
rng=random.Random(20078)
roots=[]
for i in range(5400):
    x=rng.uniform(-1.34,1.34); z=rng.uniform(-.94,1.20)
    d=math.hypot(x/.99,(z-.045)/.86)+.046*math.sin(8*x-3*z)+.025*math.cos(15*z+6*x)
    if d>1.27 or math.hypot(x/.60,z/.43)<1.0:continue
    cluster=.5+.25*math.sin(18*x+8*z)+.25*math.cos(28*z-14*x)
    strength=max(0,min(1,(d-.58+.19*(cluster-.5))/.55))
    if rng.random()>strength*(.22+.88*cluster)*min(1,(1.27-d)*6):continue
    p=bvh.ray_cast((x,-z,3),(0,0,-1),6)[0]
    if p is None or p.z<-.16:continue
    roots.append(struct.pack('<4f',x,p.z-.0018,z,strength))
# Fine irregular runners at the hem, short enough to keep the silhouette clear.
for i in range(4100):
    x=rng.uniform(-.93,.93); z=rng.uniform(-.45,.87)
    r=math.hypot(x/.42,z/.21)
    if r<1 or math.hypot(x,z)>.91:continue
    vein=math.sin(18*x+5*z+1.6*math.cos(14*z))+math.cos(31*z-8*x)
    if rng.random()>.29+.19*vein:continue
    p=bvh.ray_cast((x,-z,3),(0,0,-1),6)[0]
    if p is None or p.z<-.16:continue
    strength=.02+.29*min(1,(r-1)*.55)*rng.uniform(.4,1)
    roots.append(struct.pack('<4f',x,p.z-.001,z,strength))
(base/'v020b/foreground/edge9.bin').write_bytes(b''.join(roots))
print('edge',len(roots))
