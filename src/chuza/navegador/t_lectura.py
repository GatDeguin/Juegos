from t_partida import *
with sync_playwright() as p:
    b,g=abrir(p,est={'pref':{'auto':False},'yo':{'n':'Gaston'},'rec':{},'des':{'tut':1},'est':{},'cap':3}); g.evaluate("void CHUZA.comenzar({modo:'practica',sede:'subsuelo'})")
    for i in range(100):
        if g.evaluate('CHUZA.est')=='apuntar': break
        g.wait_for_timeout(100); g.evaluate('CHUZA.cuadro(.016)')
    for e in(-.5,.3,0):
        g.evaluate("e=>CHUZA.tirar({v:8,rpm:280,eje:42,err:e})",e); espera(g,['resultado'],20,.1); espera(g,['apuntar'],40,.3)
    g.wait_for_timeout(500); av(g,1.5); foto(g,'lec'); b.close()
