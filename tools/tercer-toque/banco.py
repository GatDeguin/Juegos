"""Banco de pruebas: abre el HTML final en Chrome y avanza el reloj a mano."""
import sys,json,time,os
AQUI=os.path.dirname(os.path.abspath(__file__))
from pathlib import Path
# Uso: desde la raíz del repositorio. Requiere: pip install playwright opencv-python, y Chrome (CHROME indica la ruta).
HTML=Path(os.environ.get('TT_HTML','docs/Tercer-Toque.html')).resolve()
for d in ('qa/tercer-toque/out','qa/tercer-toque/cap'): os.makedirs(d,exist_ok=True)
os.chdir('qa/tercer-toque')
from playwright.sync_api import sync_playwright
class Banco:
    def __init__(s,w=960,h=540,args=[],f=str(HTML),perm=False):
        s.p=sync_playwright().start(); s.b=s.p.chromium.launch(executable_path=os.environ.get('CHROME') or None,channel=None if os.environ.get('CHROME') else 'chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files','--autoplay-policy=no-user-gesture-required']+args); s.c=s.b.new_context(viewport={'width':w,'height':h},accept_downloads=True); s.g=s.c.new_page(); s.err=[]; s.g.on('pageerror',lambda e:s.err.append('ERR '+str(e)[:600])); s.g.on('console',lambda m:s.err.append(m.type+' '+m.text[:900]) if m.type in('error','warning') else None); s.g.add_init_script("window.__prueba=1;"); s.url=Path(f).as_uri()
    def abrir(s,cal='Alto',pref=None):
        s.g.goto(HTML.parent.as_uri()+'/'); s.g.evaluate("p=>localStorage.setItem('tercer-toque-1',JSON.stringify(p))",{'calidad':cal,'tuto':True,**(pref or {})}); t=time.time(); s.g.goto(s.url,wait_until='commit'); s.g.wait_for_function('window.__listo',timeout=240000); s.g.evaluate("TT.r.setAnimationLoop(null);window.T0=performance.now();"); print('carga',round(time.time()-t,1),'s'); return s
    def paso(s,n=1,ms=16.667): s.g.evaluate("([n,ms])=>{for(let i=0;i<n;i++){T0+=ms;TT.paso(T0)}}",[n,ms])
    def logica(s,n,ms=16.667): # avanza sin dibujar
        s.g.evaluate("([n,ms])=>{const d=TT.img.dibujar;TT.img.dibujar=()=>{};for(let i=0;i<n;i++){T0+=ms;TT.paso(T0)}TT.img.dibujar=d}",[n,ms])
    def foto(s,f,hud=True):
        s.g.evaluate("()=>{T0+=.001;TT.paso(T0)}"); s.g.screenshot(path=f)
    def fin(s):
        for e in s.err[:14]: print(e)
        s.b.close(); s.p.stop()
