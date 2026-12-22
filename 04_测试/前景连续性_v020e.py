"""固定步长重播第一轮呼吸，检查地面在两处旧阈值和它们前后的逐帧变化。

本机需 Python Playwright 和 Chrome。脚本在 127.0.0.1 临时提供 demo，
不启用摄像头。传入 --baseline 复现旧版不通过的情况。传入 --v020f 或 --v020g 检查全景联动。
"""
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import sys
from threading import Thread
from playwright.sync_api import sync_playwright

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

# Sample the actual WebGL canvas after the complete draw. The main region
# contains neither the moving lake nor the separate actor/heart overlay.
measure = """() => {
 const first=document.querySelector('main canvas'),c=document.createElement('canvas');
 c.width=736; c.height=412;
 const ctx=c.getContext('2d',{willReadFrequently:true});
 const after=(f)=>queueMicrotask(f);
 const btn=id=>document.getElementById(id).click();
 btn('restart');btn('pause');
 let a,life=0,prev=-1;
 window.series=[];
 const rects=[[3,374,730,35],[90,236,548,49],[28,340,248,34],[140,113,422,69]];
 const samples=rects.map(([x,y,w,h])=>[y*736+x,w,h]);
 addEventListener('lakebreath',function run(e){
  const xt=e.detail,t=xt.time;
  if(t===prev)return;
  prev=t;
  life+=((1-Math.exp(-12*xt.E))-life)*(-Math.expm1(-1/(30*1.12)));
  after(()=>{
    ctx.drawImage(first,0,0,736,412);
    const next=ctx.getImageData(0,0,736,412).data;
    if(a){
      const result=[Math.round(t*30),+life.toFixed(5)];
      for(const [p,w,h] of samples){
        let delta=0,count=0,large=0,R=0,G=0,B=0;
        for(let j=0;j<h;++j)for(let i=4*(p+j*736),end=i+4*w;i<end;i+=4){
          const d=(Math.abs(a[i]-next[i])+Math.abs(a[i+1]-next[i+1])+Math.abs(a[i+2]-next[i+2]))/3;
          delta+=d;if(d>=4)count++;if(d>=12)large++;
          R+=next[i];G+=next[i+1];B+=next[i+2];
        }
        result.push([delta,count*100,large*100,R,G,B].map(v=>+(v/(w*h)).toFixed(3)));
      }
      series.push(result);
    }
    a=next;
    if(t<5.42)xt.advance(1/30,true);
    else removeEventListener('lakebreath',run);
  });
 })
}"""

def test(browser, url):
    page = browser.new_page(viewport={'width':1440, 'height':900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda e: errors.append(e.text) if e.type == 'error' else None)
    page.goto(url)
    page.wait_for_selector('body.ready', timeout=30000)
    page.evaluate(measure)
    page.wait_for_function("series.length>160", timeout=30000)
    rows = page.evaluate("series")
    gl = page.evaluate('document.querySelector("main canvas").getContext("webgl2").getError()')
    page.close()
    assert not errors and not gl, (errors, gl)
    assert [r[0] for r in rows] == list(range(1, len(rows)+1))
    for k, name in enumerate(['泥土', '远岸', '近岸', '巨树'], 2):
        r = max(rows, key=lambda x:x[k][0])
        print(name, "峰值帧", r[0], "平均变化", r[k][0], "变化至少 4 级的比例 %", r[k][1])
    for level in [.04, .09]:
        r = next(row for row in rows if row[1]>=level)
        print("生长量", level, "帧号", r[0], "泥土", r[2][:3])
    soil = [r[2] for r in rows]
    assert abs(soil[0][-1]-soil[-1][-1])>8, '前景未随生长改变'
    assert max(d[0] for d in soil)<1 and max(d[1] for d in soil)<6, '前景泥土或苔藓集中跳变'
    assert max(row[4][0] for row in rows)<1.6, '近岸跳变'

if __name__ == '__main__':
    version = 'd' if '--baseline' in sys.argv else next((v for v in 'gf' if '--v020'+v in sys.argv), 'e')
    root = Path(__file__).resolve().parents[1]/'demo'
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(root)))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='chrome', headless=True)
            test(browser, f'http://127.0.0.1:{server.server_port}/lake-v020{version}.html?rev=1')
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
