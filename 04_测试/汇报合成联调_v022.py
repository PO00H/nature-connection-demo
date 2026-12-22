"""Integration test with synthetic 33-point pose, 2×21 hand landmarks and
BLE packets. The app uses its real rig, camera controller, pulse and scene.
This verifies routing and timing, not computer-vision accuracy or hardware.
"""
from 湖畔性能_v021 import sync_playwright,serve
from 汇报交互_v022 import FAKE

LANDMARKS="""(()=>{
 const Original=window.Worker;
 const point=(x,y,z=0)=>({x,y,z,visibility:1});
 window.t22={hands:2,lift:0,person:true,rate:90,frames:0};
 window.fakeCam='stream';
 window.Worker=class {
  constructor(url,...rest){
   if(!String(url).includes('vision-l.js'))return new Original(url,...rest);
   queueMicrotask(()=>this.onmessage?.({data:{ready:true}}));
  }
  terminate(){this.closed=true}
  postMessage({frame}){
   frame.close();
   const {hands,lift,person}=t22;
   const points=Array.from({length:33},()=>({x:0,y:0,z:0,visibility:0}));
   points[0]=point(.5,.19);points[2]=point(.54,.16);points[5]=point(.46,.16);
   points[11]=point(.68,.43);points[12]=point(.32,.43);
   points[23]=point(.59,.88);points[24]=point(.41,.88);
   const result={landmarks:[],worldLandmarks:[],handedness:[]};
   for(let j=0;j<2;j++){
    const side=j?-1:1;
    const x=.5+side*(.244-lift*.049),y=.876-.376*lift;
    points[13+j]=point(.5+.23*side,.68-.1*lift);
    points[15+j]=point(x,y,-.1*lift);
    points[19+j]=point(x,y-.08,-.1*lift);
    if(j>=hands)continue;
    const local=[point(0,0,0)];
    for(let f=0;f<5;f++)for(let k=1;k<=4;k++){
     local.push(point(side*(f-2)*.018*(.96+.11*k),-(f===0?.014:.032)-.017*k+Math.abs(f-2)*.005,-.003*k));
    }
    result.worldLandmarks.push(local);
    result.landmarks.push(local.map(q=>point(x+q.x,y+q.y,q.z)));
    result.handedness.push([{categoryName:j?'Left':'Right',score:.98}]);
   }
   t22.frames++;
   setTimeout(()=>{
    if(!this.closed)this.onmessage?.({data:{points:person?points:null,result:person?result:null}});
   },3);
  }
 };
 addEventListener('lakepose',e=>window.pose22=e.detail.arms.map(a=>a[0].slice()));
})()"""

def verify_combo(b,url):
    p=b.new_page(viewport={'width':1512,'height':982})
    failures=[]
    p.on('pageerror',lambda e:failures.append(str(e)))
    p.on('response',lambda r:failures.append([r.status,r.url]) if r.status>=400 else None)
    p.add_init_script(FAKE+';\n'+LANDMARKS)
    ev=p.evaluate
    def wait(s,ms=6400):p.wait_for_function(s,timeout=ms)
    def click(k):p.click('#'+k,timeout=5500)
    def esc():p.keyboard.press('Escape');wait("!document.querySelector('dialog').open")
    def hands(n):wait("document.querySelector('#handTag').textContent==='双手 "+str(n)+"/2'")
    try:
        p.goto(url)
        wait("!!window.q22 && !!window.pose22",45000)
        click('heartMenu')
        click('connect')
        wait("document.body.dataset.heart==='pending'")
        ev('sendRate(90);window.loop22=setInterval(()=>sendRate(t22.rate),510)')
        wait("q22.heart.source==='ble'")
        esc()
        click('cameraMenu')
        p.select_option('#cameraSource',value='mac-test',timeout=3200)
        click('start')
        wait('t22.frames>13')
        hands(2)
        assert ev("calls[0].video.deviceId.exact==='mac-test'&&!calls[0].audio")
        p.check('#inputOn')
        wait('!document.getElementById("monitor").hidden')
        esc()
        wait("document.getElementById('monitor').hidden&&!document.getElementById('inputOn').checked")
        assert not p.is_visible('#monitor')
        p.keyboard.press('a')
        wait("q22.autoTime>.35 && document.body.dataset.camera==='on'")
        down=ev('pose22')
        ev('t22.lift=1')
        p.wait_for_timeout(1150)
        up=ev('pose22')
        for j in range(2):
            assert down[j][1]-up[j][1]>18,(down,up)
        ev('t22.hands=1')
        hands(1)
        ev('t22.hands=0')
        wait("document.querySelector('#handTag').textContent==='手腕 2/2' && document.body.dataset.camera==='partial'")
        assert ev("!document.querySelector('#handHelp').hidden")
        ev('t22.person=false')
        wait("document.querySelector('#handTag').textContent==='等待入镜'")
        ev('t22.person=true;t22.hands=2;t22.lift=0')
        hands(2)
        ev('()=>{for(let i=0;i<1270;i++)q22.advance(.1,true)}')
        wait("q22.autoTime>120 && q22.assist && q22.beats===12 && document.getElementById('journey').textContent==='节奏平稳'")
        assert ev("Math.abs(q22.period-8)<.33 && q22.heart.source==='ble'")
        ev("()=>{while(q22.phase!=='out'||q22.elapsed>.07)q22.advance(.04,true); window.length22=q22.period;t22.rate=60;sendRate(60,true)}")
        wait("q22.heart.bpm<61.6")
        assert ev("q22.period===length22 && q22.beats===12")
        ev('()=>{for(let i=0;i<130;i++)q22.advance(.1,true)}')
        wait("q22.beats===8")
        hands(2)
        assert ev("q22.autoTime>135&&q22.E>.5")
        click('restart')
        wait("q22.phase==='rest'&&!q22.E&&!q22.autoTime")
        hands(2)
        assert ev("q22.heart.source==='ble' && req.ble===1 && req.camera===1")
        click('settingsMenu')
        click('once')
        wait("q22.phase==='out' && q22.active")
        ev('()=>{for(let i=0;i<48;i++)q22.advance(.1,false)}')
        wait("q22.phase==='in' && q22.active")
        ev('()=>{for(let i=0;i<38;i++)q22.advance(.1,false)}')
        wait("q22.phase==='rest' && !q22.autoTime")
        click('autoPlay')
        wait('q22.autoTime>.25')
        ev("mockStream.getVideoTracks()[0].dispatchEvent(new Event('ended'))")
        wait("req.stop===1&&document.body.dataset.camera==='off'")
        assert ev("!mockStream.active && q22.heart.source==='ble' && q22.active")
        ev('clearInterval(loop22);watchTest.gatt.disconnect()')
        wait("document.body.dataset.heart==='lost' && q22.heart.bpm===null")
        assert not failures,failures
        print('V022 virtual combo pass. Hands 2/1/0/out/2, wrist rise in px:',
              [round(down[j][1]-up[j][1],1) for j in range(2)],
              'beats 12->8 at 90->60 BPM, single cycle, restart, loss handled.')
    finally:
        if failures:print(failures[:3])
        p.close()

if __name__=='__main__':
    s=serve()
    try:
        with sync_playwright() as w:
            b=w.chromium.launch(channel='chrome',headless=True)
            try:verify_combo(b,f'http://127.0.0.1:{s.server_port}/lake-v022.html?rev=1')
            finally:b.close()
    finally:s.shutdown();s.server_close()
