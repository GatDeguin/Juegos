import cv2,numpy as np,json,os,sys
from web import shots
O='/home/claude/work/tt/'
def grade(n):
    f=O+f'out/f{n:02d}.png'; pr=not os.path.exists(f)
    if pr: f=O+f'out/p{n:02d}.png'
    im=cv2.imread(f); im=cv2.resize(im,(1600,900),interpolation=cv2.INTER_LANCZOS4)
    b=cv2.GaussianBlur(im,(0,0),1.1); im=cv2.addWeighted(im,1.45,b,-.45,0) if not pr else im
    # resplandor de las luces altas
    s=cv2.resize(im,(400,225),interpolation=cv2.INTER_AREA); hi=cv2.subtract(s,np.full_like(s,178)); g=cv2.addWeighted(cv2.GaussianBlur(hi,(0,0),5),.9,cv2.GaussianBlur(hi,(0,0),22),1.1,0); im=cv2.add(im,cv2.resize(g,(1600,900),interpolation=cv2.INTER_CUBIC))
    con={18:.75,2:.35,14:.5,15:.5,16:.5}.get(n,.55); x=np.arange(256)/255.; y=x*(1-con)+con*(x*x*(3-2*x)); im=cv2.LUT(im,(np.clip(y,0,1)*255).astype(np.uint8))
    h=cv2.cvtColor(im,cv2.COLOR_BGR2HSV); h[...,1]=cv2.LUT(h[...,1],np.clip(np.arange(256)*{14:.98,15:.93,16:.95,10:1.0,17:1.0,2:1.05,4:1.05}.get(n,.98),0,255).astype(np.uint8)); im=cv2.cvtColor(h,cv2.COLOR_HSV2BGR)
    if n in(14,15,16): im=cv2.merge([cv2.LUT(c,np.clip(np.arange(256)*g,0,255).astype(np.uint8)) for c,g in zip(cv2.split(im),(.90,1.055,.955))])
    # borde óptico: desenfoque radial leve y viñeta
    Y,X=np.mgrid[0:900,0:1600].astype(np.float32); r=np.sqrt(((X-800)/800)**2+((Y-450)/450)**2)
    if n in(8,9,11,15,16,12):
        acc=np.zeros((900,1600,3),np.float32)
        for i in range(12): cv2.accumulate(cv2.warpAffine(im,cv2.getRotationMatrix2D((800,450),0,1+.0022*i),(1600,900),borderMode=cv2.BORDER_REPLICATE),acc)
        acc=(acc/12).astype(np.uint8); k=(np.clip((r-.80)/.55,0,1)*255).astype(np.uint8); k=cv2.merge([k]*3); im=cv2.add(cv2.multiply(im,255-k,scale=1/255),cv2.multiply(acc,k,scale=1/255))
    v=(np.clip(1-.34*np.clip(r-.45,0,2)**1.6,0,1)*255).astype(np.uint8); im=cv2.multiply(im,cv2.merge([v]*3),scale=1/255)
    gr=np.random.default_rng(n).normal(0,2.6,(900,1600)).astype(np.int8); im=np.clip(im.astype(np.int16)+gr[...,None],0,255).astype(np.uint8)
    cv2.imwrite(O+f'bg/{n:02d}.jpg',im,[cv2.IMWRITE_JPEG_QUALITY,95]); return pr
