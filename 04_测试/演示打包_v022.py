"""Build and test a self-contained, local V022 presentation folder.
Run 汇报录屏_v022.py first. The final ZIP includes the offline video.
The development PC needs Chrome, Playwright and ffmpeg; only Python 3 and
a WebGL2 browser are needed to run the extracted web page.
"""
import functools,http.server,threading,contextlib,importlib.util
import tempfile,subprocess,zipfile,shutil,os,json
from urllib.parse import urlsplit,unquote
from pathlib import Path
from 湖畔性能_v021 import ROOT,sync_playwright
from 汇报交互_v022 import verify,FAKE
from 汇报合成联调_v022 import verify_combo
from 汇报录屏_v022 import OUT,VIDEO
CARD=OUT/'林湖共息_V022_汇报提示卡.pdf'

DEMO=ROOT/'demo'
TITLE='林湖共息_V022'
ARCHIVE=OUT/(TITLE+'_Mac演示包.zip')
START='启动林湖共息.command'
ENTRY='启动湖畔_v022.py'
FALLBACK='备用演示_自动呼吸_模拟心率.mp4'

@contextlib.contextmanager
def local(directory,handler,server=http.server.ThreadingHTTPServer):
    s=server(('127.0.0.1',0),functools.partial(handler,directory=str(directory)))
    threading.Thread(target=s.serve_forever,daemon=True).start()
    try:yield 'http://127.0.0.1:'+str(s.server_port)+'/'
    finally:s.shutdown();s.server_close()

def page_check(b,url):
    p=b.new_page(viewport={'width':1366,'height':768})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('request',lambda r:errors.append('unexpected remote asset '+r.url) if r.url.startswith(('http:', 'https:')) and not r.url.startswith(url.rsplit('/',1)[0]+'/') else None)
    p.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
    # No device APIs: a bare laptop can still run the full simulation.
    p.add_init_script(FAKE+""";
        Object.defineProperty(navigator,'bluetooth',{value:undefined,configurable:true});
        Object.defineProperty(navigator,'mediaDevices',{value:undefined,configurable:true});
    """)
    try:
        p.goto(url)
        p.wait_for_function("!!window.q22 && document.body.classList.contains('ready')",timeout=45000)
        if 'v022' in url:
            p.click('#autoPlay')
            p.evaluate("()=>{for(let i=0;i<1250;i++)q22.advance(.1,true)}")
            p.wait_for_function('q22.E>.6 && q22.active && q22.autoTime>120')
            assert p.evaluate("q22.heart.source==='sim' && req.camera===0 && req.ble===0")
            p.click('#heartMenu')
            assert '不支持蓝牙心率' in p.inner_text('#bleHint')
            p.click('#connect')
            p.wait_for_function("document.getElementById('source').textContent.includes('模拟心率')")
            p.keyboard.press('Escape')
            p.click('#settingsMenu')
            p.click('#particles')
            p.click('#perfToggle')
            p.keyboard.press('Escape')
        p.wait_for_timeout(600)
        assert not errors,errors
        assert p.evaluate("document.querySelector('main canvas').getContext('webgl2').getError()===0")
    finally:p.close()

def discover(b):
    files={START,ENTRY}
    class Audit(http.server.SimpleHTTPRequestHandler):
        def log_message(self,*a):pass
        def do_GET(self):
            key=unquote(urlsplit(self.path).path).lstrip('/')
            item=(DEMO/key).resolve()
            if item.is_file() and item.is_relative_to(DEMO):
                files.add(key)
            super().do_GET()
    with local(DEMO,Audit) as base:
        for page in ['lake-v022.html','lake-v021.html']:page_check(b,base+page+'?rev=1')
    models=DEMO/'资产/模型'
    extra=[*models.rglob('credits.txt'),models/'v009/lib/LICENSE',
           *list((models/'v010/vision').glob('*')),
           models/'v019/vision-l.js',models/'v019/tracking-l.js',models/'v019/hand.task']
    files.update(path.relative_to(DEMO).as_posix() for path in extra if path.is_file())
    for key in files:
        src=(DEMO/key).resolve()
        assert src.is_relative_to(DEMO) and src.stat().st_size>0,key
        with src.open('rb') as stream:
            assert not stream.read(42).startswith(b'version https://git-lfs.github.com'),key
    print('Validated',len(files),'runtime files,',round(sum((DEMO/k).stat().st_size for k in files)/2**20,1),'MiB',flush=True)
    return sorted(files)

