# Juega de verdad con mouse y teclado. El reloj del juego se avanza a mano: sin placa de video cada cuadro tarda.
import sys,json; from nav import *
p0=servir(); N=0
AV='''(s)=>{const J=CHUZA;const n=Math.round(s*60);for(let i=0;i<n;i++)J.cuadro(1/60);J.m.tam();J.m.dibujar(1/60);return J.est}'''
def abrir(p,w=1280,h=720,est=None,**k):
    b,g=nav(p,w=w,h=h,**k); g.add_init_script("window.__est="+json.dumps(json.dumps(est) if est else None)+";if(__est)localStorage.setItem('chuza',__est);const R=window.requestAnimationFrame;window.__raf=true;window.requestAnimationFrame=f=>__raf?R(f):0;")
    g.goto(f'http://127.0.0.1:{p0}/Chuza.html'); g.wait_for_function('document.querySelector("#carga").classList.contains("ido")||document.querySelector("#cargaT").textContent.startsWith("No se")',timeout=180000)
    e=g.inner_text('#cargaT'); assert not e.startswith('No se'),e; g.evaluate('__raf=false'); g.wait_for_timeout(300); return b,g
def av(g,s=.1): return g.evaluate(AV,s)
def foto(g,n): g.screenshot(path=f'j_{n}.png')
def espera(g,est,t=20,paso=.25):
    for i in range(int(t/paso)):
        e=av(g,paso); g.wait_for_timeout(60)
        if e in est: return e
    raise Exception('no llegó a %s, está en %s'%(est,e))
if __name__=='__main__':
    with sync_playwright() as p:
        b,g=abrir(p); av(g); foto(g,'01')
        g.click('[data-a=practica]'); g.wait_for_timeout(100); av(g,1); foto(g,'03'); g.click('[data-b="0"]'); av(g,.2); g.click('[data-c=mouse]'); g.wait_for_timeout(900); print(espera(g,['apuntar'])); av(g,1.5); foto(g,'06')
        g.keyboard.down('Space'); 
        for i in range(4): print(av(g,.22)); 
        foto(g,'08'); g.keyboard.up('Space'); print(av(g,.1),g.evaluate('CHUZA.p')); 
        for i in range(12):
            e=av(g,.05)
            if e=='rodando': break
        av(g,.12); foto(g,'09'); av(g,1.); foto(g,'10'); 
        for i in range(60):
            av(g,.05)
            if g.evaluate('CHUZA.enMesa&&CHUZA.mesa.t>.10'): break
        foto(g,'11'); print(espera(g,['resultado'])); foto(g,'11b'); print(g.inner_text('#hud'),g.evaluate('JSON.stringify(CHUZA.tr)')); espera(g,['apuntar'],30); foto(g,'19'); b.close()