CSS='''<style>
:root{--t:#efe7d6;--i:#241016;--g:#8c1a2b;--a:#ffb43a;--m:#7dffd0}
body{position:relative;font-family:'Archivo Narrow';color:#fff;background:#111}
.bg{position:absolute;inset:0;width:1600px;height:900px}
.c{position:absolute;color:var(--i);background:repeating-linear-gradient(90deg,#0000 0 3px,#0000000d 3px 4px),repeating-linear-gradient(0deg,#0000 0 3px,#0000000b 3px 4px),linear-gradient(#f6efe0,#e2d8c3);padding:10px 26px;filter:drop-shadow(0 5px 7px #0008);
clip-path:polygon(0 0,100% 0,calc(100% - 6px) 10%,100% 20%,calc(100% - 5px) 31%,100% 42%,calc(100% - 7px) 55%,100% 66%,calc(100% - 4px) 78%,100% 90%,calc(100% - 5px) 100%,4px 100%,0 88%,6px 77%,0 64%,5px 52%,0 41%,7px 30%,0 19%,5px 9%)}
.s{position:absolute;filter:drop-shadow(0 5px 7px #0008)}.s .c{position:relative;filter:none}
.d{font-family:Truculenta;font-weight:900;line-height:.86;letter-spacing:.5px}
.h{font-family:'Caveat Brush'}.n{font-family:'Saira Extra Condensed';font-weight:800;line-height:.8}
.p{position:absolute;font-weight:600;font-size:23px;line-height:1.3;text-shadow:0 2px 8px #000c,0 0 2px #0009}
.k{display:inline-block;min-width:34px;text-align:center;padding:1px 8px;border:2px solid currentColor;border-radius:6px;font-weight:700;font-size:20px;line-height:1.25}
</style>'''
def tape(x,y,html,rot=0,size=30,cls='',st='',dark=False,right=False):
    pos=f'right:{x}px' if right else f'left:{x}px'; d='background:repeating-linear-gradient(90deg,#fff0 0 3px,#0002 3px 4px),linear-gradient(#9c2033,#7a1424);color:#fff3dc;' if dark else ''
    return f'<div class="s" style="{pos};top:{y}px;transform:rotate({rot}deg)"><div class="c {cls}" style="font-size:{size}px;{d}{st}">{html}</div></div>'
def strokes(k,x=0,y=0,s=1.,on='#ffb43a',off='#ffffff40',inline=False):
    P=['M20 4C17 24 13 44 7 66','M50 2C47 24 42 45 37 67','M80 5C77 25 73 46 66 65']; t=''.join(f'<path d="{p}" stroke="{on if i<k else off}" stroke-width="11" stroke-linecap="round" fill="none"/>' for i,p in enumerate(P))
    return f'<svg {"" if inline else f"style=position:absolute;left:{x}px;top:{y}px;filter:drop-shadow(0_3px_5px_#000a)".replace("_"," ")} width="{88*s}" height="{72*s}" viewBox="0 0 88 72">{t}</svg>'
def score(a,b,k,ta='GALPÓN',tb='DÁRSENA',sets='1 – 1',serve=0):
    h=f'<div style="display:flex;align-items:center;gap:14px"><span class="d" style="font-size:33px">{ta}</span><span class="n" style="font-size:62px;color:var(--g)">{a}</span><span style="width:3px;height:40px;background:#2410163a;transform:rotate(14deg)"></span><span class="n" style="font-size:62px">{b}</span><span class="d" style="font-size:33px">{tb}</span></div>'
    st=f'style="position:absolute;left:52px;top:128px;filter:drop-shadow(0 3px 5px #000a)"'
    return tape(38,34,h,-1.1,st='padding:12px 28px 12px')+(f'<div {st}>{strokes(k,s=.86,inline=True)}</div>' if k is not None else '')
