"""Extract the approved left patch and its foreground extension from original V007 meshes, without rendering."""
from pathlib import Path
import bpy, random, math, struct
from mathutils.bvhtree import BVHTree
src=Path(__file__).with_name('湖畔林光_v007.py')
base=src.parents[2]/'demo/资产/模型'
out=base/'v020b/foreground'
out.mkdir(exist_ok=True)
env={'__file__':str(src),'__name__':'__main__'}
exec(compile(src.read_text().split("group('26｜")[0],str(src),'exec'),env)
groups={c.name.split('｜')[0]:c for c in bpy.context.scene.collection.children}
bpy.ops.import_scene.gltf(filepath=str(base/'v014/lake.glb'))
ground=bpy.data.objects['Ground']
bvh=BVHTree.FromPolygons([ground.matrix_world@v.co for v in ground.data.vertices],
                          [p.vertices[:] for p in ground.data.polygons],all_triangles=True)
rng=random.Random(731)
def left_distance(x,y):
    # Overlapping patches at the edge of the seat, preserving the open centre.
    d=min(math.hypot((x-cx)/rx,(y-cy)/ry) for cx,cy,rx,ry in
          [(-2.32,.19,.71,.77),(-1.73,-.19,.68,.52),(-1.26,-.49,.38,.29),(-1.95,.56,.42,.48)])
    d+=.09*math.sin(13*x+4*y)+.08*math.cos(18*y-7*x)
    return d

def anchor(x,y):
    d=left_distance(x,y)
    if d>1.08 or d>.70 and rng.random()<(d-.70)*2.48:return
    p=bvh.ray_cast((x,y,3),(0,0,-1),6)[0]
    if p is None or p.z<-.20:return
    return p,.042+.20*max(0,d)+rng.uniform(0,.17)
def xyz(v):return (v.x,v.z,-v.y)
def extension(x,y):
    if y>1.52 or abs(x)>.76*(y+4.8):return
    # Leave a softly scalloped clearing around the crossed legs.
    seat=math.hypot(x/.99,(y+.045)/.86)+.046*math.sin(8*x+3*y)+.025*math.cos(15*y-6*x)
    if seat<1.03:return
    # Feather into the approved study without doubling its interior.
    join=left_distance(x,y) if -3.2<=x<=-.78 else 2.
    if join<.74 or rng.random()>min(1,(join-.74)/.32):return
    patch=.5+.23*math.sin(6*x+3*y)+.17*math.cos(11*y-4*x)+.10*math.sin(17*x+13*y)
    if rng.random()>min(1,(seat-1.03)*5.5)*(.5+.62*patch):return
    p=bvh.ray_cast((x,y,3),(0,0,-1),6)[0]
    if p is None or p.z<-.2:return
    return p,.07+.17*(1-patch)+.055*math.cos(3*x-y)+rng.uniform(.02,.17)

def export(anchor,extra):
    prefix_out='rim_' if extra else ''
    blades=[]
    for key,prefix,n,width in [('10','风向草坪',10,2),('24','逐风折叶',21,3)]:
        for ob in groups[key].objects:
            if not ob.name.startswith(prefix):continue
            vs=ob.data.vertices
            for i in range(0,len(vs),n):
                root=(vs[i].co+vs[i+width-1].co)*.5
                if not extra and (root.x>-.78 or root.x< -3.2):continue
                site=anchor(root.x,root.y)
                if not site:continue
                p,birth=site
                angle=rng.uniform(-.86,.86) if rng.random()<.8 else rng.uniform(-3,3)
                length=rng.uniform(.79,1.21)
                shade=rng.uniform(.77,1.12)*(.88 if ob.data.materials[0]==env['grass'] else 1.08)
                p.z-=.006
                blades.append((p.y,struct.pack('<8f',*xyz(p),birth,angle,length,shade,width)+
                   b''.join(struct.pack('<3f',*xyz(vs[j].co-root)) for j in range(i,i+n))))
    (out/(prefix_out+'blades.bin')).write_bytes(b''.join(row for _,row in sorted(blades,reverse=True)))
    print('blades',len(blades),flush=True)
    cards={}
    for ob in groups['25'].objects:
        x,y,z=ob.location
        if not extra and x>-.85:continue
        site=anchor(x,y)
        if not site:continue
        p,birth=site
        me=ob.data
        mat=me.materials[0].name
        if mat not in ['Grass_A','Grass_B','Grass_C']:continue
        me.calc_loop_triangles()
        data=cards.setdefault(mat,[])
        p.z-=ob.scale.z*.095
        for tri in me.loop_triangles:
            for j in tri.loops:
                v=ob.matrix_world.to_3x3()@me.vertices[me.loops[j].vertex_index].co
                data.append(struct.pack('<10f',*xyz(p),*xyz(v),*me.uv_layers.active.data[j].uv,birth,ob.scale.z))
    for mat,rows in cards.items():
        (out/(prefix_out+mat+'.bin')).write_bytes(b''.join(rows))
        if extra:continue
        letter=mat[-1]
        for suffix,tag in [('_2' if letter=='C' else '','color'),('_3' if letter=='C' else '_Opacity','mask')]:
            if mat=="Grass_B" and tag=="mask":continue  # identical V020a mask
            im=next(i for i in bpy.data.images if i.name.startswith('Grass_Clumps_'+letter+suffix+'.png'))
            (out/(mat+'_'+tag+'.png')).write_bytes(im.packed_file.data)
    print('cards',[(m,len(v)) for m,v in cards.items()],flush=True)

export(anchor,False)
rng.seed(7307)
export(extension,True)
