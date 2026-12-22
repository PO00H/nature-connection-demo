"""V022 presenter smoke test. Only generated BLE notifications and virtual camera frames."""
import json, sys
from pathlib import Path
from 湖畔性能_v021 import serve, sync_playwright

FAKE="""(()=>{
 window.req={camera:0,ble:0,stop:0};
 window.calls=[];
 window.fakeCam='deny';
 const camera={
  enumerateDevices:async()=>[{kind:'videoinput',deviceId:'mac-test',label:'测试镜头'}],
  async getUserMedia(opts){
    req.camera++;calls.push(opts);
    if(fakeCam==='deny')throw new DOMException('denied','NotAllowedError');
    const c=document.createElement('canvas');c.width=480;c.height=360;
    const g=c.getContext('2d');
    let id=setInterval(()=>{g.fillStyle='#152330';g.fillRect(0,0,480,360)},65);
    window.mockStream=c.captureStream(15);
    const track=mockStream.getVideoTracks()[0];
    const stop=track.stop.bind(track);
    track.stop=()=>{req.stop++;clearInterval(id);stop()};
    return mockStream
  }
 };
 Object.defineProperty(navigator,'mediaDevices',{value:camera,configurable:true});
 Object.defineProperty(navigator,'bluetooth',{value:{
  async requestDevice(config){
   req.ble++;
   if(config.filters[0].services[0]!=='heart_rate')throw Error('Wrong service');
   if(window.decline)throw new DOMException('cancel','NotFoundError');
   const d=window.watchTest=new EventTarget(),c=window.hrTest=new EventTarget();
   d.name='Virtual HeartCast';
   c.startNotifications=async()=>{};
   d.gatt={connected:true,connect:async()=>({getPrimaryService:async()=>({getCharacteristic:async()=>c})}),
    disconnect(){this.connected=false;d.dispatchEvent(new Event('gattserverdisconnected'))}};
   return d;
  }
 },configurable:true});
 window.sendRate=(hr,wide=false)=>{
  hrTest.value=new DataView(new Uint8Array(wide?[1,hr,0]:[0,hr]).buffer);
  hrTest.dispatchEvent(new Event('characteristicvaluechanged'));
 };
 addEventListener('lakebreath',e=>{window.q22=e.detail});
})()"""

def verify(b,url):
 p=b.new_page(viewport={'width':1440,'height':900})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('request',lambda r:errors.append('unexpected remote asset '+r.url) if r.url.startswith(('http:', 'https:')) and not r.url.startswith(url.rsplit('/',1)[0]+'/') else None)
 p.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
 p.on('console',lambda e:errors.append(e.text[:450]) if e.type=='error' and e.text.strip()!='INFO: Created TensorFlow Lite XNNPACK delegate for CPU.' else None)
 p.add_init_script(FAKE)
 p.set_default_timeout(7000)
 ev=p.evaluate
 def click(k):p.locator('#'+k).click()
 def wait(s,ms=5500):p.wait_for_function(s,timeout=ms)
 def close():p.keyboard.press('Escape');wait('!document.querySelector("dialog").open')
 try:
  p.goto(url)
  wait("document.body.classList.contains('ready') && !!window.q22",35000)
  assert ev("q22.phase==='rest' && q22.E===0 && q22.settle===120 && !req.camera && !req.ble")
  click('autoPlay')
  wait("q22.phase==='out'&&q22.autoTime>.45")
  assert ev("q22.period>4&&q22.period<5.6")
  click('autoPlay')
  old=ev('[q22.time,q22.E,q22.autoTime]')
  p.wait_for_timeout(360)
  assert old==ev('[q22.time,q22.E,q22.autoTime]')
  click('autoPlay')
  wait("q22.E>0")
  click('heartMenu')
  ev("window.decline=true")
  click('connect')
  wait("document.body.dataset.heart==='sim'&&req.ble===1")
  ev("window.decline=false")
  click('connect')
  wait("document.body.dataset.heart==='pending'")
  ev("sendRate(83,true)")
  wait("document.body.dataset.heart==='ble' && document.querySelector('#bpm').textContent==='83'")
  close()
  click('cameraMenu')
  click('start')
  wait("req.camera===1&&document.querySelector('#info').textContent.includes('未允许')")
  assert ev("q22.heart.source==='ble'")
  ev("window.fakeCam='stream';sendRate(74)")
  click('start')
  wait("req.camera===2&&!document.querySelector('#reset').hidden",30000)
  wait("document.querySelector('#info').textContent.includes('头')",12000)
  assert ev("!calls[1].audio && !document.querySelector('#previewOn').checked")
  assert not p.is_visible('#monitor')
  p.check('#previewOn')
  assert p.is_visible('#monitor')
  click('reset')
  close()
  assert ev("!mockStream.getVideoTracks()[0].muted || mockStream.active")
  wait("document.body.dataset.heart==='stale'",14000)
  assert ev("q22.autoTime>8 && q22.heart.bpm===null")
  ev("sendRate(77)")
  wait("q22.heart.source==='ble'&&q22.heart.bpm>0")
  ev("watchTest.gatt.disconnect()")
  wait("document.body.dataset.heart==='lost'")
  click('heartMenu')
  click('retry')
  wait("req.ble===3&&document.body.dataset.heart==='pending'")
  ev('sendRate(64)')
  wait("q22.heart.source==='ble'")
  click('connect')
  wait("q22.heart.source==='sim'")
  close()
  click('cameraMenu')
  click('start')
  wait("req.stop===1&&mockStream.active===false")
  close()
  click('clean')
  wait("document.body.classList.contains('focus')")
  p.keyboard.down('Space')
  p.wait_for_timeout(1950)
  assert ev("q22.phase==='in'&&q22.duration===3.52")
  p.keyboard.up('Space')
  p.wait_for_timeout(160)
  assert ev("q22.phase==='out' && q22.toRock>0 && q22.toBody>0")
  p.keyboard.press('Escape')
  wait("!document.body.classList.contains('focus')")
  click('restart')
  wait("!q22.autoTime&&!q22.E&&!q22.flights.length && q22.phase==='rest'")
  click('autoPlay')
  wait("q22.autoTime>0")
  click('settingsMenu')
  click('finish')
  wait("q22.phase==='rest'&&!document.querySelector('dialog').open")
  for w,h in [(1920,1080),(1512,982),(1440,900),(1366,768),(1280,720),(1024,768),(390,844)]:
   p.set_viewport_size({'width':w,'height':h})
   p.wait_for_timeout(120)
   assert ev("""()=>{
    const bounds=['autoPlay','hold','restart','heartMenu','cameraMenu','settingsMenu','clean'].map(k=>document.getElementById(k).getBoundingClientRect());
    const inside=bounds.every(r=>r.width&&r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1);
    return inside&&!bounds.some((a,i)=>bounds.some((b,j)=>i<j&&a.x<b.right&&a.right>b.x&&a.y<b.bottom&&a.bottom>b.y));
   }"""),(w,h)
  assert ev("document.querySelector('main canvas').getContext('webgl2').getError()===0")
  assert not errors,errors
  print('V022: automatic / pause / virtual watch / camera / manual / reset / responsive OK')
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
