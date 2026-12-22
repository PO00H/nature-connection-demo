"""V022 offline fallback, 1920×1080, 30 fps. Uses the actual page with its
simulated heart rate and no live devices. Feed time to rAF offline so that
encoding speed never changes the two-minute respiratory score.
"""
from 湖畔性能_v021 import serve,sync_playwright,ROOT
from pathlib import Path
import argparse,base64,subprocess,shutil,json,tempfile,time

OUT=ROOT/'05_中期展示'
PNG=OUT/'同机位对照'
VIDEO=OUT/'交互录屏'/'V022_自动呼吸_模拟心率.mp4'
CLOCK="""(()=>{
 let id=0,fs=new Map(),count=0;
 window.requestAnimationFrame=f=>{fs.set(++id,f);return id};
 window.cancelAnimationFrame=k=>fs.delete(k);
 window.step22=()=>{
  const list=fs,ts=(++count)*1000/30;
  fs=new Map();
  for(const f of list.values())f(ts);
 };
 addEventListener('lakebreath',({detail:x})=>window.q22=x);
})()"""
CAPTURE="""()=>{
 const c=document.createElement('canvas'),w=c.width=1920,h=c.height=1080;
 const ctx=c.getContext('2d',{alpha:false});
 const layers=['main canvas','#spirit','#actor','#arms'].map(s=>document.querySelector(s));
 const btn=id=>document.getElementById(id).click();
 btn('clean');
 window.snapshot22=()=>c.toDataURL('image/png').split(',')[1];
 window.grab22=i=>{
  if(i===90)btn('autoPlay');
  if(i===3900)btn('finish');
  step22();
  ctx.globalCompositeOperation='source-over';
  ctx.fillStyle='#081216';
  ctx.fillRect(0,0,w,h);
  for(const [k,el] of layers.entries()){
   if(el.hidden)continue;
   const r=el.getBoundingClientRect();
   ctx.globalCompositeOperation=k%2?'screen':'source-over';
   ctx.drawImage(el,r.left,r.top,r.width,r.height);
  }
  return c.toDataURL('image/jpeg',.96).split(',')[1]
 };
}"""

def record(p,url,preview=False):
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
    p.on('console',lambda e:errors.append(e.text[:420]) if e.type=='error' else None)
    p.add_init_script(CLOCK)
    ev=p.evaluate
    p.goto(url)
    for _ in range(500):
        if ev("()=>{step22();return !!window.q22 && document.body.classList.contains('ready')}"):break
        p.wait_for_timeout(50)
    assert ev('!!window.q22 && q22.heart.source==="sim" && !q22.autoTime'),errors
    assert not errors,errors
    PNG.mkdir(parents=True,exist_ok=True)
    VIDEO.parent.mkdir(parents=True,exist_ok=True)
    for _ in range(8):ev('step22()')
    if not preview:p.screenshot(path=str(PNG/'V022_00_汇报界面.png'))
    ev(CAPTURE)
    if preview:
        for index in [0,90,91]:
            if index==91:ev("()=>{for(let i=0;i<1080;i++)q22.advance(.1,true)}")
            frame=base64.b64decode(ev('grab22',index))
            out=Path(tempfile.gettempdir())/('v22_still'+str(index)+'.jpg')
            out.write_bytes(frame)
            print(out,ev('[q22.autoTime,q22.E]'),flush=True)
        assert not errors,errors
        return
    marks={30:'01_枯寂',300:'02_初醒',990:'03_生长',3690:'04_共息'}
    assert shutil.which('ffmpeg') and shutil.which('ffprobe')
    tmp=VIDEO.with_suffix('.part.mp4')
    encoder=subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y',
        '-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0',
        '-an','-c:v','libx264','-preset','veryfast','-crf','16',
        '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
        '-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709',
        '-movflags','+faststart',str(tmp)],stdin=subprocess.PIPE)
    start=time.monotonic()
    try:
        for i in range(4050):
            encoder.stdin.write(base64.b64decode(ev('grab22',i)))
            if i in marks:
                (PNG/('V022_'+marks[i]+'.png')).write_bytes(base64.b64decode(ev('snapshot22()')))
            if i%450==0 or i in marks or i==4049:
                state=ev('[q22.autoTime,q22.E,q22.period,q22.phase,q22.heart.source]')
                print(i,round(time.monotonic()-start,1),state,flush=True)
                assert abs(state[0]-min(127,max(0,(i-89)/30)))<.08 and state[-1]=='sim',state
                assert not errors,errors
    finally:
        encoder.stdin.close()
        encoder.wait()
    assert encoder.returncode==0
    assert state[3]=='rest' and state[1]>.5
    probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(tmp)]))['streams']
    assert len(probe)==1
    v=probe[0]
    assert (v['width'],v['height'],v['nb_frames'],v['r_frame_rate'])==(1920,1080,'4050','30/1')
    assert abs(float(v['duration'])-135)<.01 and v['pix_fmt']=='yuv420p'
    tmp.replace(VIDEO)
    print(VIDEO,VIDEO.stat().st_size,'bytes',flush=True)

if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--preview',action='store_true')
    preview=args.parse_args().preview
    s=serve()
    try:
        with sync_playwright() as w:
            b=w.chromium.launch(channel='chrome',headless=True)
            try:
                p=b.new_page(viewport={'width':1920,'height':1080})
                record(p,f'http://127.0.0.1:{s.server_port}/lake-v022.html',preview)
            finally:b.close()
    finally:s.shutdown();s.server_close()
