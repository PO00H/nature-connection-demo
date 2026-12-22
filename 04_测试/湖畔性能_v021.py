"""Compare the actual lake update interval, JS submission time and draw calls.
Run from the project root. Only the reference page's clock gate is removed
for the free-running comparison. WebGL draws use the original resolution.
"""
import argparse, json, time
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def serve():
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'demo')))
    Thread(target=server.serve_forever,daemon=True).start()
    return server

measure="""()=>{
 const gl=document.querySelector('main canvas').getContext('webgl2');
 const ext=gl.getExtension('WEBGL_debug_renderer_info');
 let draws=0,tri=0,first=0,last=0,peak=0,frames=[],counts=[],triangles=[],timer;
 for(const c of [document.querySelector('main canvas'),document.querySelector('#actor')]){
  const ctx=c.getContext('webgl2'); if(!ctx)continue;
  for(const key of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
   const fn=ctx[key];
   ctx[key]=function(...a){
    draws++;
    if(a[0]===ctx.TRIANGLES)tri+=a[key.includes('Elements')?1:2]*(key.endsWith('Instanced')?a.at(-1):1)/3;
    return fn.apply(ctx,a);
   }
  }
 }
 addEventListener('lakebreath',e=>{
  let t=performance.now();
  if(last){frames.push(t-last);counts.push(draws);triangles.push(tri)}
  else first=t;
  last=t;draws=tri=0;
  if(frames.length%30===0)peak=Math.max(peak,performance.memory?.usedJSHeapSize||0);
 });
 window.sample21=()=>{
  const n=frames.length;
  const avg=a=>+(a.reduce((a,b)=>a+b,0)/n).toFixed(2);
  frames.sort((a,b)=>a-b);
  return {gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null,seconds:+((last-first)/1000).toFixed(2),
   frames:n,fps:+(1000*n/(last-first)).toFixed(2),p50:+frames[Math.floor(n*.5)].toFixed(2),
   p95:+frames[Math.ceil(n*.95)-1].toFixed(2),max:+frames[n-1].toFixed(2),
   over55:frames.filter(t=>t>55).length,draws:avg(counts),triangles:Math.round(avg(triangles)),
   heapMiB:Math.round(peak/1048576),tier:xt.field.tier,energy:xt.E,profile:window.lakeProfile?.report()};
 };
}"""

def run(b,url,version,seconds,warmup,rate,flags):
    page=b.new_page(viewport={'width':1440,'height':900})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)[:1000]))
    page.on('console',lambda e:errors.append(e.text[:1400]) if e.type=='error' else None)
    page.add_init_script("addEventListener('lakebreath',e=>window.xt=e.detail)")
    if version=='020g' and rate=='free':
        def uncapped(route):
            response=route.fetch()
            js=response.text()
            assert js.count('now-last<31')==1
            route.fulfill(response=response,body=js.replace('now-last<31','false'))
        page.route('**/v020b/water.js?rev=*',uncapped)
    try:
        page.goto(url+f'/lake-v{version}.html?fps={rate}'+flags)
        page.wait_for_function("!!window.xt",timeout=35000)
        page.evaluate("document.getElementById('restart').click()")
        page.wait_for_timeout(warmup*1000)
        cdp=page.context.new_cdp_session(page)
        cdp.send('Performance.enable')
        def cost():
            return {v["name"]:v["value"] for v in cdp.send('Performance.getMetrics')['metrics']}
        page.evaluate("""()=>{
           window.long21=[];
           new PerformanceObserver(list=>{for(const e of list.getEntries())long21.push(e.duration)})
            .observe({type:'longtask'});
           window.lakeProfile?.reset()
        }""")
        before=cost()
        page.evaluate(measure)
        page.wait_for_timeout(seconds*1000)
        result=page.evaluate("window.sample21()")
        after=cost()
        result["taskMsPerFrame"]=round((after["TaskDuration"]-before["TaskDuration"])*1000/result["frames"],3)
        result["scriptMsPerFrame"]=round((after["ScriptDuration"]-before["ScriptDuration"])*1000/result["frames"],3)
        result['longTasks']=page.evaluate('long21.length')
        if not result.get('profile',{} ) or not result['profile']['frames']:result.pop('profile',None)
        assert not errors,errors
        return dict(version=version,rate=rate,flags=flags,warmup=warmup,**result)
    finally:
        if errors: print(errors[:2],flush=True)
        page.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--seconds',type=int,default=30)
    parser.add_argument('--warmup',type=int,default=24)
    parser.add_argument('--runs',nargs='+',default=['020g:30','021:30','020g:free','021:free'])
    parser.add_argument('--flags',default='')
    parser.add_argument('--long',action='store_true',help='使用原有全景采样脚本复测 V021')
    args=parser.parse_args()
    server=serve()
    try:
        with sync_playwright() as w:
            browser=w.chromium.launch(channel='chrome',headless=True)
            if args.long:
                from 全景性能_v020f import sample
                sample(browser,f'http://127.0.0.1:{server.server_port}/lake-v021.html?rev=1'+args.flags,args.seconds,'off')
            for run_name in ([] if args.long else args.runs):
                name,rate=run_name.split(':')
                print(json.dumps(run(browser,f'http://127.0.0.1:{server.server_port}',name,args.seconds,args.warmup,rate,args.flags),ensure_ascii=False),flush=True)
            browser.close()
    finally:
        server.shutdown()
