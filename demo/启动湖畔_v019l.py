import http.server, webbrowser, urllib.request, os
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
for port in range(8871,8881):
    url=f'http://127.0.0.1:{port}/lake-v019l.html?rev=2'
    try:
        server=http.server.ThreadingHTTPServer(('127.0.0.1',port),http.server.SimpleHTTPRequestHandler)
    except OSError:
        try:
            with urllib.request.urlopen(url,timeout=1) as r:
                if b'person-l.js' in r.read():
                    webbrowser.open(url)
                    break
        except OSError:
            pass
        continue
    print('湖畔 V019l   '+url+'   关闭窗口可停止本地服务')
    webbrowser.open(url)
    server.serve_forever()
    break
else:
    raise RuntimeError('本机 8871–8880 端口均不可用')
