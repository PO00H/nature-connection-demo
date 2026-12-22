"""Verify the V021 page without a webcam or physical heart sensor."""
import json
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from 湖岸共息_v020f import Quiet

def verify(browser,url,low=False):
    p=browser.new_page(viewport={'width':1440,'height':900})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('response',lambda r:errors.append(r.status) if r.status>=400 else None)
    p.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    p.add_init_script("""addEventListener('lakebreath',({detail:q})=>{
      window.x=q;
      window.peak=Math.max(window.peak||0,q.field.visibleCount);
    })""")
    p.goto(url+('&quality=low' if low else ''))
    p.wait_for_selector('body.ready',timeout=35000)
    ev=p.evaluate
    click=lambda name:p.click('#'+name)
    assert 'V020g' in p.inner_text('#sample') and 'V021' in p.inner_text('#sample')
    assert p.is_visible('#guide') and p.get_attribute('#particles','aria-pressed')=='false'
    ev("document.querySelector('#restart').click();document.querySelector('#pause').click()")
    # At a fixed exchange step, compare projections of the same tree. Avoid
    # the independently animated water and heart when comparing stationary pixels.
    def step(t):
        ev("t=>x.advance(t-x.time,true)",t)
        p.wait_for_timeout(180)
    def divide(v):
        p.locator('#crossfade').fill(str(v))
        p.wait_for_timeout(190)
    def leaf():
        return ev("""()=>{
          const c=document.createElement('canvas');c.width=368;c.height=206;
          const g=c.getContext('2d');g.drawImage(document.querySelector('main canvas'),0,0,c.width,c.height);
          return Array.from(g.getImageData(0,0,368,138).data);
        }""")
    step(19.58)
    assert ev("peak===0&&x.field.visibleCount===0&&x.wind.samples.some(v=>v>.6)")
    assert ev("x.field.tier")== (2 if low else 0)
    divide(100);old=leaf()
    divide(0);new=leaf()
    diff=sum(abs(a-b) for a,b in zip(old,new))/len(old)
    assert .04<diff<5,('两版需有局部差异，保留树冠层次',diff)
    divide(50);both=leaf()
    for left in (True,False):
        ref=old if left else new
        shifts=[abs(a-b) for i,(a,b) in enumerate(zip(both,ref))
                if ((i//4)%368<181 if left else (i//4)%368>187)]
        assert sum(shifts)/len(shifts)<.26,('对照分界失准',left,sum(shifts)/len(shifts))
    divide(0)
    step(23.52)
    def palm():
        return ev("""()=>{
          const g=document.getElementById('arms').getContext('2d');
          return [1281,1663].map(u=>{
            const px=g.getImageData(u-1120-35,1288-818-20,70,40).data;
            let total=0;
            for(let i=3;i<px.length;i+=4)total+=px[i];
            return Math.round(total/2800);
          });
        }""")
    hands=palm()
    assert min(hands)>6 and ev("peak===0"),('关粒子时双手仍需有反射光',hands)
    divide(100)
    old_hands=palm()
    assert all(a>b for a,b in zip(old_hands,hands)),(old_hands,hands)
    divide(50)
    split=palm()
    assert split==[old_hands[0],hands[1]],(split,hands,old_hands)
    before=ev("[x.E,x.B,x.time,x.toRock,x.toBody,...x.wind.samples]")
    click('palmView');divide(60)
    assert ev("document.querySelector('main').classList.contains('palms')")
    click('palmView')
    for _ in range(7):click('rootZoom')
    click('splitAir');click('compareAir')
    assert 'V020g' in p.inner_text('#sample')
    click('compareAir')
    assert 'V021' in p.inner_text('#sample')
    p.click('[data-mode=empty]');p.wait_for_timeout(180)
    assert ev("x.field.visibleCount===0")
    p.click('[data-mode=soft]')
    assert ev("[x.E,x.B,x.time,x.toRock,x.toBody,...x.wind.samples]")==before
    click('particles');p.wait_for_function("x.field.visibleCount>0",timeout=3000)
    click('particles');p.wait_for_function("x.field.visibleCount===0")
    click('perfToggle')
    p.wait_for_function("document.querySelector('#quota').textContent.includes('V021')")
    p.wait_for_function("document.querySelector('#stats').textContent.includes('FPS')",timeout=4500)
    with p.expect_download() as saved:
        click('saveMetrics')
    summary=json.loads(saved.value.path().read_text(encoding='utf-8'))
    assert 'V021调度' in summary and 'V020g调度' not in summary
    assert summary['V021调度']['可见光点峰值']==0
    assert len(summary['湖景分段']['stages'])==9
    p.select_option('#rate','60')
    p.wait_for_timeout(400)
    p.select_option('#rate','30')
    click('perfToggle')
    click('wind')
    assert p.get_attribute('#wind','aria-pressed')=='false'
    assert p.get_attribute('#particles','aria-pressed')=='false'
    assert min(palm())>6
    click('wind')
    p.uncheck('#auto');p.locator('#hold').hover()
    p.mouse.down();p.wait_for_timeout(1940);p.mouse.up();p.wait_for_timeout(214)
    assert ev("x.phase==='out'&&x.toBody>.001&&x.toRock>.001")
    p.wait_for_timeout(850)
    assert ev("""()=>{
        const w=x.wind.samples;
        return w[2]+w[3]>.6 && w[20]+w[21]>.18 && x.field.visibleCount===0;
    }"""),'短吸结束后应有向内的余波和向外的新呼气'
    click('pause')
    click('splitAir')
    p.locator('#crossfade').focus()
    p.keyboard.press('ArrowLeft')
    assert p.locator('#crossfade').input_value()=='59.5'
    p.keyboard.press('Escape')
    assert not p.is_visible('#guide')
    click('focus')
    p.keyboard.down('Space');p.wait_for_timeout(260)
    assert ev("x.phase==='in'&&x.active")
    p.keyboard.up('Space');p.wait_for_timeout(160)
    assert ev("x.phase==='out'&&x.active")
    p.keyboard.press('Escape')
    assert p.is_visible('#restart')
    ev("document.querySelector('#restart').click();document.querySelector('#pause').click()")
    p.wait_for_timeout(180)
    assert ev("x.wind.samples.every(v=>v===0)&&x.E===0&&x.flights.length===0")
    assert ev("document.querySelector('main canvas').getContext('webgl2').getError()") == 0
    p.close()
    assert not errors,errors[:3]
    print('low' if low else 'normal','mean change',round(diff,3),'palm alpha',hands,'balance',before[:5])
    return before

if __name__=='__main__':
    root=Path(__file__).resolve().parents[1]/'demo'
    assert (root/'lake-v021.html').exists(),'缺少 V021 与 V020g 滑动对照页面'
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(channel='chrome',headless=True)
            url=f'http://127.0.0.1:{server.server_port}/lake-v021.html?rev=1&compare=1'
            assert verify(b,url)==verify(b,url,True)
            b.close()
    finally:
        server.shutdown();server.server_close()
