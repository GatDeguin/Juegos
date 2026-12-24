import sys; from t_total import *
with sync_playwright() as p:
    for ay in sys.argv[1:]:
        b,g=abrir(p,est={'pref':{'auto':False,'ayuda':ay},'yo':{'n':'G'},'rec':{},'des':{'tut':1},'est':{},'cap':3}); r=[]
        for n in range(5):
            g.evaluate("void CHUZA.comenzar({modo:'solo',sede:'subsuelo'})")
            for i in range(100):
                if g.evaluate('CHUZA.est')=='apuntar': break
                g.wait_for_timeout(100); g.evaluate('CHUZA.cuadro(.016)')
            g.evaluate(AUTO,150); r.append(g.evaluate("CHUZA.partida.J[0].pl.total??CHUZA.partida.J[0].pl.puntos?.().at?.(-1)??null")); g.wait_for_timeout(600); r[-1]=g.inner_text('#pant').split('\n')[0]
        print(ay,r); b.close()
