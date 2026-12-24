from banco import *
import sys
# capturas del juego en marcha (Chrome, escena jugable); ninguna es un render preparado
BOT="""()=>{window.BOT=()=>{const P=TT.J.P,a=P.acc,m=TT.mouse;if(!a)return null;const r=a.t-P.t;if(a.k==='saq'){m.x=.25;m.y=.3;if(a.est==='listo'){if(P.t>P.tf+1)TT.golpear();return null}if(a.car>.82)TT.soltarSaque();return a.car>.45?'saq':null}if(a.k==='rem'){m.x=P.t%2<1?.55:-.6;m.y=.1;if(r<.05&&!a.usado)TT.golpear();if(TT.J.pend&&TT.J.pend.en-P.t<.012)return'golpe';return r<.10&&r>.06?'rem':null}if(a.k==='arm'){m.x=-.6;if(r<.03&&!a.usado)TT.golpear();return r<.03?'arm':null}if(a.k==='blo'){if(r<.33)TT.golpear();return P.yo.z>.42?'blo':null}m.x=0;if(r<.03&&!a.usado)TT.golpear();return r<.035?a.k:null};window.AV=(lim,Q)=>{const d=TT.img.dibujar;TT.img.dibujar=()=>{};let k=null;for(let i=0;i<lim;i++){T0+=16.667;TT.paso(T0);k=BOT();if(TT.J.rep)TT.J.rep.i=1e9;if(k&&Q.includes(k))break;k=null}TT.img.dibujar=d;return k}}"""
b=Banco(1600,900).abrir('Alto',{'todas':True}); g=b.g; g.evaluate(BOT)
def f(n): b.foto(f'cap/{n}.png'); print(n,flush=True)
def abre(v): g.click(f'#p-portada [data-v={v}]'); b.logica(240)
b.logica(120); f('01-portada'); abre('vestuario'); f('04-vestuario'); g.keyboard.press('Escape'); g.click('#p-portada [data-a=mouse]'); b.logica(60); f('03-la-gira'); g.keyboard.press('Escape')
def sede(s,Q,pre):
    g.evaluate("s=>TT.jugar(s)",s); time.sleep(7); Q=dict(Q); t=time.time()
    while Q and time.time()-t<100:
        k=g.evaluate("([n,q])=>AV(n,q)",[1200,list(Q)])
        if k: f(Q.pop(k))
        if g.evaluate("TT.J.P.fin||TT.J.pant!=='juego'"): g.evaluate("s=>TT.jugar(s)",s); time.sleep(6)
    if Q: print('falta',s,Q)
sede('galpon',{'rec':'06-recepcion','arm':'07-armado','rem':'12-tercer-toque','golpe':'08-remate','blo':'09-bloqueo'},'')
g.evaluate("AV(6000,['nada'])"); 
for _ in range(20):
    if g.evaluate("TT.J.P.fase==='juego'&&TT.J.P.B.p[2]>2.6"): break
    g.evaluate("AV(7,['nada'])")
for c,n in ((1,'16-seguimiento'),(2,'13-camara-lateral'),(3,'14-pizarra')): g.evaluate("c=>{TT.J.cam=c}",c); b.logica(25); f(n)
g.evaluate("TT.J.cam=0")
sede('terraza',{'saq':'10-saque-terraza','golpe':'10b-remate-terraza'},'')
sede('playa',{'rec':'15-playa-recepcion','pla':'11-plancha-playa','rem':'15b-playa-remate'},'')
sede('estadio',{'golpe':'18-estadio-remate','blo':'18b-estadio-bloqueo'},'')
b.fin()
