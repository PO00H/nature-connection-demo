"""Blender 4.5 background material export. Read only, no blend is saved.

Use --background --factory-startup --disable-autoexec --python-exit-code 1
--python 03_Blender工程/生成脚本/树皮流向_v020e.py from the repository root.
V014 locked lens. Project the BarkFlow corners with perspective correction,
including vertices split by the cylindrical UV seam. Write three data channels,
not a coloured beauty pass. The web shader provides the animated lighting.
"""
from pathlib import Path
import json
import math
import struct
import zlib

import bpy
from mathutils import Matrix
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / '03_Blender工程'
WEB = ROOT / 'demo/资产/模型'
W, H = 2944, 1152  # Only the top part of the 2944 x 1648 camera frustum.


def bark_flow():
    bpy.ops.wm.open_mainfile(filepath=str(SRC/'场景总装/湖畔_岩岸_v014.blend'),
                             load_ui=False, use_scripts=False)
    scene = bpy.context.scene
    group = next(c for c in scene.collection.children if c.name.startswith('02｜'))
    items = [o for o in group.objects if o.type=='MESH' and not o.hide_render and o.visible_camera]
    # Reproduce the exact web LOD used by 净景导出_v014.py in memory.
    for obj in items:
        mod = obj.modifiers.new('Web LOD','DECIMATE')
        mod.ratio = .15
        mod.use_collapse_triangulate = True
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    up = Matrix.Rotation(-math.pi/2, 4, 'X')
    pts, tris, flow, start = [], [], [], 0
    for obj in items:
        o = obj.evaluated_get(graph)
        m = o.data
        matrix = np.array(up @ o.matrix_world, dtype='f')
        pos = np.empty((len(m.vertices),3),'f')
        m.vertices.foreach_get('co', pos.ravel())
        pts.append(pos @ matrix[:3,:3].T + matrix[:3,3])
        corners = np.empty((len(m.loops),2),'f')
        m.uv_layers['BarkFlow'].data.foreach_get('uv',corners.ravel())
        f = np.empty((len(m.loop_triangles),3),'i')
        m.loop_triangles.foreach_get('vertices', f.ravel())
        tris.append(f+start)
        m.loop_triangles.foreach_get('loops', f.ravel())
        flow.append(corners[f])
        start += len(pos)

    raw = (WEB/'v014/lake.glb').read_bytes()
    end = 20+int.from_bytes(raw[12:16],'little')
    doc = json.loads(raw[20:end])
    elder = next(mesh for mesh in doc['meshes'] if mesh['name']=='Elder')['primitives'][0]

    def attribute(index, kind):
        a = doc['accessors'][index]
        view = doc['bufferViews'][a['bufferView']]
        offset = end+8+view.get('byteOffset',0)+a.get('byteOffset',0)
        return np.frombuffer(raw,kind,view['byteLength']//4,offset).reshape(-1,3)

    points, faces = np.vstack(pts), np.vstack(tris)
    glb = attribute(elder['attributes']['POSITION'],'<f4')
    assert glb.shape==points.shape and np.allclose(glb,points,atol=1e-5,rtol=0), 'Vertex order changed'
    assert np.array_equal(attribute(elder['indices'],'<u4'),faces), 'Triangle order changed'
    print('Elder:',len(items),'limbs,',len(points),'vertices,',len(faces),'triangles match V014')
    return points,faces,np.vstack(flow)


def project(points,faces,uv):
    meta = json.loads((WEB/'v014/scene.json').read_text(encoding='utf8'))
    assert meta['width']==W and meta['height']==1648
    proj = np.asarray(meta['projection'])
    view = np.linalg.inv(np.asarray(meta['matrix']))
    world = np.column_stack((points,np.ones(len(points))))
    clip = world @ (proj@view).T
    screen = (clip[:,:2]/clip[:,3:]+[1,-1])*[W*.5,-824]
    # Loop over bounding boxes in batches. Only interpolate material data
    # for the nearest surface, with a shared reciprocal depth buffer.
    uv_map = np.zeros((H*W,2),'f')
    zbuffer = np.zeros(H*W,'f')
    for start in range(0,len(faces),2048):
        tri = faces[start:start+2048]
        p = screen[tri]
        low = np.maximum(0,np.floor(p.min(1))).astype(int)
        high = np.minimum([W,H],np.ceil(p.max(1))).astype(int)
        wd,ht = np.maximum(0,high-low).T
        num = wd*ht
        if not np.any(num):
            continue
        k = np.repeat(np.arange(len(tri)),num)
        cursor = np.arange(num.sum())-np.repeat(np.cumsum(num)-num,num)
        x = low[k,0]+cursor%wd[k]
        y = low[k,1]+cursor//wd[k]
        ax,ay = p[:,0,:].T
        bx,by = (p[:,1]-p[:,0]).T
        cx,cy = (p[:,2]-p[:,0]).T
        det = bx*cy-cx*by
        det[abs(det)<1e-10] = np.nan
        u = ((x+.5-ax[k])*cy[k]-(y+.5-ay[k])*cx[k])/det[k]
        v = ((y+.5-ay[k])*bx[k]-(x+.5-ax[k])*by[k])/det[k]
        ok = (u>=0)&(v>=0)&(u+v<=1)
        at = (y*W+x)[ok]
        u,v,k = u[ok],v[ok],k[ok]
        weights = np.column_stack((1-u-v,u,v))/clip[tri[k],3]
        z = weights.sum(1).astype('f')
        np.maximum.at(zbuffer,at,z)
        front = zbuffer[at]==z
        xy = np.einsum('ij,ijk->ik',weights[front],uv[k[front]+start])
        uv_map[at[front]] = xy/z[front,None]
    keep = np.flatnonzero(zbuffer>0)
    return keep,uv_map[keep].T


def material(name, luminance=False):
    # Use the original encoded component values for both maps. This is a
    # contrast signal, not the linear reflectance of the original albedo.
    image = bpy.data.images[name+'.jpg']
    image.colorspace_settings.name = "Non-Color"
    w,h = image.size
    assert (w,h)==(2048,2048)
    pixels = np.empty((h,w,4),'f')
    image.pixels.foreach_get(pixels.ravel())
    if luminance:
        return pixels[:,:,:3] @ np.array([.30,.55,.15],'f')
    return pixels[:,:,0].copy()


def lookup(texture, u, v, mip):
    step = 2**mip
    n = len(texture)//step
    table = texture.reshape(n,step,n,step).mean((1,3))
    # Blender's native data is ordered from the bottom of the texture.
    x,y = (u*n-.5)%n,(v*n-.5)%n
    a,b = x.astype(int)%n, y.astype(int)%n
    fx,fy = x-np.floor(x),y-np.floor(y)
    c,d = (a+1)%n,(b+1)%n
    return ((table[b,a]*(1-fx)+table[b,c]*fx)*(1-fy)+
            (table[d,a]*(1-fx)+table[d,c]*fx)*fy)


def bake(keep,flow):
    u,v = flow
    diffuse = material('Diffuse',True)
    displacement = material('Displacement')
    # Combine the existing Willow channels at two scales. A broad grain
    # follows the same seam and the fine fibres enrich the silvery ridges.
    x = u*.56+.036*np.sin(5.1*v)+.014*np.sin(13.1*v+np.sin(6.4*u))
    y = v*.58+.043*np.sin(1.81*u+.24*v)
    print("Source value percentiles",np.percentile(diffuse,[5,50,95]),np.percentile(displacement,[5,50,95]))
    fine = lookup(diffuse,u,v,3)
    broad = lookup(diffuse,x,y,2)
    h = lookup(displacement,x,y,2)
    height = .41*lookup(displacement,u,v,3)+.59*h
    # Directional derivative with a soft clamp. A missing neighbour at the
    # silhouette must not produce a bright edge around every single branch.
    canvas = np.full(H*W,np.nan,'f')
    canvas[keep] = height
    plus = np.roll(canvas,W-1)[keep]
    minus = np.roll(canvas,1-W)[keep]
    relief = np.clip(np.nan_to_num(minus-plus),-.23,.23)
    grain = .51*fine+.49*broad
    # Centre on the measured Willow median, leaving room for both bright
    # crests and the shadow side of the furrows at 8-bit precision.
    silver = .5+(grain-.215)*5.0+relief*1.48
    fissure = .49+(height-.423)*1.65+(broad-.20)*.91
    stain = lookup(displacement,u*.27+.036*np.sin(v*7),v*.21,3)
    stain = .49+(stain-.43)*1.48+.47*(h-.43)
    data = np.column_stack((silver,fissure,stain))
    data = np.clip(np.rint(255*data),1,255).astype('u1')
    print('Visible pixel count',len(keep),'percentiles',np.percentile(data,[5,25,50,75,95],axis=0))
    rgb = np.zeros((W*H,3),'u1')
    rgb[keep] = data
    return rgb.reshape(H,W*3)


def png(path,pixels):
    # Store untagged linear data. No display transform or premultiplied alpha.
    def chunk(tag,data):
        return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data))
    head = struct.pack('>2I5B',W,H,8,2,0,0,0)
    body = np.column_stack((np.zeros(H,'u1'),pixels)).tobytes()
    blob = (b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',head)+
            chunk(b'IDAT',zlib.compress(body,6))+chunk(b'IEND',b''))
    path.write_bytes(blob)
    print('Wrote',path,len(blob),'bytes')


if __name__ == '__main__':
    png(WEB/'v020e/willow.png',bake(*project(*bark_flow())))
