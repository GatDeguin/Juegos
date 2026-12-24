import sys; from nav import *
V={'salina':([0,-3.7,1.66],[0,5,1.30],22,[.185,-3.2,1.455]),'subsuelo':([0,-3.7,1.66],[0,4,.60],25,[.185,-3.2,1.455]),'estacion':([0,-3.7,1.66],[0,4,1.05],21,[.185,-3.2,1.455])}
p0=servir()
with sync_playwright() as p:
    b,g=nav(p,w=1280,h=720); g.goto(f'http://127.0.0.1:{p0}/dev/dev.html'); 
    for n in sys.argv[1:]:
        t=time.time(); g.reload(); g.evaluate('n=>document.fonts.load("700 20px Familjen Grotesk").then(()=>ini(n))',n); e,q,l,c=V[n]
        g.evaluate('([e,q,l,c])=>{sost(c,e);camara(e,q,l);m.dibujar(.016)}',[e,q,l,c]); g.screenshot(path=f'out_{n}.png'); print(n,round(time.time()-t,1),'s',g.evaluate('JSON.stringify(m.r.info.render)'))
    b.close()
