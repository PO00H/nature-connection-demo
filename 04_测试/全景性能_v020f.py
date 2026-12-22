"""V020e/f/g 同机位性能复测。python -X utf8 04_测试/全景性能_v020f.py --seconds 60
默认 e 和 f 各 480 秒。传 --version fg --particles off 对照两版无粒子画面。使用本机 Chrome 与 Python Playwright，模拟心率和呼吸。
只输出汇总值，不启用摄像头。滑动版额外分区绘制，需单独传 --compare。
"""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
import json
import math
from pathlib import Path
from statistics import median
from threading import Thread
from playwright.sync_api import sync_playwright
from 湖岸共息_v020f import Quiet

observe = """()=>{
 const probe={x:null,active:false,last:0,gaps:0,maxGap:0,flight:0,slots:0,shown:0,tier:0,
              longTasks:0,longest:0,raf:[]};
 window.probe=probe;
 new PerformanceObserver(entries=>{
    for(const e of entries.getEntries())if(probe.active && e.startTime>=probe.start){
       probe.longTasks++;probe.longest=Math.max(probe.longest,e.duration);
    }
 }).observe({type:'longtask'});
 addEventListener('lakebreath',({detail:x})=>{
   probe.x=x;
   if(!probe.active)return;
   const now=performance.now();
   if(probe.last){
     const d=now-probe.last;
     if(d>54.9)probe.gaps++;
     probe.maxGap=Math.max(probe.maxGap,d);
   }
   probe.last=now;
   probe.flight=Math.max(probe.flight,x.flights.length);
   if(x.field){
     probe.slots=Math.max(probe.slots,x.field.activeCount);
     probe.shown=Math.max(probe.shown,x.field.visibleCount);
     probe.tier=Math.max(probe.tier,x.field.tier);
   }
 });
}"""

def sample(browser,url,seconds,particles):
    page=browser.new_page(viewport={'width':1440,'height':900})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    page.on('response',lambda r:errors.append(r.status) if r.status>=400 else None)
    page.add_init_script('('+observe+')()')
    page.goto(url)
    page.wait_for_selector('body.ready',timeout=30000)
    ready=page.evaluate("Math.round(performance.now())")
    enabled=lambda:page.get_attribute('#particles','aria-pressed')=='true'
    if particles!='default' and enabled()!=(particles=='on'):
        page.click('#particles')
    print('精气粒子', '开' if enabled() else '关',flush=True)
    cdp=page.context.new_cdp_session(page)
    cdp.send('Performance.enable')
    def task():
        return next(v['value'] for v in cdp.send('Performance.getMetrics')['metrics'] if v['name']=='TaskDuration')
    page.click('#perfToggle')
    page.evaluate("""()=>{
     document.querySelector('#restart').click();document.querySelector('#resetMetrics').click();
     probe.start=performance.now();probe.active=true;
     let last;
     requestAnimationFrame(function step(t){
       if(last)probe.raf.push(t-last);
       last=t;if(probe.raf.length<300)requestAnimationFrame(step);
     });
    }""")
    start=task()
    print(url, '就绪',ready,'ms',flush=True)
    for s in [v for v in [8,32,60,120,180,240,300,360,420] if v<seconds]+[seconds]:
        page.wait_for_function('probe.x.time>='+str(s),timeout=math.ceil((s+45)*1300),polling=500)
        row=page.evaluate("""()=>{
          const {x,raf,start,flight,slots,shown,tier,gaps,longTasks,longest}=probe;
          return {t:+x.time.toFixed(2),stats:document.querySelector('#stats').textContent,
            dt:(performance.now()-start)/1000,raf,flight,slots,shown,tier,gaps,
            maxGap:+probe.maxGap.toFixed(1),longTasks,longest};
        }""")
        row['raf间隔ms']=round(median(row.pop('raf')),3)
        row['主线程任务占比%']=round(100*(task()-start)/row.pop('dt'),2)
        heap=cdp.send('Runtime.getHeapUsage')
        row['堆MiB']=round(heap['usedSize']/1048576,2)
        row['外部存储MiB']=round(heap['backingStorageSize']/1048576,2)
        print(json.dumps(row,ensure_ascii=False),flush=True)
    result=page.evaluate("""()=>{
      const x=probe.x;
      return [x.E,x.B,x.toBody,x.toRock,x.time,document.hidden,
       document.querySelector('main canvas').getContext('webgl2').getError()];
    }""")
    if particles=='off':assert row['shown']==0,'关闭粒子后有可见光点'
    page.close()
    assert not errors and not any(result[-2:]),(errors[:4],result)
    print('环境 / 身体 / 归身 / 送出 / 时刻',result[:5],flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--version',choices=['e','f','g','fg','both'],default='both')
    parser.add_argument('--particles',choices=['on','off','default'],default='default')
    parser.add_argument('--seconds',type=int,default=480)
    parser.add_argument('--compare',action='store_true')
    args=parser.parse_args()
    if args.seconds<4:parser.error('采样至少 4 秒')
    demo=Path(__file__).resolve().parents[1]/'demo'
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(demo)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            for v in ('ef' if args.version=='both' else args.version):
                browser=pw.chromium.launch(channel='chrome',headless=True)
                url=f'http://127.0.0.1:{server.server_port}/lake-v020{v}.html?rev=1'
                sample(browser,url+('&compare=1' if args.compare else ''),args.seconds,args.particles)
                browser.close()
    finally:
        server.shutdown();server.server_close()
