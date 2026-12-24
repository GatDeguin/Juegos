from banco import *
import cv2,numpy as np,subprocess,os
# repetición automática, resumen de mejores jugadas y clip de video
b=Banco(1280,720).abrir('Eco',{'todas':True}); g=b.g; I=[]
g.click('#p-portada [data-a=ir][data-v=vestuario]'); b.logica(240); b.foto('out/u_vest.png'); I.append('out/u_vest.png'); g.keyboard.press('Escape')
g.evaluate("TT.jugar('galpon')"); time.sleep(3)
g.evaluate("""()=>{window.BOT=()=>{const P=TT.J.P,a=P.acc,m=TT.mouse;if(!a)return;const r=a.t-P.t;if(a.k==='saq'){m.x=.2;m.y=.3;if(a.est==='listo'){if(P.t>P.tf+.6)TT.golpear()}else if(a.car>.82)TT.soltarSaque();return}if(a.k==='rem'){m.x=P.t%2<1?.8:-.8;m.y=0;if(r<.05&&!a.usado)TT.golpear();return}if(a.k==='blo'){if(r<.33)TT.golpear();return}m.x=0;if(r<.03&&!a.usado)TT.golpear()};window.AV=(n,f)=>{const d=TT.img.dibujar;TT.img.dibujar=()=>{};let i=0;for(;i<n;i++){T0+=16.667;TT.paso(T0);BOT();if(f())break}TT.img.dibujar=d;return i}}""")
for _ in range(60):
    g.evaluate("AV(1200,()=>!!TT.J.rep)"); time.sleep(.6)
    if g.evaluate("!!TT.J.rep"): break
print('repetición',g.evaluate("[!!TT.J.rep,TT.J.P.pts,TT.J.P.est.puntosRemate]")); b.logica(70); b.foto('out/u_rep.png'); I.append('out/u_rep.png')
g.evaluate("()=>{TT.J.rep&&(TT.J.rep.i=1e9)}"); b.logica(3); b.logica(60); 
# clip: el bucle real corre solo
g.keyboard.press('p'); print(g.evaluate("TT.J.pant")); g.evaluate("()=>{window.RL=1;(function q(n){if(!RL)return;TT.paso(n);requestAnimationFrame(q)})(performance.now())}")
with g.expect_download(timeout=150000) as d: g.click('[data-a=clip]')
d.value.save_as('out/clip'+os.path.splitext(d.value.suggested_filename)[1]); g.evaluate("RL=0"); print('clip',d.value.suggested_filename); time.sleep(.3)
for _ in range(80):
    if g.evaluate("TT.J.pant")=='fin': break
    if g.evaluate("TT.J.pant")=='foto': g.click('[data-a=nofoto]'); g.click('[data-a=sigue]'); g.evaluate("T0=performance.now()")
    g.evaluate("AV(1500,()=>TT.J.P.fin)"); time.sleep(.7)
time.sleep(3); print('fin',g.evaluate("[TT.J.pant,TT.J.P.pts,TT.J.guard?.length]")); b.logica(60); b.foto('out/u_fin.png'); I.append('out/u_fin.png')
if g.evaluate("TT.J.guard?.length"):
    g.click('[data-a=rep]'); b.logica(60); print('mejores',g.evaluate("[TT.J.pant,!!TT.J.rep]")); b.logica(4000); print('vuelve',g.evaluate("TT.J.pant"))
b.fin(); subprocess.run('ls -la out/clip*; ffprobe -v error -show_entries stream=codec_name,width,height,duration out/clip.*',shell=True)
v=cv2.imread; r=[v(x) for x in I]; r=[cv2.resize(x,(960,540)) for x in r]; r+= [np.zeros_like(r[0])]*(len(r)%2); cv2.imwrite('out/t.jpg',np.vstack([np.hstack(r[i:i+2]) for i in range(0,len(r),2)]))