BN=[('head','neck01'),('neck01','upperarm01.L'),('neck01','upperarm01.R'),('upperarm01.L','lowerarm01.L'),('lowerarm01.L','wrist.L'),('wrist.L','finger3-1.L'),('upperarm01.R','lowerarm01.R'),('lowerarm01.R','wrist.R'),('wrist.R','finger3-1.R'),('neck01','root'),('root','upperleg01.L'),('root','upperleg01.R'),('upperleg01.L','lowerleg01.L'),('lowerleg01.L','foot.L'),('upperleg01.R','lowerleg01.R'),('lowerleg01.R','foot.R')]
def mirror(n,x=1376,y=690,w=186,h=172,lab='Tu cuerpo'):
    J=json.load(open(O+f'out/j{n:02d}.json')); P={k:np.array([-v[0],-v[2]]) for k,v in J.items()}; c=np.array(list(P.values())); lo,hi=c.min(0),c.max(0); s=min((w-46)/max(hi[0]-lo[0],.5),(h-40)/max(hi[1]-lo[1],.6)); m=(lo+hi)/2; Q={k:(v-m)*s+[w/2,h/2+4] for k,v in P.items()}
    L=''.join(f'<path d="M{Q[a][0]:.1f} {Q[a][1]:.1f}L{Q[b][0]:.1f} {Q[b][1]:.1f}"/>' for a,b in BN); hd=Q['head']
    dots=''.join(f'<circle cx="{Q[k][0]:.1f}" cy="{Q[k][1]:.1f}" r="5.5" fill="#ffb43a"/>' for k in('wrist.L','wrist.R'))
    return f'<svg style="position:absolute;left:{x}px;top:{y}px" width="{w}" height="{h}"><rect width="{w}" height="{h}" rx="12" fill="#0a1416" opacity=".62"/><g stroke="#f3ead6" stroke-width="4.5" stroke-linecap="round" fill="none">{L}<circle cx="{hd[0]:.1f}" cy="{hd[1]-11:.1f}" r="11"/></g>{dots}</svg>'
def title(x,y,s=1.,st=''):
    return f'<div style="position:absolute;left:{x}px;top:{y}px;{st}"><div class="d" style="font-size:{206*s}px;color:#fff3dc;text-shadow:0 6px 0 #5d0f1c,0 14px 40px #0009;letter-spacing:-1px;line-height:.80">TERCER<br>TOQUE</div></div>'
def btn(x,y,t,sub='',on=False,w=430):
    return tape(x,y,f'<div style="display:flex;justify-content:space-between;align-items:baseline;gap:26px;width:{w-52}px"><span class="d" style="font-size:38px">{t}</span><span style="font-weight:600;font-size:19px;opacity:.75">{sub}</span></div>',(-.8 if on else .4),dark=on,st='padding:14px 26px 13px')
def hint(t,sub='',y=780,x=None,w=None):
    s=f'<span class="d" style="font-size:42px">{t}</span>'+(f'<div style="font-weight:600;font-size:22px;line-height:1.2;margin-top:7px">{sub}</div>' if sub else '')
    pos=f'left:{x}px' if x is not None else 'left:50%;transform:translateX(-50%) rotate(-.6deg)'
    return f'<div class="s" style="{pos};top:{y}px;white-space:nowrap"><div class="c" style="padding:14px 32px;text-align:{"left" if x is not None else "center"}">{s}</div></div>'
