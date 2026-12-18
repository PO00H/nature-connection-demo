import bpy as b,os,math,numpy as np
from mathutils import Vector
b.ops.wm.open_mainfile(filepath=os.path.abspath('03_Blender工程/场景总装/湖畔_枯寂_v008.blend'),load_ui=False,use_scripts=False)
s=b.context.scene
cols={c.name.split('｜')[0]:c for c in s.collection.children}
import bmesh,ocd_2,random
from mathutils import noise
random.seed(134)
for k in ['04','19']:cols[k].hide_render=True
b.ops.object.select_all(action='DESELECT')
# Apply OCD to temporary centred copies. Transfer evaluated geometry only.
from mathutils import Matrix
rocks=list(cols['05'].objects)
for i in [0,10,11,20,30,40,45,50,53]:
 o=rocks[i];center=sum((Vector(x) for x in o.bound_box),Vector())/8
 tmp=o.copy();tmp.data=o.data.copy();s.collection.objects.link(tmp)
 tmp.data.transform(Matrix.Translation(-center));tmp.location=center
 tmp.select_set(True);b.context.view_layer.objects.active=tmp;b.context.view_layer.update()
 sub=tmp.modifiers.new('预细分','SUBSURF');sub.levels=2
 b.ops.object.modifier_apply(modifier=sub.name)
 s.dmgamnt.damage_amount=17.+(i%4)
 ocd_2.damage_on(b.context,type('Test',(),{'report':print})())
 tmp=b.context.object;b.context.view_layer.update()
 mesh=b.data.meshes.new_from_object(tmp.evaluated_get(b.context.evaluated_depsgraph_get()))
 mesh.transform(tmp.matrix_world)
 print('rock',i,len(mesh.vertices),flush=True)
 if len(mesh.vertices)>320:
  bm=bmesh.new();bm.from_mesh(mesh)
  bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00005)
  for e in bm.edges:e.smooth=True
  for f in bm.faces:f.smooth=True
  for _ in range(2):bmesh.ops.smooth_vert(bm,verts=list(bm.verts),factor=.34,use_axis_x=True,use_axis_y=True,use_axis_z=True)
  bm.normal_update();bm.to_mesh(mesh);bm.free();mesh.update()
  mesh.materials.clear();mesh.materials.append(o.data.materials[0])
  for f in mesh.polygons:f.use_smooth=True
  o.data=mesh;o['wear']='OCD'
 b.data.objects.remove(tmp,do_unlink=True)
 b.ops.object.select_all(action='DESELECT')
def arr(m,attr='co'):
 a=np.empty((len(m.vertices),3),'f');m.vertices.foreach_get(attr,a.ravel());return a
def split(o,edgesel,cuts):
 bm=bmesh.new();bm.from_mesh(o.data)
 es=[e for e in bm.edges if edgesel((e.verts[0].co+e.verts[1].co)*.5)]
 bmesh.ops.subdivide_edges(bm,edges=es,cuts=cuts,use_grid_fill=True)
 bm.normal_update();bm.to_mesh(o.data);bm.free();o.data.update()
mask=np.fromfile('demo/资产/模型/v012/wear.bin','u1').reshape(256,256,2)/255.
def wear(a,b,k):
 return mask[(b*255).astype(int)%256,(a*255).astype(int)%256,k]
# Bark grain follows the longitudinal direction of each limb. Suppress silhouette spikes.
for i,o in enumerate(list(cols['02'].objects)[:10]):
 split(o,lambda p:p.z<22 and p.z>-.5 and abs(p.x)<27 and p.y<64,1)
 m=o.data;a=arr(m);n=arr(m,'normal')
 x,y,z=a.T
 u=z if i in [0,6,8] else x
 v=x if i in [0,6,8] else z
 grain=v+.16*np.sin(u*1.36+y)+.06*np.sin(y*4.3+u*2.)
 channel=(.5+.5*np.sin(grain*13+y*4.3+np.sin(u*2.6)))**4
 pocket=np.minimum(1,wear(grain*.45+y*.21,u*.21,0)*5)
 chip=np.array([noise.noise(Vector((q[0]*2.3,q[1]*2.3,q[2]*2.3)),noise_basis='PERLIN_NEW') for q in a],dtype='f')
 strength=np.clip((23-z)*.18,0,1)*np.clip((30-np.abs(x))*.22,0,1)*np.clip((z+1)*.5,0,1)
 strength*=.68+.32*np.cos(u*.97+y*.83)
 delta=strength*(.092*chip-.108*channel-.13*pocket+.018)
 a+=n*delta[:,None];m.vertices.foreach_set('co',a.ravel());m.update()
 print('bark',o.name,len(a),delta.min(),delta.max(),flush=True)
g=cols['01'].objects[0]
split(g,lambda p:abs(p.x)<3.66 and -1.7<p.y<.87,10)
m=g.data;a=arr(m);x,y,z=a.T
im=b.data.images.load(os.path.abspath('03_Blender工程/烘焙_v013/plates.exr'))
W,H=im.size;im.colorspace_settings.name='Non-Color'
data=np.empty((H,W,4),'f');im.pixels.foreach_get(data.ravel())
print('plates',W,H,np.percentile(data[:,:,0],[1,5,50,95,99]))
def sample(dx,dy):
 return data[np.clip(((y+.36+dy)*H/4+H/2).astype(int),0,H-1),np.clip(((x+dx)*W/8+W/2).astype(int),0,W-1),0]
d=np.clip(1-sample(0,0),0,1)
for dx,dy in [(0,.003),(0,-.003),(.003,0),(-.003,0)]:d=np.maximum(d,.74*(1.-sample(dx,dy)))
factor=np.clip((3.6-abs(x))*4,0,1)*np.clip((.81-y)*6,0,1)*np.clip((y+1.62)*6,0,1)*np.clip((x*x+y*y-.18)*7,0,1)
dz=factor*(.0012-.018*d**1.45-.005*wear(x*2,y*2,1)*d+.0011*np.sin(48*x+np.sin(65*y)))
print('ground',len(a),dz.min(),dz.max(),(dz<-.004).sum(),flush=True)
assert (dz<-.004).sum()>1000
a[:,2]+=dz;m.vertices.foreach_set('co',a.ravel());m.update()
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('03_Blender工程/场景总装/湖畔_风化_v013.blend'))
