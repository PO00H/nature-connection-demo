"""Measure the direction of the visible response on the composited lake and hands.

Use a matched replay with only the travelling signal muted as the control.
No real sensors. Camera projection, environmental growth, waves, particles,
lighting and heart settings remain the same on the two replays.
"""
from datetime import datetime,timezone
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from 湖岸共息_v020f import Quiet

capture="""muted=>{
 const x=window.measuredExchange;
 document.getElementById("restart").click();
 if(muted)x.wind.step=()=>{};
 const c=document.createElement('canvas');c.width=736;c.height=412;
 const g=c.getContext('2d',{willReadFrequently:true});
 const layers=['main canvas','#spirit','#actor','#arms'].map(s=>document.querySelector(s));
 // Anchor locations in a 736 by 412 reduction of the actual render.
 const rects=[
   [310,314,23,13],[257,310,45,14],[215,295,78,12],
   [195,258,109,25],[203,202,122,39],[193,111,109,59],[161,12,105,69]
 ];
 window.rows=[];
 let next=40.0;
 addEventListener('lakebreath',({detail:x})=>{
   if(x.time<next-.0001)return;
   next+=.096;
   queueMicrotask(()=>{
    g.globalCompositeOperation='source-over';
    g.drawImage(layers[0],0,0,736,412);
    for(let i=1;i<4;i++){
     const el=layers[i],r=el.getBoundingClientRect(),box=layers[0].getBoundingClientRect();
     g.globalCompositeOperation=i===2?'source-over':'screen';
     g.drawImage(el,(r.left-box.left)*736/box.width,(r.top-box.top)*412/box.height,
        r.width*736/box.width,r.height*412/box.height);
    }
    const px=g.getImageData(0,0,736,412).data;
    const cells=rects.map(([x,y,w,h])=>{
     let R=0,G=0,B=0,white=0;
     for(const l of [x,736-x-w]){
      for(let j=y;j<y+h;j++){
       for(let p=(736*j+l)*4;p<(736*j+l+w)*4;p+=4){
        R+=px[p];G+=px[p+1];B+=px[p+2];
        if(Math.max(px[p],px[p+1],px[p+2])>250)white++;
       }
      }
     }
     return [R,G,B,white].map(a=>a/(w*h*2));
    });
    rows.push([x.time,x.phase,x.field.visibleCount,cells]);
   });
 });
 x.advance(32,true);
}"""

def replay(b,url,muted):
    p=b.new_page(viewport={'width':1104,'height':618})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    p.add_init_script("addEventListener('lakebreath',e=>window.measuredExchange=e.detail)")
    start=1800000000
    p.clock.install(time=datetime.fromtimestamp(start,tz=timezone.utc))
    p.clock.pause_at(datetime.fromtimestamp(start+1,tz=timezone.utc))
    p.goto(url)
    for _ in range(200):
        p.clock.run_for(16)
        if p.evaluate('!!window.measuredExchange'):break
        p.wait_for_timeout(75)
    assert p.evaluate('!!window.measuredExchange'),errors[:2]
    assert p.evaluate("window.measuredExchange.time")==0
    p.evaluate(capture,muted)
    p.clock.run_for(16000)
    rows=p.evaluate('rows')
    assert p.evaluate("document.querySelector('main canvas').getContext('webgl2').getError()")==0
    assert not errors,errors[:2]
    p.close()
    assert len(rows)>80
    return rows

def verify(plain,live):
    frames=[]
    assert len(plain)==len(live)
    for a,b in zip(plain,live,strict=True):
        assert a[:3]==b[:3] and b[2]==0
        if not 40<=b[0]<48:continue
        cells=[]
        for before,after in zip(a[3],b[3]):
            rgb=[after[i]-before[i] for i in range(3)]
            cells.append((sum(d*w for d,w in zip(rgb,[.24,.66,.10])),rgb[0]-rgb[2],after[3]))
        frames.append((round(b[0]-40,3),b[1],cells))
    assert len(frames)>=80
    weak=[]
    for phase in ('out','in'):
        data=[(t,c) for t,p,c in frames if p==phase]
        print(phase,'光照响应峰值时刻 / 亮度变化 / 红蓝差变化 / 通道接近饱和的比例')
        order=[]
        for i,name in enumerate('掌心 近水 远水 岸线 根际 树枝 林隙'.split()):
            # Average three adjacent readings to separate a moving reflection
            # from the lake's shorter specular glints. Retain the raw maximum
            # for the clipping check on all frames.
            idx=max(range(1,len(data)-1),key=lambda j:sum(row[1][i][0] for row in data[j-1:j+2]))
            t,c=data[idx]
            bright,hue,_=c[i]
            peak=max(a[i][2] for _,a in data)
            print(name,t,round(bright,2),round(hue,2),round(peak,4))
            order.append(t)
            assert (hue>0)==(phase=='out'),(phase,name,'色温走向相反')
            if bright<=7.5:weak.append((phase,name,bright))
            assert peak<.035,(phase,name,'局部高光溢出过多',peak)
        if phase=='in':order.reverse()
        assert all(b-a>=.09 for a,b in zip(order,order[1:])),('方向失序',order)
    assert not weak,('远近变化不够清晰',weak)

if __name__=='__main__':
    demo=Path(__file__).resolve().parents[1]/'demo'
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(demo)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(channel='chrome',headless=True)
            url=f'http://127.0.0.1:{server.server_port}/lake-v021.html?rev=1'
            verify(replay(b,url,True),replay(b,url,False))
            b.close()
    finally:
        server.shutdown();server.server_close()
