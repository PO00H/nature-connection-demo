import http.server, webbrowser, urllib.request, os, sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
compare='&compare=1' if '--compare' in sys.argv else ''
for port in range(8882,8892):
    url=f'http://127.0.0.1:{port}/lake-v020d.html?rev=1{compare}'
    try:
        with urllib.request.urlopen(url,timeout=1) as r:
            if b'v020d/garden.js' in r.read():
                webbrowser.open(url)
                break
    except OSError:
        pass
    try:
        server=http.server.ThreadingHTTPServer(('127.0.0.1',port),http.server.SimpleHTTPRequestHandler)
    except OSError:
        try:
            with urllib.request.urlopen(url,timeout=1) as r:
                if b'v020d/garden.js' in r.read():
                    webbrowser.open(url)
                    break
        except OSError:
            pass
        continue
    print('湖畔 V020d 疏影浮白   '+url+'   关闭窗口可停止本地服务')
    webbrowser.open(url)
    server.serve_forever()
    break
else:
    raise RuntimeError('本机 8882–8891 端口均不可用')
