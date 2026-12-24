from t_partida import *
EST={'pref':{},'yo':{'n':'Gaston'},'rec':{},'des':{'tut':1},'est':{},'cap':1}
with sync_playwright() as p:
    b,g=abrir(p,est=EST); g.click('[data-a=vestuario]'); av(g,.5); foto(g,'04'); g.click('[data-v=mano][data-i=L]'); av(g,.3); foto(g,'04z'); g.click('[data-v=mano][data-i=R]'); g.click('[data-a=menu]')
    g.click('[data-a=jugar]'); av(g,.1); foto(g,'m2'); g.click('[data-a=libre]'); g.wait_for_timeout(100); foto(g,'02'); g.click('[data-s=subsuelo]'); g.click('[data-r=zurda]'); av(g,1); g.click('[data-b="0"]'); g.click('[data-c=mouse]')
    for i in range(20):
        g.wait_for_timeout(150); av(g,.1)
        if g.evaluate('CHUZA.esc')=='intro': break
    g.wait_for_timeout(700); av(g,1); foto(g,'intro'); g.click('[data-g=seguir]'); g.wait_for_timeout(500); espera(g,['apuntar']); av(g,1); foto(g,'07')
    # tiro con mouse: arrastre atrás y envión
    def tiro(dx=0):
        g.mouse.move(640,360); g.mouse.down()
        for i in range(8): g.mouse.move(640,360+22*i); av(g,.05)
        for i in range(6): g.mouse.move(640+dx*i,515-30*i); av(g,.017)
        g.mouse.up()
    tiro(-4); print(g.evaluate('JSON.stringify([CHUZA.est,CHUZA.tr])')); e=espera(g,['resultado','repe'],25,.2); print(e,g.inner_text('#hud')); 
    if e=='resultado':
        for i in range(40):
            e=av(g,.1); g.wait_for_timeout(20)
            if e=='repe': av(g,.35); foto(g,'12'); break
            if e in('apuntar','rival'): break
    for i in range(300):
        e=av(g,.1); g.wait_for_timeout(15)
        if e=='rival' : break
        if e=='apuntar': av(g,1); foto(g,'2b'); tiro(0)
    print('rival'); av(g,.4); g.wait_for_timeout(400); av(g,1.6); foto(g,'16a'); av(g,.7); foto(g,'16b')
    for i in range(20):
        if av(g,.05)=='rodando': break
    av(g,.3); foto(g,'16c'); e=espera(g,['resultado'],20,.2); print(g.inner_text('#hud')); foto(g,'16d')
    print(g.evaluate('JSON.stringify(CHUZA.partida.J.map(j=>j.pl.cuadros))'))
    e=espera(g,['apuntar'],40,.3); av(g,1); foto(g,'07b'); g.keyboard.press('r'); g.wait_for_timeout(200); av(g,1.2); foto(g,'12b'); g.click('[data-q=orbita]'); av(g,.4); foto(g,'orb'); b.close()
