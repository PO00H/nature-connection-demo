"""V014 full middle shore. View rays select visible terrain only."""
from pathlib import Path
from math import sin,cos,tau,hypot
import bpy,random,struct,sys
from mathutils.bvhtree import BVHTree
base=Path(__file__).resolve().parents[2]/'demo/资产/模型'
out=base/'v020b/slope'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(base/'v014/lake.glb'))
trees=[]
for name in ('Ground','Rocks','Elder'):
    o=bpy.data.objects[name]
    trees.append(BVHTree.FromPolygons([o.matrix_world@v.co for v in o.data.vertices],
                       [p.vertices[:] for p in o.data.polygons],all_triangles=True))
import json
meta=json.loads((base/'v014/scene.json').read_text())
f=824*meta['projection'][1][1]
horizon=824*(1+meta['projection'][1][2])
rng=random.Random(202004)
u=rng.uniform
rows=[]
focus='--focus' in sys.argv
def plant(a,b,h,delay,kind):
    if not 1<a<2943 or not 809<b<1250:return
    if 1910<a<2210 and 965<b<1150:return
    if 1410<a<1540 and kind not in (0,4,8):return
    hits=[tree.ray_cast((0,-4.8,1.07),((a-1472)/f,1,(horizon-b)/f),39) for tree in trees]
    valid=[(d,i,p,n) for i,(p,n,_,d) in enumerate(hits) if p]
    if not valid:return
    _,surface,p,n=min(valid)
    if surface==2 or p.z<-.319 or n.z<.54 or not 4<p.y<28:return
    if surface==1:
        if n.z<.64 or (kind==0 and rng.random()>.58):return
        h*=.83 if kind else .78
    if kind==8:
        # Height in camera pixels for the additional meadow. Use the actual blade mesh at runtime.
        h*= (4.8+p.y)/f
    elif 1400<a<1544:h*=.46
    if kind!=0 and b-f*h/(4.8+p.y)<765:return
    rows.append((p.x,p.z,-p.y,h,u(0,tau),delay,kind))
infill='--infill' in sys.argv
margin='--margin' in sys.argv
if focus:
    rng.seed(202007)
    # Interleaved grass and hummocks; leave narrow irregular soil seams, not a central clearing.
    for cx,cy,w,d,count in [(922,1039,123,54,133),(1122,1051,136,80,158),
        (1292,1036,159,59,196),(1399,1094,123,58,217),(1478,1014,178,39,219),
        (1544,1080,114,70,207),(1698,1050,150,72,143),(1822,1050,88,70,114)]:
        for _ in range(count):
            a=cx+u(-w,w);b=cy+u(-d,d)
            r=hypot((a-cx)/w,(b-cy)/d)
            patch=.52*sin(.045*a+.074*b)+.31*cos(.081*b-.038*a)+.17*sin(.154*a+.063*b)
            if r>1+.14*patch or rng.random()>.83+.28*patch:continue
            span=u(7,17)
            length=u(13,23)*(1.03+.32*patch-.26*r)
            onset=u(.135,.282)
            for _ in range(rng.randint(8,16)):
                x=a+u(-span,span);y=b+u(-.46*span,.46*span)
                plant(x,y,length*u(.61,1.29),onset+u(-.036,.037),8)
