import subprocess,time,threading,http.server,functools,os
from playwright.sync_api import sync_playwright
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
def servir(d='/home/claude/work',p=0):
    s=http.server.ThreadingHTTPServer(('127.0.0.1',p),functools.partial(H,directory=d)); threading.Thread(target=s.serve_forever,daemon=True).start(); return s.server_port
def nav(p,extra=(),w=1280,h=720,**k):
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required',*extra]); c=b.new_context(viewport=dict(width=w,height=h),**k); g=c.new_page(); g.on('console',lambda m:print('·',m.type,m.text[:900]) if m.type in('error','warning') and 'GPU stall' not in m.text else None); g.on('pageerror',lambda e:print('ERR',str(e)[:900])); return b,g
