from t_partida import *; from t_total import pasos
import t_partida
E0={'pref':{'auto':False},'yo':{'n':'Gaston'},'rec':{},'des':{'tut':1},'est':{},'cap':3}
def listo(g):
    for i in range(150):
        if g.evaluate('CHUZA.est')=='apuntar': break
        g.wait_for_timeout(80); g.evaluate('CHUZA.cuadro(.016)')
    g.wait_for_timeout(400); av(g,.8)
with sync_playwright() as p:
    # 1. file:// sin red
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); c=b.new_context(viewport=dict(width=960,height=540),offline=True); g=c.new_page(); req=[]; g.on('request',lambda r:req.append(r.url[:60]) if not r.url.startswith(('data:','blob:','file:')) else None); er=[]; g.on('pageerror',lambda e:er.append(str(e))); g.goto('file:///home/claude/work/Chuza.html'); g.wait_for_function('document.querySelector("#carga").classList.contains("ido")',timeout=120000); g.wait_for_timeout(1500); print('file:// sin red · pedidos externos',req,'errores',er, 'localStorage ok'); b.close()
    # 2. sin permiso de cámara
    b,g=abrir(p,est=E0); g.evaluate("void(navigator.mediaDevices.getUserMedia=()=>Promise.reject(Object.assign(new Error('x'),{name:'NotAllowedError'})))"); pasos(g,'[data-a=practica]','[data-b="0"]','[data-c=camara]'); 
    for i in range(40):
        if 'sin cámara' in g.inner_text('#pant'): break
        g.wait_for_timeout(100)
    print('sin permiso:',g.inner_text('#pant').replace('\n',' / ')); foto(g,'perm'); pasos(g,'[data-g=seguir]'); listo(g); print('sigue en',g.evaluate('CHUZA.est'),g.evaluate('CHUZA.jug().control'))
    # 3. pausa en medio del tiro, conserva física
    g.keyboard.down('Space'); av(g,.7); g.keyboard.up('Space'); 
    for i in range(40):
        if av(g,.05)=='rodando': break
    av(g,.5); y=g.evaluate('CHUZA.s.y'); g.keyboard.press('Escape'); g.wait_for_timeout(100); g.evaluate('CHUZA.cuadro(0)'); foto(g,'pausa'); y2=g.evaluate('CHUZA.s.y'); g.click('[data-p=seguir]'); av(g,.2); print('pausa',y==y2,'sigue',g.evaluate('CHUZA.s.y')>y); espera(g,['apuntar'],30); g.keyboard.press('Escape'); g.click('[data-p=ajustes]'); g.click('[data-j=ayuda][data-i=libre]'); g.click('[data-a2]'); print('ajustes vuelve a pausa:',g.inner_text('#pant h2')); g.click('[data-p=salir]'); g.wait_for_timeout(300); print('salir →',g.evaluate('CHUZA.est'))
    g.set_viewport_size(dict(width=700,height=500)); g.wait_for_timeout(100); av(g,.1); foto(g,'chica'); g.set_viewport_size(dict(width=2560,height=1080)); g.wait_for_timeout(100); av(g,.05); foto(g,'ultra'); b.close()
    # 4. celular con dedo, vertical y horizontal
    for w,h,n in((390,844,'v'),(844,390,'h')):
        b,g=abrir(p,w=w,h=h,est=E0,has_touch=True,is_mobile=True,device_scale_factor=2); av(g,.1); foto(g,'cel_'+n); g.tap('[data-a=practica]'); g.wait_for_timeout(200); av(g,.5); foto(g,'cel_b'+n); g.tap('[data-b="0"]'); g.wait_for_timeout(150); foto(g,'cel_c'+n); g.tap('[data-c=mouse]'); listo(g); foto(g,'cel_a'+n)
        cd=g.context.new_cdp_session(g); T=lambda t,x,y:cd.send('Input.dispatchTouchEvent',dict(type=t,touchPoints=[] if t=='touchEnd' else [dict(x=x,y=y)])); T('touchStart',w*.5,h*.45)
        for i in range(8): T('touchMove',w*.5,h*(.45+.03*i)); av(g,.05)
        for i in range(6): T('touchMove',w*.5,h*(.66-.06*i)); av(g,.017)
        T('touchEnd',0,0); print('dedo',n,espera(g,['resultado'],20),g.inner_text('#hud').replace('\n',' ')); foto(g,'cel_r'+n); b.close()
