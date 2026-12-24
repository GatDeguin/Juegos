from t_partida import *
with sync_playwright() as p:
    b,g=abrir(p,est={'pref':{'ayuda':'generosa'},'yo':{'n':'Gaston'},'rec':{},'des':{'tut':1},'est':{},'cap':3})
    for sede in('subsuelo','estacion','salina'):
        g.evaluate("s=>{void CHUZA.comenzar({modo:'solo',sede:s})}",sede)
        for i in range(100):
            if g.evaluate('CHUZA.est+CHUZA.sede')=='apuntar'+sede: break
            g.wait_for_timeout(100); g.evaluate('CHUZA.cuadro(.016)')
        g.wait_for_timeout(400); av(g,1.5); foto(g,'gl_%s_a'%sede); ok=False
        for n in range(8):
            g.evaluate("CHUZA.tirar({v:8,rpm:280,eje:42,err:0})")
            for i in range(200):
                e=g.evaluate("(()=>{for(let i=0;i<3;i++)CHUZA.cuadro(1/60);return [CHUZA.est,CHUZA.enMesa?CHUZA.mesa.t:-1]})()")
                if e[0]=='rodando' and i==9: av(g,.02); foto(g,'gl_%s_b'%sede)
                if e[1]>.12: av(g,.01); foto(g,'gl_%s_c'%sede); break
            e=espera(g,['resultado'],20,.1); t=g.inner_text('#hud')
            if 'huza' in t or 'HUZA' in t:
                for i in range(60):
                    e=av(g,.1); g.wait_for_timeout(15)
                    if e=='repe': 
                        ok=True
                        for k in range(9): av(g,.3); foto(g,'gl_%s_r%d'%(sede,k))
                        break
                    if e=='apuntar': break
                if ok: break
            espera(g,['apuntar'],40,.3)
        print(sede,ok,n)
    b.close()