elif margin:
    # Find crossings on the V014 ground itself. Root some tussocks in shallow water.
    rng.seed(202006)
    def floor(x,y):
        p=trees[0].ray_cast((x,y,6),(0,0,-1),12)[0]
        return p.z if p else -2
    for j in range(560):
        angle=u(-1.54,1.54)
        dx,dy=sin(angle),cos(angle)
        lo,hi=0.,12.
        for _ in range(14):
            m=(lo+hi)*.5
            if floor(m*dx,5.1+m*dy)<-.35:lo=m
            else:hi=m
        cx,cy=hi*dx,5.1+hi*dy
        a=1472+f*cx/(4.8+cy)
        if not -12<a<2956 or 1910<a<2205:continue
        patch=.52*sin(cx*3.7+cy*2.1)+.31*cos(cx*8.25-cy*3.16)+.17*sin(cx*16+cy*10)
        if rng.random()>.52+.5*patch:continue
        spread=u(.075,.255)
        for _ in range(rng.randint(5,13)):
            x=cx+u(-spread,spread);y=cy+u(-spread,spread)
            z=floor(x,y)
            if not -.462<z<-.255 or not 5.1<y<13.95:continue
            sx=1472+f*x/(4.8+y)
            if not 0<sx<2944 or 1910<sx<2205:continue
            hits=[tree.ray_cast((x,y,6),(0,0,-1),12)[0] for tree in trees[1:]]
            if any(p and p.z>z+.012 for p in hits):continue
            height=u(.084,.246)*(1+.31*patch)+max(0,-.35-z)
            if 1390<sx<1550:height*=.59
            rows.append((x,z,-y,height,u(0,tau),u(.135,.36),7))
    # Small satellite colonies in low shelves of the bed, leaving water between stands.
    for sx,sy,radius,count in [(1114,1161,9,10),(1684,1163,8,9),(2302,1186,10,8),
            (2420,1193,12,14),(2540,1208,14,14),(2604,1216,9,8),
            (2686,1225,19,18),(2715,1236,8,6),(2767,1249,14,14),(2865,1267,14,10)]:
        for _ in range(count):
            a=sx+u(-radius,radius);b=sy+u(-radius*.29,radius*.29)
            depth=1.42*f/(b-horizon);x=(a-1472)*depth/f;y=depth-4.8
            z=floor(x,y)
            if not -.58<z<-.36:continue
            if any(p and p.z>z+.012 for p in (tree.ray_cast((x,y,6),(0,0,-1),12)[0] for tree in trees[1:])):continue
            rows.append((x,z,-y,u(.08,.185)-.35-z,u(0,tau),u(.17,.34),7))
elif infill:
    # Rooted tufts on the bare ramp, and smaller colonies at other breaks in the bank.
    rng.seed(202005)
    for cx,cy,w,h,tilt,count in [
        (2520,1122,214,58,-.24,365),(2736,1079,201,77,-.34,412),
        (2672,1152,238,41,.125,365),(2884,1176,114,65,.12,157),
        (2342,1145,130,31,-.10,124),(1643,1115,204,42,-.05,202),
        (1288,1095,195,40,.05,162),(1444,1029,219,26,0,127),
        (87,1139,145,89,-.25,163),(462,1066,231,48,-.12,145),
        (812,1043,173,43,.05,114),(2347,953,186,38,-.19,84)]:
        for _ in range(count):
            dx=u(-w,w);dy=u(-h,h)
            a=cx+dx;b=cy+dy+tilt*dx
            r=hypot(dx/w,dy/h)
            fold=.52*sin(.061*a+.078*b)+.31*cos(.084*b-.038*a)+.17*sin(.15*a+.035*b)
            if r>1+.12*fold or rng.random()>.87+.25*fold:continue
            scale=(1.09-.46*r+.29*fold)*u(.81,1.27)
            start=u(.102,.228)+.064*r
            for _ in range(rng.randint(7,14)):
                plant(a+u(-10,10),b+u(-5,5),scale*u(.64,1.38),start+u(-.026,.064),0)
            if rng.random()<.15:plant(a,b,scale*u(.065,.142),start+.09,6)
