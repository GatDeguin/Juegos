from t_partida import *
EST={'pref':{},'yo':{'n':'Gaston'},'rec':{},'des':{'tut':1},'est':{},'cap':3}
with sync_playwright() as p:
    b,g=abrir(p,est=EST); av(g); foto(g,'01'); g.click('[data-a=vestuario]'); av(g,.5); foto(g,'04'); g.click('[data-a=menu]'); g.click('[data-a=ajustes]'); foto(g,'aj'); g.click('[data-a2]'); g.click('[data-a=turnos]'); foto(g,'tu'); g.click('[data-a=menu]')
    g.click('[data-a=practica]'); av(g,1); foto(g,'03'); g.keyboard.press('Escape'); g.wait_for_timeout(100)
    for r in('zurda','inspector','aldo'):
        g.evaluate(f"CHUZA.limpiarEscena();CHUZA.pantalla('','');CHUZA.esc='x';CHUZA.colocar(CHUZA.gente.{r},0,-2.6,200);CHUZA.gente.{r}.clipA='cruzado'"); g.evaluate("CHUZA.camA(new CHUZA.camP.constructor(-.35,-4.3,1.45),new CHUZA.camP.constructor(0,-2.6,1.25),40)"); av(g,.05); foto(g,'g_'+r)
    b.close()
