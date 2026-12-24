import sys; from t_partida import *
with sync_playwright() as p:
    b,g=abrir(p,est={'pref':{},'yo':{'n':'Gaston'},'rec':{},'des':{'tut':1},'est':{},'cap':3})
    for s in sys.argv[1:]:
        g.evaluate("s=>{CHUZA.__p=CHUZA.comenzar({modo:'solo',sede:s})}",s)
        for i in range(100):
            if g.evaluate('CHUZA.est+CHUZA.sede')=='apuntar'+s: break
            g.wait_for_timeout(100); g.evaluate('CHUZA.cuadro(.016)')
        g.wait_for_timeout(400); av(g,1.5); foto(g,'v_'+s)
    b.close()