else:
    # Irregular groups on shelving rock, the open foreshore, then the back terrace.
    patches=[
     (41,1151,102,105,820),(153,1056,110,46,470),(282,1036,157,44,830),
     (458,1070,140,62,940),(658,1043,124,39,810),(805,1011,158,38,710),
     (405,836,166,26,510),(139,814,163,27,520),(860,1079,128,32,460),
     (1104,1000,135,33,790),(1281,1029,165,34,1030),(1463,1001,161,32,820),
     (1516,1114,151,35,1000),(1619,1083,97,39,1030),(1750,1108,118,41,1270),
     (1672,1021,121,49,1280),(1822,1007,117,50,1140),(1902,1056,71,42,530),
     (1940,917,114,38,550),(2134,936,113,43,610),(2334,978,94,34,450),
     (2376,826,140,26,475),(2614,836,182,37,520),(2787,968,143,67,1650),
     (2889,1082,115,113,1660),(2703,1137,184,45,1450),(2878,1202,125,47,990)]
    for cx,cy,w,h,count in patches:
        tilt=u(-.19,.19)
        for _ in range(count):
            dx=u(-w,w);dy=u(-h,h)
            a=cx+dx;b=cy+dy+tilt*dx
            r=hypot(dx/w,dy/h)
            field=.49*sin(.062*a+.073*b)+.34*cos(.135*b-.044*a)+.17*sin(.182*a+.163*b)
            if r>1+.19*field or rng.random()>.76+.38*field-.23*r:continue
            plant(a,b,u(.66,1.66)*(1.1-.48*r+.22*field),u(.095,.265)+.08*r+.049*(b<1020),0)
    # Select staggered woody silhouettes; never scale a complete stand as one unit.
    for a,b,h,k in [(40,1088,.59,1),(93,1067,.38,2),(289,1037,.39,1),(445,1058,.41,2),
     (728,1038,.53,1),(822,1004,.86,3),(1126,1004,.69,1),(1191,1014,1.1,3),
     (1240,1020,.64,2),(1331,1028,.48,1),(1576,1036,.51,1),(1648,1012,.83,2),
     (1722,1032,.64,1),(1794,1019,1.11,3),(1812,1056,.46,1),(1715,1100,.29,2),
     (1945,917,.56,1),(2224,955,.39,2),(2742,975,.48,1),(2825,950,.74,3),
     (2881,985,.55,2),(2863,1094,.36,1),(2711,1131,.24,2)]:
        for _ in range(10):
            old=len(rows)
            plant(a+u(-18,18),b+u(-9,9),h,u(.335,.398) if k==3 else u(.231,.32),k)
            if len(rows)>old:break
    for a,b in [(32,1182),(316,1042),(556,1065),(704,1049),(987,1019),(1244,1033),
                (1616,1081),(1764,1128),(1820,1030),(2260,966),(2792,984),(2789,1143),(2922,1180)]:
        for i in range(3):plant(a+u(-24,24),b+u(-8,8),u(.16,.395),u(.218,.329),5)
        for i in range(rng.randint(4,10)):plant(a+u(-29,29),b+u(-12,12),u(.123,.254),u(.45,.58),4)
    # Build small tufts only on proven ledges. Recast the satellites to avoid floating tips.
    anchors=[r for r in rows if r[6]==0 and (r[0]<-4.9 or r[2]<-15.8 or (r[0]>4.2 and r[1]>.78))]
    for x,y,z,h,a,delay,_ in anchors:
        if rng.random()>.32:continue
        cx=1472+f*x/(4.8-z);cy=horizon+f*(1.07-y)/(4.8-z)
        for _ in range(13):
            plant(cx+u(-9,9),cy+u(-4,4),u(.84,1.95),delay+u(-.024,.04),0)
    # Stagger woody plants on the back shelf and avoid the figure's silhouette.
    for cx,cy,h,k in [(692,1037,.64,2),(763,1024,.97,3),(1151,1006,.88,1),
                       (1302,1025,.71,1),(1615,1004,1.18,3),(1840,1014,.78,1),
                       (1931,921,.79,1),(2706,955,.62,1)]:
        for _ in range(45):
            old=len(rows)
            plant(cx+u(-42,42),cy+u(-15,15),h,u(.33,.389) if k==3 else u(.255,.295),k)
            if len(rows)>old:break
rows.sort(key=lambda r:r[2])
(out/('focus.bin' if focus else 'margin.bin' if margin else 'infill.bin' if infill else 'middle.bin')).write_bytes(b''.join(struct.pack('<7f',*r) for r in rows))
print('focus' if focus else 'margin' if margin else 'infill' if infill else 'middle',len(rows),[sum(r[-1]==i for r in rows) for i in range(9)])
