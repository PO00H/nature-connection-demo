"""本机 Chrome，自动与手动输入，无摄像头。根目录运行 python -X utf8 04_测试/湖岸共息_v020f.py。"""
import json
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def verify(browser, url, low=False):
    errors=[]
    page=browser.new_page(viewport={"width":1440,"height":900})
    page.on('pageerror', lambda e:errors.append(str(e)))
    page.on('console', lambda e:errors.append(e.text) if e.type=="error" else None)
    page.on('response',lambda r:errors.append(r.status) if r.status>=400 else None)
    page.add_init_script("""window.addEventListener('lakebreath',({detail:x})=>{
      window.x=x;
      if(!x.field)return;
      const a=x.field;
      window.peak=Math.max(window.peak||0,a.activeCount);
      window.bias=Math.max(window.bias||0,Math.abs(x.E-a.stored.reduce((p,s)=>p+s,0)));
    })""")
    page.goto(url+('&quality=low' if low else ''))
    page.wait_for_selector('body.ready',timeout=25000)
    ev=page.evaluate
    click=lambda id:page.click('#'+id)
    assert page.is_visible('#guide') and page.inner_text('#sample').endswith('V020f')
    ev("document.querySelector('#restart').click();document.querySelector('#pause').click()")
    ev("""()=>{let t=-1;window.addEventListener('lakebreath',function render(){
       if(x.time===t)return;t=x.time;
       if(t>=27.99){window.removeEventListener('lakebreath',render);return}
       queueMicrotask(()=>x.advance(.1,true))
    })}""")
    page.wait_for_function('window.x && x.time>=27.99',timeout=35000)
    page.wait_for_timeout(180)
    values=ev("[x.E,x.B,x.toBody,x.toRock,x.time,peak,bias,x.field.tier]")
    assert values[6]<1e-9 and 0<values[5]<24 and values[7]==(2 if low else 0),values
    assert ev("x.field.stored.every(v=>v>0)")
    # The fourth breath comes from the left. Set the boundary to zero so a
    # correct crop cannot hide the entire new path at low visual density.
    page.locator('#crossfade').fill('0')
    page.wait_for_function('x.field.visibleCount>0',timeout=3000)
    click("particles")
    page.wait_for_function("x.field.visibleCount===0")
    # The right-bank moss is static at a fixed breath time. Compare colours
    # premultiplied by alpha so nearly transparent fringe pixels have fair weight.
    still=ev("""async()=>{
      const ctx=document.querySelector('#spirit').getContext('2d');
      const pixels=()=>ctx.getImageData(1600,230,190,115).data;
      const start=pixels();
      let peak=0,covered=0;
      for(let i=3;i<start.length;i+=4)if(start[i]>45)covered++;
      for(let k=0;k<6;k++){
        await new Promise(done=>addEventListener('lakebreath',done,{once:true}));
        const now=pixels();
        let count=0;
        for(let i=0;i<start.length;i+=4){
          const a=start[i+3],b=now[i+3];
          if(Math.abs(a-b)>3||Math.abs(start[i+1]*a-now[i+1]*b)>3*255)count++;
        }
        peak=Math.max(peak,count);
      }
      return [covered,peak];
    }""")
    assert still[0]>400 and still[1]<=2,still
    click('particles')
    page.wait_for_function("x.field.visibleCount>0",timeout=3000)
    for percentage in [0,39,100,53]:
        page.locator('#crossfade').fill(str(percentage))
        page.wait_for_timeout(150)
    click('palmView')
    assert ev("""()=>{
       const box=s=>document.querySelector(s).getBoundingClientRect();
       const view=box('main'),base=box('main canvas');
       const aligned=(sel,x,y)=>{
        const c=box(sel);
        return Math.abs(c.x-base.x-x*base.width/2944)<1.5 &&
               Math.abs(c.y-base.y-y*base.height/1648)<1.5;
       };
       return base.width>1.5*view.width&&aligned('#spirit',384,818)&&aligned('#arms',1120,818)&&aligned('#actor',832,592);
    }"""),'放大掌心必须保持三层坐标对齐'
    click('palmView')
    assert ev("document.querySelector('#palmView').getAttribute('aria-pressed')==='false'")
    for _ in range(7):click('rootZoom')
    click('splitAir');click('compareAir')
    assert 'V020e' in page.inner_text('#sample')
    click('compareAir')
    assert 'V020f' in page.inner_text('#sample')
    page.click('[data-mode=empty]')
    page.wait_for_timeout(150)
    page.click('[data-mode=soft]')
    assert ev("[x.E,x.B,x.toBody,x.toRock,x.time]")==values[:5]
    click('perfToggle')
    assert page.locator('#habitats [data-zone]').count()==7
    page.wait_for_timeout(330)
    with page.expect_download() as result:
        click('saveMetrics')
    download=result.value
    assert download.suggested_filename.startswith('V020f-')
    stats=json.loads(download.path().read_text(encoding='utf-8'))['V020f调度']
    assert stats['在途记录峰值']>=stats['光点名额峰值']>=stats['可见光点峰值']>0,stats
    assert stats['最高降级档']==(2 if low else 0),stats
    click('particles')
    click('resetMetrics')
    page.wait_for_timeout(330)
    with page.expect_download() as result:
        click('saveMetrics')
    quiet=json.loads(result.value.path().read_text(encoding='utf-8'))['V020f调度']
    assert quiet['可见光点峰值']==0 and quiet['在途记录峰值']>0,quiet
    click('particles')
    click('perfToggle')
    page.uncheck('#auto')
    page.locator('#hold').hover()
    page.mouse.down();page.wait_for_timeout(1970)
    assert ev("x.phase==='in'&&x.toBody>0")
    page.mouse.up();page.wait_for_timeout(315)
    assert ev("x.toBody>0&&x.toRock>0")
    ev("document.querySelector('#restart').click();document.querySelector('#pause').click()")
    page.wait_for_timeout(180)
    assert ev("x.flights.length===0&&x.E===0&&x.field.stored.every(v=>v===0)&&x.field.activeCount===0")
    assert not ev("document.querySelector('main canvas').getContext('webgl2').getError()")
    page.close()
    assert not errors,errors[:4]
    print("降级" if low else "自动",values)
    return values

if __name__=='__main__':
    demo=Path(__file__).resolve().parents[1]/'demo'
    assert (demo/'lake-v020f.html').is_file(),'缺少 V020f 的同刻对照入口'
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(demo)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='chrome',headless=True)
            url=f'http://127.0.0.1:{server.server_port}/lake-v020f.html?rev=1&compare=1'
            high=verify(browser,url);low=verify(browser,url,True)
            assert high[:5]==low[:5] and low[5]<high[5]
            browser.close()
    finally:
        server.shutdown();server.server_close()
