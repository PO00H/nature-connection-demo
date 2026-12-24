from 湖畔性能_v021 import serve,sync_playwright
import tempfile
from pathlib import Path
s=serve()
try:
 with sync_playwright() as w:
  b=w.chromium.launch(channel='chrome',headless=True)
  p=b.new_page(viewport={'width':960,'height':540})
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
  p.add_init_script("addEventListener('lakebreath',e=>window.x=e.detail)")
  p.goto(f'http://127.0.0.1:{s.server_port}/lake-v023.html')
  p.wait_for_function("!!window.x")
  p.click('#autoPlay')
  p.wait_for_function('x.autoTime>.2')
  for i in (10,30,60,90,120,150):
   p.evaluate('t=>{while(x.time<t)x.advance(.05,true)}',i)
   p.wait_for_timeout(380)
   print(i,p.evaluate("[x.vitality,x.heart.raw,document.getElementById('lifeRead').textContent]"),flush=True)
   p.screenshot(path=str(Path(tempfile.gettempdir())/('v23_'+str(i)+'.jpg')))
  assert p.evaluate('x.vitality===1 && x.heart.raw===72')
  p.click('#restart')
  p.wait_for_function("x.vitality===0 && !x.autoTime")
  assert not errors,errors
  b.close()
finally:s.shutdown();s.server_close()
