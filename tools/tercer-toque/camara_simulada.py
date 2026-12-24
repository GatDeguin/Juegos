from banco import *
# juego manejado sólo por la cámara simulada, sin conexión
b=Banco(960,540,args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture='+os.path.join(AQUI,'camara.mjpeg')])
R=[]; b.g.on('request',lambda q:R.append(q.url[:90]) if not q.url.startswith(('data:','blob:')) else None); b.c.set_offline(False)
b.abrir('Eco'); g=b.g
g.evaluate("()=>{TT.J.ctl='cam';TT.conCamara(()=>{window.CAL=1}).then(()=>window.LISTA=1)}"); g.wait_for_function("window.LISTA",timeout=120000)
g.evaluate("()=>{const d=TT.img.dibujar;window.IV=setInterval(()=>{TT.img.dibujar=()=>{};TT.paso(performance.now());TT.img.dibujar=d},16)}"); g.wait_for_function("window.CAL",timeout=60000); print('calibrada')
for k in ['recepcion','armado','remate','bloqueo','saque']:
    g.evaluate("k=>{window.C={n:0,q:[]};TT.practica(k)}",k); time.sleep(3)
    g.evaluate("()=>{const P=TT.J.P,o=P.toque.bind(P);P.toque=(j,k,f,q)=>{if(j===P.yo){C.n++;C.q.push(k+':'+(q??1).toFixed(2))}return o(j,k,f,q)};const e=P.punto.bind(P);C.p=0;P.punto=(...a)=>{C.p++;return e(...a)}}")
    time.sleep(20); print(k,'pelotas',g.evaluate("C.p"),'contactos propios',g.evaluate("C.n"),g.evaluate("C.q.slice(0,8)"),'saltos',g.evaluate("TT.J.P.yo.z>=0"))
g.evaluate("clearInterval(IV)"); print('pedidos de red:',[r for r in R if not r.startswith('file:')]); b.fin()