key=lambda k:f'<span class="k">{k}</span>'
shade=lambda d,a=.8,w=60:f'<div style="position:absolute;inset:0;background:linear-gradient({d},rgba(16,6,8,{a}),rgba(16,6,8,0) {w}%)"></div>'
def ui(n):
    if n==1: return shade('90deg',.86,58)+title(84,120)+f'<div style="position:absolute;left:648px;top:134px">{strokes(3,s=1.55,inline=True)}</div>'+'<div class="p" style="left:90px;top:478px;font-size:29px">Vóley en primera persona.<br>Tus brazos son los brazos del juego.</div>'+btn(84,590,'Jugar con webcam','',True)+btn(84,674,'Mouse y teclado')+'<div class="p" style="left:92px;top:782px;font-size:25px;word-spacing:2px">La gira &nbsp;&nbsp;·&nbsp;&nbsp; Práctica &nbsp;&nbsp;·&nbsp;&nbsp; Turnos en casa &nbsp;&nbsp;·&nbsp;&nbsp; Ajustes</div><div class="p" style="left:92px;top:834px;font-size:18px;opacity:.8">La imagen de tu cámara se procesa en este equipo.</div>'
    if n==2:
        J=json.load(open(O+'out/j02.json')); f=1/np.tan(29*np.pi/180); C=np.array([0,-3.05,1.22]); d=np.array([0,0,1.14])-C; d/=np.linalg.norm(d); r=np.array([1.,0,0]); u=np.cross(r,d); W,H=1010,568
        pr=lambda p:(lambda q:np.array([W/2+(q@r)/(q@d)*f*W/2, H/2-(q@u)/(q@d)*f*W/2]))(np.array(p)-C); Q={k:pr(v) for k,v in J.items()}
        L=''.join(f'<path d="M{Q[a][0]:.0f} {Q[a][1]:.0f}L{Q[b][0]:.0f} {Q[b][1]:.0f}"/>' for a,b in BN if a!='head'); D=''.join(f'<circle cx="{v[0]:.0f}" cy="{v[1]:.0f}" r="7"/>' for k,v in Q.items() if k not in('head','root','neck01'))
        ok=lambda t,o:f'<div style="display:flex;gap:16px;align-items:center;margin-bottom:17px;font-size:27px;font-weight:600;opacity:{1 if o else .55}"><svg width="30" height="26"><path d="M3 14l8 9L27 3" fill="none" stroke="{"#ffb43a" if o else "#ffffff50"}" stroke-width="6" stroke-linecap="round"/></svg>{t}</div>'
        return f'<style>.bg{{filter:blur(34px) brightness(.32) saturate(.8);transform:scale(1.1)}}</style><div style="position:absolute;left:64px;top:150px;width:{W}px;height:{H}px;border-radius:14px;overflow:hidden;box-shadow:0 24px 60px #000a"><img src="file://{O}bg/02.jpg" style="width:100%;height:100%;object-fit:cover"><svg width="{W}" height="{H}" style="position:absolute;inset:0"><g stroke="#fff3dc" stroke-width="6" stroke-linecap="round" opacity=".92">{L}</g><g fill="#ffb43a">{D}</g></svg></div>'+tape(44,118,'<span class="d" style="font-size:30px">Vos</span>',-3,st='padding:8px 22px')+tape(880,692,'<span class="d" style="font-size:30px">Se ven tus dos manos</span>',1.4,st='padding:10px 26px')+f'<div style="position:absolute;left:1130px;top:146px;width:420px"><div class="d" style="font-size:96px;color:#fff3dc">Ponete en cancha</div><div style="font-size:28px;line-height:1.32;margin:24px 0 34px;font-weight:500">Levantá las manos como para armar y quedate quieto un segundo. Con eso mido tu alcance.</div>{ok("Cabeza y hombros",1)}{ok("Codos y muñecas",1)}{ok("Cadera y rodillas",1)}{ok("Manos abiertas",0)}</div>'+'<div class="p" style="left:70px;top:806px;font-size:21px;opacity:.85">También podés jugar sentado: la cadera deja de contar y el salto pasa a los hombros.</div>'
    if n==3:
        def ph(i,x,y,r,t,s,lock=False,w=560,h=336,pos='50% 50%'): return f'<div style="position:absolute;left:{x}px;top:{y}px;transform:rotate({r}deg);filter:drop-shadow(0 14px 18px #0009)"><div style="background:#f4eddf;padding:14px 14px 0;width:{w}px"><div style="height:{h-84}px;background:url(file://{O}bg/{i:02d}.jpg) {pos}/112%;{"filter:grayscale(.75) brightness(.72)" if lock else ""}"></div><div style="display:flex;justify-content:space-between;align-items:center;height:70px;color:#241016;padding:0 6px"><span class="d" style="font-size:38px">{t}</span><span class="h" style="font-size:25px;color:{"#8c1a2b" if not lock else "#6b5d55"}">{s}</span></div></div><div class="c" style="left:{w//2-60}px;top:-20px;width:120px;height:38px;padding:0;transform:rotate({-r*2}deg);opacity:.93"></div></div>'
        return f'<style>.bg{{display:none}}body{{background:#0d4449 url(file://{O}tex/painted_plaster_wall_Diffuse.jpg) 0 0/900px;background-blend-mode:multiply}}</style><div style="position:absolute;inset:0;background:radial-gradient(circle at 60% 30%,#ffca7a2e,#041a1dcc 85%)"></div><div class="d" style="position:absolute;left:78px;top:92px;font-size:150px;color:#fff3dc;text-shadow:0 6px 0 #5d0f1c">La<br>gira</div><div class="p" style="left:84px;top:380px;width:270px;font-size:26px">Cuatro sedes. En cada una cambian el piso, el viento, la luz y la forma de jugar.</div>'+ph(13,420,70,-2.2,'El Galpón','ganaste 3 a 1')+ph(15,1000,54,1.6,'La Restinga','ganaste 2 a 1')+ph(17,398,472,1.4,'Terraza 21','próxima parada')+ph(12,1008,478,-1.5,'Estadio Federal','ganá en la Terraza',True)+f'<div style="position:absolute;left:84px;top:640px">{strokes(2,s=1.2,inline=True)}</div><div class="p" style="left:84px;top:744px;font-size:22px;width:280px">Dos sedes ganadas de cuatro</div>'.replace('Dos sedes ganadas de cuatro','Te faltan la terraza y la final')
    if n==4:
        row=lambda a,b:f'<div style="display:flex;align-items:center;justify-content:space-between;height:63px;border-bottom:2px solid #ffffff26;font-size:26px"><span style="font-weight:500;opacity:.85">{a}</span><span style="font-weight:700;display:flex;gap:10px;align-items:center">{b}</span></div>'
        sw=''.join(f'<i style="width:44px;height:44px;border-radius:50%;background:linear-gradient(115deg,{a} 50%,{b} 50%);{"outline:4px solid #ffb43a;outline-offset:3px" if i==0 else ""}"></i>' for i,(a,b) in enumerate((('#efe6d2','#8c1a2b'),('#0d5560','#f3c64b'),('#f06a4d','#fff3dc'),('#1d2a6b','#e9edff'))))
        return shade('90deg',.95,70)+'<div class="d" style="position:absolute;left:74px;top:70px;font-size:108px;color:#fff3dc">Vestuario</div>'+f'<div style="position:absolute;left:78px;top:204px;width:560px">{row("Nombre en la espalda","Gastón")}{row("Número","<span class=n style=font-size:50px>7</span>")}{row("Camiseta",sw)}{row("Mano hábil","Derecha")}{row("Altura del avatar","1,92 m")}{row("Peinado","Corto")}{row("Cintas en los dedos","Índice, mayor y anular")}{row("Muñequera","Granate, izquierda")}</div>'+btn(74,756,'Listo','',True,250)+tape(350,760,'<span class="d" style="font-size:34px">Sumar otra persona</span>',.6,st='padding:14px 26px')
    if n==5: return f'<div class="p" style="left:46px;top:38px;font-size:27px"><span class="d" style="font-size:52px">Recepción</span></div>'+f'<div style="position:absolute;left:46px;top:104px">{strokes(1,s=.86,inline=True)}</div>'+hint('Juntá las manos','Estirá los brazos y llevalos a la silueta verde. No pegues: acompañá.',34)+mirror(5)
    if n==6: return score(18,17,1)+hint('Limpia','A la zona 3. Vera puede armar a los dos lados.',776,38)+mirror(6)
    if n==7: return score(18,17,2)+hint('Toro viene por 4','Empujá con las dos manos hacia donde querés mandarla.',776)+mirror(7,1376,34)
    if n==8: return score(23,23,3)
    if n==9: return shade('0deg',.8,24)+score(20,21,None)+'<div class="p" style="left:0;right:0;top:812px;text-align:center;font-size:30px">Manos firmes, dedos abiertos. Seguí su hombro, no la pelota.</div>'
    if n==10:
        tk_=lambda t,s,on:f'<div style="opacity:{1 if on else .62}"><div class="d" style="font-size:38px;color:{"#ffb43a" if on else "#fff3dc"}">{t}</div><div style="font-size:21px;font-weight:500">{s}</div></div>'
        return score(7,5,None,tb='DÁRSENA')+shade('0deg',.72,30)+f'<div style="position:absolute;left:480px;top:772px;display:flex;gap:64px;text-shadow:0 2px 8px #000c">{tk_("Flotado","Palma firme, frená al tocar",1)}{tk_("Con efecto","Cerrá la muñeca arriba",0)}{tk_("Con salto","Impulsate antes del golpe",0)}</div>'+mirror(10)
    if n==11: return score(21,21,1)+hint('¡Viva!','La mano abajo cuenta. Volvé al centro, sigue el punto.',34,900)
    if n==12: return shade('270deg',.78,40)+'<div style="position:absolute;left:0;right:0;top:0;height:74px;background:#000"></div><div style="position:absolute;left:0;right:0;bottom:0;height:74px;background:#000"></div>'+'<div class="d" style="position:absolute;right:74px;top:118px;font-size:112px;color:#fff3dc;text-align:right;text-shadow:0 5px 0 #5d0f1c,0 10px 40px #000">Tercer<br>toque</div>'+f'<div style="position:absolute;right:78px;top:322px">{strokes(3,s=1.1,inline=True)}</div>'+'<div class="p" style="right:78px;top:426px;text-align:right;font-size:25px;width:330px">El tiempo se estira. Girá la muñeca para elegir el hueco.</div>'+tape(486,742,'<span class="d" style="font-size:34px">Entre las manos</span>',-1,st='padding:10px 24px')
    if n==13: return score(22,21,3)+f'<div class="p" style="right:46px;top:44px;font-size:22px">{key("C")} &nbsp;Cámara lateral</div>'
    if n==14:
        return '<div class="d" style="position:absolute;left:56px;top:44px;font-size:78px;color:#fff3dc;text-shadow:0 4px 0 #5d0f1c,0 6px 24px #0009">Pizarra</div>'+hint('Corta por el centro','Bloquean la línea. El fondo quedó solo: ahí va un toque de nudillos.',772,56)+f'<div class="p" style="right:46px;top:50px;font-size:22px">{key("Tab")} &nbsp;Volver al punto</div>'
    if n==15: return score(12,11,2,'RESTINGA','MAREJADA')+'<div class="p" style="right:46px;top:44px;font-size:24px;display:flex;gap:12px;align-items:center"><svg width="46" height="30"><path d="M2 15h36M28 5l12 10-12 10" fill="none" stroke="#ffb43a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>Viento de mar, 14 km/h</div>'
    if n==16: return score(15,16,1,'RESTINGA','MAREJADA')+f'<div class="p" style="right:46px;top:44px;font-size:22px">{key("C")} &nbsp;Cámara de seguimiento</div>'
    if n==17:
        r_=lambda a,b,c:f'<div style="display:flex;justify-content:space-between;gap:50px;font-size:27px;font-weight:{700 if c else 600};color:{"#8c1a2b" if c else "#241016"};line-height:1.5"><span>{a}</span><span>{b}</span></div>'
        return tape(44,40,'<div class="d" style="font-size:66px">Turno de Caro</div><div style="font-weight:600;font-size:24px;margin-top:8px">Duelo de remates, tercera pelota de cinco</div>',-1.2,st='padding:20px 34px')+tape(44,40,f'<div style="width:270px">{r_("Caro","6 puntos",1)}{r_("Nico","5 puntos",0)}{r_("Vos","4 puntos",0)}{r_("Mamá","2 puntos",0)}</div>',1.1,st='padding:16px 30px',right=True)
    if n==18: return '<div style="position:absolute;left:78px;top:640px"><div class="d" style="font-size:150px;color:#fff3dc;text-shadow:0 6px 0 #5d0f1c,0 10px 40px #000">La final</div><div style="font-size:30px;font-weight:600;margin-top:16px;text-shadow:0 2px 8px #000">El Galpón contra Andina<br>Estadio Federal</div></div>'
    if n==19:
        sl=lambda a,p,v:f'<div style="margin-bottom:23px"><div style="display:flex;justify-content:space-between;font-size:23px;font-weight:600;margin-bottom:10px"><span>{a}</span><span>{v}</span></div><div style="height:6px;border-radius:3px;background:#ffffff40;position:relative"><i style="position:absolute;left:0;top:0;height:6px;width:{p}%;background:#ffb43a;border-radius:3px"></i><i style="position:absolute;left:calc({p}% - 11px);top:-8px;width:22px;height:22px;border-radius:50%;background:#fff3dc"></i></div></div>'
        return shade('270deg',.95,52)+'<div style="position:absolute;inset:26px;border:2px solid #fff3dc55;pointer-events:none"></div>'+f'<div style="position:absolute;right:74px;top:92px;width:340px"><div class="d" style="font-size:78px;color:#fff3dc;margin-bottom:38px">Modo foto</div>{sl("Momento",62,"–0,18 s")}{sl("Órbita",38,"42°")}{sl("Altura",24,"1,7 m")}{sl("Lente",55,"35 mm")}{sl("Enfoque",44,"3,1 m")}{sl("Gotas",80,"80 %")}</div>'+tape(74,730,'<span class="d" style="font-size:36px">Guardar foto</span>',-1,dark=True,right=True,st='padding:14px 28px')+tape(320,734,'<span class="d" style="font-size:36px">Clip</span>',.8,right=True,st='padding:14px 26px')
    if n==20:
        it=lambda a,b:f'<div style="display:flex;justify-content:space-between;align-items:baseline;gap:44px;font-size:26px;font-weight:600;line-height:1.55"><span>{a}</span><span class="n" style="font-size:44px;color:#8c1a2b">{b}</span></div>'
        return tape(44,36,'<div class="d" style="font-size:98px">Campeones</div><div style="font-weight:600;font-size:26px;margin-top:10px">El Galpón 3, Andina 2. Quinto set, 15 a 13.</div>',-1.6,st='padding:24px 38px')+tape(48,560,f'<div style="width:300px">{it("Remates ganados","11")}{it("Bloqueos","4")}{it("Saques directos","2")}{it("Tu mejor tercer toque","96")}</div>',1.2,st='padding:18px 32px',right=True)+btn(44,776,'Revancha','',True,270)+tape(340,780,'<span class="d" style="font-size:36px">Ver los tres mejores puntos</span>',.5,st='padding:14px 28px')
NM={1:'portada',2:'calibracion',3:'la-gira',4:'vestuario',5:'tutorial-recepcion',6:'pov-recepcion',7:'pov-armado',8:'pov-remate',9:'pov-bloqueo',10:'pov-saque-terraza',11:'pov-plancha',12:'tercer-toque',13:'camara-lateral',14:'pizarra-cenital',15:'pov-playa',16:'playa-seguimiento',17:'duelo-por-turnos',18:'entrada-final',19:'modo-foto',20:'campeones'}
if __name__=='__main__':
    ns=list(map(int,sys.argv[1:])) or list(range(1,21)); it=[]
    for n in ns:
        if n!=3: grade(n)
        it.append((CSS+f'<img class="bg" src="file://{O}bg/{n:02d}.jpg">'+ui(n),O+f'final/{n:02d}-{NM[n]}.jpg'))
    shots(it,1600,900)
