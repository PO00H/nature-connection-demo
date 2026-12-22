"""Real-time 135 s presenter test. No physical device is accessed."""
from 湖畔性能_v021 import serve,sync_playwright
import time, json
def verify(browser,url):
    p=browser.new_page(viewport={'width':1440,'height':900})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('response',lambda r:errors.append((r.url,r.status)) if r.status>=400 else None)
    p.on('console',lambda e:errors.append(e.text[:400]) if e.type=='error' else None)
    p.add_init_script("""(()=>{
     window.log22={data:[],last:0,deltas:[],lastCycle:0,maxShown:0,peakTier:0};
     addEventListener('lakebreath',({detail:x})=>{
      window.ledger=x;
      if(!x.autoTime)return;
      const z=log22,n=performance.now();
      if(z.last)z.deltas.push(n-z.last);
      z.last=n;
      if(z.lastCycle!==x.round){
       z.data.push([+x.autoTime.toFixed(2),+x.period.toFixed(3),+x.E.toFixed(4),x.beats,+x.heart.phase.toFixed(3)]);
       z.lastCycle=x.round;
      }
      z.maxShown=Math.max(z.maxShown,x.field.visibleCount);z.peakTier=Math.max(z.peakTier,x.field.tier);
     })
    })()""")
    try:
        p.goto(url)
        p.wait_for_function('!!window.ledger',timeout=36000)
        assert p.evaluate('!ledger.E&&!ledger.autoTime')
        p.click('#autoPlay')
        start=time.monotonic()
        for target in (5,30,60,90,120,135):
            p.wait_for_function('ledger.autoTime>='+str(target),timeout=40000,polling=200)
            print(target,p.evaluate("""[ledger.phase,ledger.period.toFixed(2),ledger.E.toFixed(3),
              document.querySelector('#timer').textContent,document.querySelector('#journey').textContent]"""),flush=True)
        duration=time.monotonic()-start
        result=p.evaluate("""()=>{
         const {data,deltas,maxShown,peakTier}=log22;
         deltas.sort((a,b)=>a-b);
         return {data,maxShown,peakTier,frames:deltas.length,p95:+deltas[Math.floor(.95*deltas.length)].toFixed(2),
          maxGap:+deltas.at(-1).toFixed(2),over55:deltas.filter(t=>t>55).length,
          gl:document.querySelector('main canvas').getContext('webgl2').getError()};
        }""")
        result['fps']=round(result['frames']/duration,2)
        print(json.dumps(result),flush=True)
        assert not errors and not result['gl'] and not result['maxShown']
        assert abs(duration-135)<2,(duration,'timer drift')
        assert p.inner_text('#timer')=='02:00 / 02:00'
        assert p.inner_text('#journey')=='节奏平稳'
        assert result['data'][-1][0]>120 and 8<result['data'][-1][1]<8.6
        assert p.evaluate('ledger.active && ledger.E>.4 && ledger.beats===10 && ledger.heart.source==="sim"')
    finally:
        if errors:print(errors[:3])
        p.close()
if __name__=='__main__':
    server=serve()
    try:
        with sync_playwright() as w:
            b=w.chromium.launch(channel='chrome',headless=True)
            verify(b,f'http://127.0.0.1:{server.server_port}/lake-v022.html')
            b.close()
    finally:
        server.shutdown();server.server_close()
