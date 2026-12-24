from t_partida import *; import cv2
def listo(g,s):
    g.evaluate("s=>{void CHUZA.comenzar({modo:'solo',sede:s})}",s)
    for i in range(100):
        if g.evaluate('CHUZA.est+CHUZA.sede')=='apuntar'+s: break
        g.wait_for_timeout(100); g.evaluate('CHUZA.cuadro(.016)')
    g.wait_for_timeout(400); av(g,1.5)
with sync_playwright() as p:
    b,g=abrir(p,w=912,h=756,est={'pref':{'ayuda':'generosa','calidad':'ultra'},'yo':{'n':'Gaston'},'rec':{},'des':{'tut':1},'est':{},'cap':3})
    g.add_style_tag(content='#hud,.esq,#pant,#mini,#aviso{visibility:hidden!important}')
    listo(g,'subsuelo'); foto(g,'p1')
    for n in range(8):
        g.evaluate("CHUZA.tirar({v:8,rpm:280,eje:42,err:0})"); espera(g,['resultado'],20,.1); hit=False
        for i in range(60):
            e=av(g,.1); g.wait_for_timeout(15)
            if e=='repe': 
                hit=True
                for k in range(16): av(g,.15); (k>=9) and foto(g,'p2_%d'%k)
                break
            if e=='apuntar': break
        if hit: break
        espera(g,['apuntar'],40,.3)
    listo(g,'salina'); g.evaluate("CHUZA.tirar({v:8,rpm:280,eje:42,err:0})")
    for i in range(60):
        if av(g,.03)=='rodando': break
    for k in range(3): av(g,.12); foto(g,'p3_%d'%k)
    print(hit); b.close()
import numpy as np
L=[cv2.resize(cv2.imread(f'j_{n}.png'),(456,378),interpolation=cv2.INTER_AREA) for n in ['p1']+['p2_%d'%k for k in range(10,16)]+['p3_%d'%k for k in range(3)]]
cv2.imwrite('h.png',np.vstack([np.hstack(L[:5]),np.hstack(L[5:])]))
