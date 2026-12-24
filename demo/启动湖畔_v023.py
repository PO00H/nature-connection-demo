"""V023 lecture demo. Local, single-user server. No camera or BLE permissions requested here."""
import argparse
import contextlib
import functools
import http.server
import subprocess
import sys
import threading
import urllib.request
import webbrowser
from pathlib import Path

ROOT=Path(__file__).resolve().parent
PAGE='lake-v023.html'
class LocalServer(http.server.ThreadingHTTPServer):
    # On Windows SO_REUSEADDR can put two servers on the same loopback port.
    allow_reuse_address=False
    allow_reuse_port=False

class Files(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,
                    '.mjs':'text/javascript','.js':'text/javascript',
                    '.css':'text/css','.wasm':'application/wasm',
                    '.task':'application/octet-stream','.glb':'model/gltf-binary'}
    def log_message(self,*args):
        pass
    def list_directory(self):
        self.send_error(403)
    def end_headers(self):
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Cache-Control','no-cache')
        super().end_headers()

def open_demo(url):
    if sys.platform=='darwin':
        with contextlib.suppress(OSError):
            if subprocess.run(['/usr/bin/open','-a','Google Chrome',url],check=False).returncode==0:
                return
    webbrowser.open(url)

def already_running(url):
    try:
        with urllib.request.urlopen(url,timeout=1) as response:
            return b'v023/input.js' in response.read(40000)
    except (OSError,ValueError):
        return False

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--no-open',action='store_true')
    args=parser.parse_args()
    for key in [PAGE,'资产/模型/v019/hand.task','资产/模型/v010/vision/pose.task','资产/模型/v023/input.js']:
        path=ROOT/key
        if not path.is_file():
            raise SystemExit('文件不完整，请先完整解压演示包或取回 Git LFS 资产。缺少 '+key)
        with path.open('rb') as f:
            if f.read(40).startswith(b'version https://git-lfs.github.com'):
                raise SystemExit('请先在仓库根目录运行 git lfs pull，然后再启动。')
    for port in range(8903,8913):
        url=f'http://127.0.0.1:{port}/{PAGE}?rev=1'
        try:
            handler=functools.partial(Files,directory=str(ROOT))
            srv=LocalServer(('127.0.0.1',port),handler)
        except OSError:
            if not already_running(url):continue
            print('已在本机运行',url,flush=True)
            if not args.no_open:open_demo(url)
            return
        print('林湖共息 V023   '+url,flush=True)
        print('连接前请打开 Mac Chrome。演示期间请保留此窗口，完成后按 Ctrl+C 停止。',flush=True)
        if not args.no_open:threading.Timer(.35,open_demo,args=(url,)).start()
        with srv:
            try:srv.serve_forever()
            except KeyboardInterrupt:pass
        return
    raise SystemExit('8903 至 8912 端口均不可用。')
if __name__=='__main__':main()