def mobile_copy(path):
    assert VIDEO.is_file(), 'Run 汇报录屏_v022.py first'
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(VIDEO),
        '-an','-c:v','libx264','-preset','medium','-crf','21','-pix_fmt','yuv420p',
        '-maxrate','5M','-bufsize','10M','-movflags','+faststart',str(path)],check=True)
    v=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(path)]))['streams'][0]
    assert v['nb_frames']=='4050' and abs(float(v['duration'])-135)<.01
    assert v['pix_fmt']=='yuv420p' and v['width']==1920 and v['height']==1080

def make(target,files,video):
    def info(key):
        i=zipfile.ZipInfo(TITLE+'/'+key)
        i.create_system=3
        i.external_attr=(0o100755 if key==START else 0o100644)<<16
        i.compress_type=zipfile.ZIP_STORED if key.endswith(('.mp4','.png','.jpg','.webp')) else zipfile.ZIP_DEFLATED
        return i
    with zipfile.ZipFile(target,'w') as z:
        for key in files:
            data=(DEMO/key).read_bytes()
            if key==START:data=data.replace(b'\r\n',b'\n')
            z.writestr(info(key),data)
        z.writestr(info('汇报提示卡.pdf'),CARD.read_bytes())
        z.writestr(info('现场演示.md'),(OUT/'林湖共息_V022_现场演示.md').read_bytes())
        z.writestr(info('先读我.txt'),"""林湖共息    V022   |   自然联结交互设计研究

先完整解压，双击「启动林湖共息.command」。保留打开的终端窗口。
需要 Python 3 和 Chrome。双击未运行时，在此目录的终端运行
python3 -B 启动湖畔_v022.py

点「自动呼吸」或按 A 开始。两分钟后保持平稳呼吸。
按 H 隐藏与恢复界面，F 全屏，Esc 返回。右上角连接心率和开启镜头。
模拟呼吸独立运行，无需传感器。先看「汇报提示卡.pdf」，详细步骤在「现场演示.md」。

如电脑环境不适合运行网页，直接播放「备用演示_自动呼吸_模拟心率.mp4」。
录屏采用 72 BPM 模拟心率，全程未连接手表、麦克风或摄像头。
植被署名与许可见 资产/模型/v020b/foreground/credits.txt 。
""".encode())
        with video.open('rb') as src,z.open(info(FALLBACK),'w') as dst:shutil.copyfileobj(src,dst)

def check(b,archive,temp):
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
        assert z.read(TITLE+'/汇报提示卡.pdf')==CARD.read_bytes()
        assert z.getinfo(TITLE+'/'+START).external_attr>>16==0o100755
        assert b'\r' not in z.read(TITLE+'/'+START)
        z.extractall(temp)
    folder=temp/TITLE
    spec=importlib.util.spec_from_file_location('v022server',folder/ENTRY)
    mod=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    assert mod.ROOT==folder
    misses=[]
    class Check(mod.Files):
        def send_error(self,code,*args):
            misses.append((self.path,code))
            super().send_error(code,*args)
    with local(folder,Check,mod.LocalServer) as base:
        assert mod.already_running(base+mod.PAGE)
        page_check(b,base+'lake-v021.html?rev=1')
        verify(b,base+mod.PAGE+'?rev=1')
        verify_combo(b,base+mod.PAGE+'?rev=1')
        assert not misses,misses
    print('Fresh extract on localhost OK. Worker, pose, hands, WebGL, controls, V021, standalone launcher, ZIP CRC and Unix executable bit OK.',flush=True)

def main():
    with tempfile.TemporaryDirectory(prefix='v022-') as tmp:
        temp=Path(tmp)
        video=temp/'share.mp4'
        if ARCHIVE.exists() and ARCHIVE.stat().st_mtime_ns>VIDEO.stat().st_mtime_ns:
            with zipfile.ZipFile(ARCHIVE) as old:
                with old.open(TITLE+'/'+FALLBACK) as src,video.open('wb') as dst:shutil.copyfileobj(src,dst)
        else:mobile_copy(video)
        target=temp/'build.zip'
        with sync_playwright() as w:
            browser=w.chromium.launch(channel='chrome',headless=True)
            try:
                files=discover(browser)
                make(target,files,video)
                check(browser,target,temp)
            finally:browser.close()
        staged=ARCHIVE.with_suffix('.zip.tmp')
        shutil.copyfile(target,staged)
        staged.replace(ARCHIVE)
        print('Delivered',ARCHIVE,ARCHIVE.stat().st_size,'bytes',flush=True)

if __name__=='__main__':main()
