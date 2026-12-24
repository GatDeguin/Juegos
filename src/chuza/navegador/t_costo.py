from t_partida import *
with sync_playwright() as p:
    b,g=abrir(p,est={'pref':{},'yo':{'n':'Gaston'},'rec':{},'des':{'tut':1},'est':{},'cap':3}); g.evaluate("void CHUZA.comenzar({modo:'solo',sede:'subsuelo'})")
    for i in range(100):
        if g.evaluate('CHUZA.est')=='apuntar': break
        g.wait_for_timeout(100); g.evaluate('CHUZA.cuadro(.016)')
    g.wait_for_timeout(400); av(g,.5); g.evaluate("CHUZA.tirar({v:8,rpm:270,eje:40})"); 
    print('ms por cuadro durante el tiro [media, p95, máx]:',g.evaluate("(()=>{const a=[];let n=0;while(CHUZA.est!=='resultado'&&n++<900){const t=performance.now();CHUZA.cuadro(1/60);a.push(performance.now()-t)}a.sort((x,y)=>x-y);return [a.reduce((x,y)=>x+y)/a.length,a[a.length*.95|0],a[a.length-1]].map(v=>v.toFixed(1)).join(', ')})()")); b.close()
