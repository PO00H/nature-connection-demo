import http.server, webbrowser, urllib.request, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
compare='&compare=1' if '--compare' in sys.argv else ''
for port in range(8892,8902):
    url=f'http://127.0.0.1:{port}/lake-v021.html?rev=1{compare}'
    try:
        with urllib.request.urlopen(url,timeout=1) as r:
            if b'v021/air.js' in r.read():
                webbrowser.open(url)
                break
    except OSError:
        pass
    try:
        server=http.server.ThreadingHTTPServer(('127.0.0.1',port),http.server.SimpleHTTPRequestHandler)
    except OSError:
        try:
            with urllib.request.urlopen(url,timeout=1) as r:
                if b'v021/air.js' in r.read():
                    webbrowser.open(url)
                    break
        except OSError:
            pass
        continue
    print('湖畔 V021 静湖   '+url+'   关闭窗口可停止本地服务')
    webbrowser.open(url)
    server.serve_forever()
    break
else:
    raise RuntimeError('本机 8892–8901 端口均不可用')
