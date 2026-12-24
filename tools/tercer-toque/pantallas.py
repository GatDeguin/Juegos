from banco import *
import cv2,numpy as np,subprocess
F=[]
def hoja(w,h,sal,esc,nom,touch=False):
    b=Banco(w,h)
    if touch: b.c.close(); b.c=b.b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,accept_downloads=True); b.g=b.c.new_page(); b.g.on('pageerror',lambda e:b.err.append('ERR '+str(e)[:600])); b.g.add_init_script("window.__prueba=1;")
    b.abrir('Eco',{'todas':True}); g=b.g; I=[]
    for p in ['portada','gira','vestuario','practica','turnos','como','ajustes']:
        if p!='portada': g.evaluate("p=>{const x=document.querySelector(`#p-portada [data-v=${p}]`); x?x.click():document.querySelector('#p-portada [data-a=mouse]').click()}",p)
        b.logica(200); b.foto('out/x.png'); I.append(cv2.imread('out/x.png'))
        o=g.evaluate("""()=>{const p=document.querySelector('.pan.ve');return {pant:TT.J.pant,desb:document.documentElement.scrollWidth>innerWidth||p.scrollWidth>p.clientWidth+1,alto:[p.scrollHeight,p.clientHeight],chicos:[...p.querySelectorAll('button')].filter(x=>{const r=x.getBoundingClientRect();return r.width&&(r.height<36||r.right>innerWidth+1||r.left<-1)}).map(x=>x.textContent.trim().slice(0,14)+' '+Math.round(x.getBoundingClientRect().height))}}"""); print(nom,o)
        if p!='portada': g.keyboard.press('Escape')
    g.evaluate("TT.jugar('terraza')"); time.sleep(4); b.logica(150)
    if touch: g.touchscreen.tap(w*.6,h*.4)
    g.evaluate("()=>{const d=TT.img.dibujar;TT.img.dibujar=()=>{};for(let i=0;i<3000;i++){T0+=16.7;TT.paso(T0);const a=TT.J.P.acc;if(a&&a.k!=='saq'&&a.t-TT.J.P.t<.2)break;if(a&&a.k==='saq'&&i%60===0){TT.golpear()}if(a&&a.k==='saq'&&a.car>.8)TT.soltarSaque()}TT.img.dibujar=d}"); b.foto('out/x.png'); I.append(cv2.imread('out/x.png')); g.evaluate("TT.J.P&&document.querySelector('#btp')?.click()"); b.logica(5); b.foto('out/x.png'); I.append(cv2.imread('out/x.png'));print('pausa táctil',g.evaluate("TT.J.pant")); b.fin()
    if I[0].shape[1]!=esc: I=[cv2.resize(x,(esc,int(x.shape[0]*esc/x.shape[1])),interpolation=cv2.INTER_AREA) for x in I]
    cv2.imwrite(sal,np.hstack(I) if h>w else np.vstack([np.hstack(I[i:i+3]) for i in (0,3,6)]))
hoja(390,844,'out/m1.jpg',300,'vertical',True)
# permiso denegado / sin cámara
b=Banco(960,540,args=['--deny-permission-prompts']).abrir('Eco'); b.g.evaluate("TT.J.ctl='mouse'"); b.g.click('#p-portada [data-a=cam]'); b.g.click('[data-a=sede][data-v=galpon]'); time.sleep(3); b.logica(20); print('denegado:',b.g.evaluate("[TT.J.pant,document.querySelector('#c-e').textContent,document.querySelector('#c-m').textContent]")); b.foto('out/deneg.png'); b.g.click('#p-calibra [data-a=sinCam]'); time.sleep(4); print('sigue con mouse:',b.g.evaluate("[TT.J.pant,TT.J.ctl,TT.J.modo]")); b.fin()
