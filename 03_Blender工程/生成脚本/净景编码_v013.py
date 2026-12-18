import bpy as b,sys,json,math,time
from pathlib import Path
from mathutils import Vector,Matrix
R=Path(__file__).resolve().parents[2]
A=R/'demo/资产/模型/v013';A.mkdir(exist_ok=True,parents=True)
b.ops.wm.open_mainfile(filepath=str(R/'03_Blender工程/场景总装/湖畔_风化_v013.blend'),load_ui=False,use_scripts=False)
s=b.context.scene;cam=s.camera;dg=b.context.evaluated_depsgraph_get()

cols={c.name.split('｜')[0]:c for c in s.collection.children}
for k in ('04','19'):cols[k].hide_render=True
import numpy as np,struct,zlib
D=R/'03_Blender工程/烘焙_v013'
def load(key):
 im=b.data.images.load(str(D/(key+'0001.exr')))
 w,h=im.size;a=np.empty((h,w,4),'f');im.pixels.foreach_get(a.ravel());b.data.images.remove(im)
 print(key,np.nanmin(a[:,:,:3]),np.nanmax(a[:,:,:3]),a[500,1000])
 return a[:,:,:3].copy()
def png(name,ar):
 a=np.rint(np.clip(ar,0,1)*255).astype('uint8');h,w,c=a.shape
 def block(t,d):return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
 d=b''.join(b'\0'+row.tobytes() for row in a[::-1])
 (A/(name+'.png')).write_bytes(b'\x89PNG\r\n\x1a\n'+block(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2 if c==3 else 6,0,0,0))+block(b'IDAT',zlib.compress(d,4))+block(b'IEND',b''))
albedo=load('albedo');z=load('solidZ')[:,:,0].clip(.1,450);fog=load('fog');lit=load('surface');sky=load('sky')
# Invert Beer extinction at the source depth, then evaluate it at web fragment depth.
x,y=np.meshgrid((np.arange(2944)+.5)/2944,(np.arange(1648)+.5)/1648)
d=np.sqrt(1+((x*2-1)/1.36666667)**2+((2*y-1+.182213)/2.44142)**2)
print('z',z[0,1472],z[200,1472],z[450,1472],z[824,1472])
ax=z/d
tau=(np.clip(ax-15.8,0,90)*.0057+np.clip(ax-73.8,0,172)*.008)*d
tau=np.minimum(tau,2.2).astype('f')
total=(lit+fog).clip(0);fog=np.minimum(fog.clip(0,.24),total);lit=total-fog
base=.055+.945*np.minimum(albedo,1)
E=lit.clip(0)*np.exp(tau[:,:,None])/base
png('base',np.dstack([np.sqrt(base),np.log2(z*10)/12.2]))
png('irradiance',np.log2(1+np.maximum(E,0)*32)/9)
png('scatter',np.sqrt(fog.clip(0)/.24))
png('sky',np.sqrt(sky.clip(0)))
N=64
v=(np.arange(N,dtype='f')/(N-1))**3*3
rgb=np.stack(np.broadcast_arrays(v[None,None,:],v[None,:,None],v[:,None,None]),axis=-1)
im=b.data.images.new('AgX LUT',N*N,N,float_buffer=True)
lut=np.ones((N,N,N,4),'f');lut[:,:,:,:3]=rgb;im.pixels.foreach_set(lut.ravel())
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB';s.render.image_settings.color_depth='8';s.render.dither_intensity=0
im.save_render(str(A/'agx.png'),scene=s)


png('normal',load('normal')*.5+.5)
png('ao',load('ao'))
