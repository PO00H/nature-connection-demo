"""Check that the V021 left reference is the original V020g frame.
Stop the same exchange at one simulation step. Only sample the upper landscape
because the heart and refraction keep moving even during a breath pause.
"""
from 湖畔性能_v021 import serve, sync_playwright
from datetime import datetime,timezone

def view(browser,url):
    p=browser.new_page(viewport={'width':1280,'height':720})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    p.add_init_script("addEventListener('lakebreath',e=>window.xt=e.detail)")
    start=1800000000
    p.clock.install(time=datetime.fromtimestamp(start,tz=timezone.utc))
    p.clock.pause_at(datetime.fromtimestamp(start+1,tz=timezone.utc))
    p.goto(url)
    for _ in range(200):
        p.clock.run_for(16)
        if p.evaluate('!!window.xt'):break
        p.wait_for_timeout(75)
    assert p.evaluate('!!window.xt'),errors
    p.evaluate("""()=>{
     document.querySelector('#restart').click();
     document.querySelector('#pause').click();
     xt.advance(43.58,true);
    }""")
    p.clock.run_for(180)
    if 'v021.' in url:
        p.evaluate("document.querySelector('#compareAir').click()")
        p.clock.run_for(180)
        p.evaluate("document.querySelector('#perfToggle').click()")
        p.clock.run_for(1400)
        assert 'NaN' not in p.inner_text('#stats')
        for w,h in [(1280,720),(1366,768),(1440,900),(1920,1080)]:
            p.set_viewport_size({'width':w,'height':h})
            p.clock.run_for(130)
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth && document.documentElement.scrollHeight<=innerHeight"),(w,h)
    data=p.evaluate("""()=>{
     const c=document.createElement('canvas');c.width=368;c.height=206;
     const g=c.getContext('2d');g.drawImage(document.querySelector('main canvas'),0,0,368,206);
     return Array.from(g.getImageData(0,0,368,132).data);
    }""")
    assert not errors,errors
    p.close()
    return data

if __name__=='__main__':
    server=serve()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(channel='chrome',headless=True)
            url=f'http://127.0.0.1:{server.server_port}'
            a=view(b,url+'/lake-v020g.html')
            v=view(b,url+'/lake-v021.html')
            diff=sum(abs(x-y) for x,y in zip(a,v))/len(a)
            print('远岸及树冠对照平均绝对差',round(diff,4))
            assert diff<.1
            b.close()
    finally:
        server.shutdown();server.server_close()
