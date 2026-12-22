"""V022 synthetic camera endurance. Feed the pre-existing project's clay
front view to real offline MediaPipe models. No physical devices accessed."""
import argparse,base64,json,time
from 湖畔性能_v021 import ROOT,sync_playwright,serve,measure
from 汇报交互_v022 import FAKE
SOURCE=ROOT/'01_设计/三视图/盘坐人物/NC_19_盘坐男性白模三视图_v001.png'
VIDEO=FAKE.replace("c.width=480;c.height=360","c.width=640;c.height=480").replace(
    "let id=setInterval(()=>{g.fillStyle='#152330';g.fillRect(0,0,480,360)},65);",
    """const src=new Image();src.src=window.front22;await src.decode();
    const draw=()=>{g.fillStyle='#fff';g.fillRect(0,0,640,480);
      g.drawImage(src,0,0,742,763,87,0,466,480)};
    draw();
    let id=setInterval(draw,50);""").replace('c.captureStream(15)','c.captureStream(20)')
def test(b,url,seconds):
    p=b.new_page(viewport={'width':1440,'height':900})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('response',lambda r:errors.append([r.status,r.url]) if r.status>=400 else None)
    p.on('console',lambda e:errors.append(e.text[:400]) if e.type=='error' and e.text.strip()!='INFO: Created TensorFlow Lite XNNPACK delegate for CPU.' else None)
    p.add_init_script(VIDEO)
    ev=p.evaluate
    def wait(s,ms=6500):p.wait_for_function(s,timeout=ms)
    def click(k):p.click('#'+k,timeout=6000)
    def esc():p.keyboard.press('Escape');wait("!document.querySelector('dialog').open")
    try:
        p.goto(url)
        wait('!!window.q22',40000)
        print('Ready ms',ev('Math.round(performance.now())'),flush=True)
        ev('src=>{window.fakeCam="stream";window.front22=src}',"data:image/png;base64,"+base64.b64encode(SOURCE.read_bytes()).decode('ascii'))
        click('heartMenu');click('connect')
        wait("document.body.dataset.heart==='pending'")
        ev("""()=>{sendRate(72);
            window.virtual22=setInterval(()=>sendRate(Math.round(72+4*Math.sin(q22.autoTime*.057))),1000)}""")
        wait("q22.heart.source==='ble'")
        esc();click('cameraMenu');click('start')
        wait('!document.querySelector("#reset").hidden',32000)
        p.check('#inputOn')
        wait("document.getElementById('info').textContent.includes('五指追踪')",14000)
        p.wait_for_timeout(2100)
        print('Fixture:',ev("[document.getElementById('handTag').textContent,document.getElementById('confidence').textContent,document.getElementById('info').textContent,document.getElementById('tracking').textContent]"),flush=True)
        esc()
        wait("document.getElementById('monitor').hidden&&!document.getElementById('inputOn').checked")
        assert ev("!calls[0].audio")
        ev("""()=>{window.xt=q22;window.long22=[];
            window.stats22={fail:0,pose:0,count:0,hands:[0,0,0],peakTier:0};
            addEventListener('lakebreath',({detail:x})=>{
              const d=stats22;
              d.count++;
              d.peakTier=Math.max(d.peakTier,x.field.tier);
              if(x.heart.source!=='ble'||!mockStream.active)d.fail++;
              const m=document.getElementById('info').textContent.match(/五指追踪 (\\d)\\/2/);
              if(m){d.pose++;d.hands[Number(m[1])]++}
            });
            new PerformanceObserver(list=>{for(const e of list.getEntries())long22.push(e.duration)}).observe({type:'longtask'});
        }""")
        ev(measure)
        click('autoPlay')
        t0=time.monotonic()
        for t in sorted(set([seconds]+list(range(60,seconds,60)))):
            p.wait_for_function('q22.autoTime>='+str(t),timeout=77000,polling=180)
            print(t,ev("""[q22.period.toFixed(3),q22.beats,document.getElementById('tracking').textContent,
                 document.getElementById('info').textContent,q22.E.toFixed(3),document.getElementById('timer').textContent,
                 document.getElementById('packetAge').textContent]"""),flush=True)
            assert not errors,errors
        elapsed=time.monotonic()-t0
        result=ev("({...sample21(),...stats22,longTasks:long22.length,gl:document.querySelector('main canvas').getContext('webgl2').getError()})")
        result.pop('profile',None);result['elapsed']=round(elapsed,2)
        print(json.dumps(result,ensure_ascii=False),flush=True)
        assert not result['fail'] and not result['gl'] and result['pose']>.95*result['count'],result
        assert abs(elapsed-seconds)<max(1.5,seconds*.01)
        if seconds>=120:assert ev("q22.active && q22.assist && q22.E>.45")
        ev('clearInterval(virtual22)')
        click('cameraMenu');click('start')
        wait("!mockStream.active && req.stop===1")
        esc();ev("watchTest.gatt.disconnect()")
        wait("q22.heart.source==='lost'")
        assert ev("q22.active && q22.heart.bpm===null")
        assert not errors,errors
    finally:
        if errors:print(errors[:3])
        p.close()

if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--seconds',type=int,default=480)
    n=args.parse_args().seconds
    s=serve()
    try:
        with sync_playwright() as w:
            b=w.chromium.launch(channel='chrome',headless=True)
            try:test(b,f'http://127.0.0.1:{s.server_port}/lake-v022.html',n)
            finally:b.close()
    finally:s.shutdown();s.server_close()
