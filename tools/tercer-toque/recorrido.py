from banco import *
import cv2,numpy as np
# recorrido completo por la interfaz con clics reales
b=Banco(960,540).abrir('Eco'); g=b.g; F=[]
def foto(n): b.logica(40); b.foto(f'out/u_{n}.png'); F.append(f'out/u_{n}.png')
def clic(sel): g.click(sel,timeout=8000)
def pant(): return g.evaluate("TT.J.pant")
def velo():
    g.wait_for_function("!document.querySelector('#velo').classList.contains('ve')",timeout=60000); time.sleep(.3)
BOT="""()=>{const P=TT.J.P,a=P.acc,m=TT.mouse;if(TT.J.rep)TT.J.rep.i=1e9;if(!a)return;const r=a.t-P.t;if(a.k==='saq'){m.x=.2;m.y=.3;if(a.est==='listo'){if(P.t>P.tf+.6)TT.golpear()}else if(a.car>.82)TT.soltarSaque();return}if(a.k==='rem'){m.x=(P.t*7%2)-1;m.y=.1;if(r<.05&&!a.usado)TT.golpear();return}if(a.k==='blo'){if(r<.33)TT.golpear();return}m.x=0;if(r<.03&&!a.usado)TT.golpear()}"""
g.evaluate(f"window.BOT={BOT};window.AV=(n,f)=>{{const d=TT.img.dibujar;TT.img.dibujar=()=>{{}};let i=0;for(;i<n;i++){{T0+=16.667;TT.paso(T0);BOT();if(f())break}}TT.img.dibujar=d;return i}}")
for sel,n in [("#p-portada [data-a=ir][data-v=ajustes]",'ajustes'),("#p-portada [data-a=ir][data-v=vestuario]",'vestuario'),("#p-portada [data-a=ir][data-v=practica]",'practica'),("#p-portada [data-a=ir][data-v=turnos]",'turnos'),("#p-portada [data-a=ir][data-v=como]",'como')]:
    clic(sel); foto(n); print(n,pant())
    if n=='vestuario':
        clic('[data-v="cuerpo:f1"]'); clic('[data-v="piel:morena"]'); clic('[data-v="kit:2"]'); clic('[data-v="zurdo:si"]'); g.fill('#v-n','Gaston'); g.fill('#v-u','10'); time.sleep(.5); foto('vestuario2')
        clic('[data-v="zurdo:no"]')
    if n=='turnos': clic('[data-a=sumar]'); g.locator('#t-l input').last.fill('Nico'); foto('turnos2')
    g.keyboard.press('Escape'); assert pant()=='portada',pant()
clic('#p-portada [data-a=mouse]'); foto('gira'); clic('[data-a=sede][data-v=galpon]'); velo(); print('partido',pant())
b.logica(120); g.keyboard.press('Escape'); foto('pausa'); g.keyboard.press('Escape'); print('sigue',pant())
g.evaluate("AV(5000,()=>TT.J.P.fase==='punto')")
for c in (1,2,3): g.keyboard.press('c'); foto(f'cam{c}')
g.keyboard.press('c'); g.keyboard.press('p'); print('foto',pant(),g.evaluate("TT.J.foto&&TT.J.foto.g.length")); g.evaluate("()=>{const s=document.querySelector('#s-mom');s.value=Math.round(s.max*.7)}"); foto('foto')
with g.expect_download(timeout=20000) as d: clic('[data-a=saca]'); b.paso(1)
d.value.save_as('out/foto_bajada.png'); print('foto bajada',cv2.imread('out/foto_bajada.png').shape); clic('[data-a=nofoto]'); print(pant()); clic('[data-a=sigue]')
i=g.evaluate("AV(200000,()=>TT.J.pant==='fin')"); print('fin tras',round(i/60),'s',pant(),g.evaluate("[TT.J.P.pts,TT.pref.ganadas,TT.J.guard.length]")); foto('fin')
if g.evaluate("!!TT.J.guard.length"):
    clic('[data-a=rep]'); g.evaluate("()=>{const d=TT.img.dibujar;TT.img.dibujar=()=>{};for(let i=0;i<90;i++){T0+=16.7;TT.paso(T0)}TT.img.dibujar=d}"); b.foto('out/u_rep.png'); F.append('out/u_rep.png'); g.evaluate("()=>{const d=TT.img.dibujar;TT.img.dibujar=()=>{};for(let i=0;i<9000&&TT.J.pant!=='fin';i++){T0+=16.7;TT.paso(T0)}TT.img.dibujar=d}"); print('tras rep',pant())
clic('#p-fin [data-a=menu]'); velo(); print(pant())
# turnos
clic("#p-portada [data-a=ir][data-v=turnos]"); clic('[data-a=duelo]'); velo(); g.wait_for_function("TT.J.pant==='turno'",timeout=30000); foto('turno')
for v in range(3):
    if pant()!='turno': break
    clic('[data-a=turno]'); 
    for _ in range(40):
        g.evaluate("AV(1500,()=>TT.J.pant!=='juego'||TT.J.duelo&&TT.J.duelo.k>=5)"); time.sleep(.25)
        if pant()!='juego': break
    print('turno',v,pant(),g.evaluate("TT.J.duelo&&TT.J.duelo.L"))
foto('duelofin'); clic('#p-duelofin [data-a=menu]'); velo()
# tutorial entero, y luego cancelado a mitad
g.evaluate("TT.pref.tuto=false;TT.tutorial()"); velo(); foto('tuto'); vis=[]
for _ in range(90):
    g.evaluate("AV(400,()=>false)"); time.sleep(.3); k=g.evaluate("[TT.J.tuto,TT.J.dar||null,TT.J.P.o.modo||null,TT.pref.tuto]")
    if not vis or vis[-1]!=k: vis.append(k)
    if k[3] and not k[0] and k[2] in (None,'partido'): break
print('tutorial',vis)
g.evaluate("TT.tutorial()"); velo(); g.evaluate("TT.alMenu()"); time.sleep(3.5); print('cancelado',pant(),g.evaluate("TT.J.modo")); b.fin()
r=[cv2.putText(cv2.imread(f),f[6:-4],(760,525),0,.8,(0,255,255),2) for f in F]
r=[cv2.resize(x,(640,360),interpolation=cv2.INTER_AREA) for x in r]
while len(r)%3: r.append(np.zeros_like(r[0]))
cv2.imwrite('out/t.jpg',np.vstack([np.hstack(r[i:i+3]) for i in range(0,len(r),3)]))
