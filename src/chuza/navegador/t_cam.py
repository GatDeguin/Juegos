from t_partida import *; import t_partida
def nav2(p,**k): return nav(p,extra=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/home/claude/work/test/persona.mjpeg'],**k)
t_partida.nav=lambda p,**k: nav2(p,**k)
EST={'pref':{'auto':False},'yo':{'n':'Gaston','control':'camara'},'rec':{},'des':{'tut':1},'est':{},'cap':3}
SIN='(s)=>{const J=CHUZA;for(let i=0;i<Math.round(s*60);i++)J.cuadro(1/60);return J.est}'
with sync_playwright() as p:
    b,g=abrir(p,est=EST,permissions=['camera']); 
    g.evaluate("""()=>{const J=CHUZA,o=J.pose.bind(J);window.__log=[];window.__n=0;J.cam.alLlegar=(l,t,ar)=>{__n++;o(l,t,ar);const j=J.partida&&J.jug();const f=j?.gesto?.fase,k=J.est+':'+(J.cp&&J.est==='calibrar'?J.cp.paso+':':'')+f;const u=__log[__log.length-1];if(!u||u[1]!==k)__log.push([Math.round(t),k])};const T=J.tirar.bind(J);window.__tiros=[];J.tirar=t=>{__tiros.push({...t,x:J.px});T(t)}}""")
    P=[]; g.context.on('request',lambda r:P.append(r.url[:90]) if not r.url.startswith(('blob:','data:','http://127.0.0.1')) else None)
    g.click('[data-a=practica]'); g.wait_for_timeout(100); g.click('[data-b="0"]'); g.click('[data-c=camara]'); t0=time.time(); fo=0; res=0
    ult=time.time(); foto_c=False
    while time.time()-t0<120:
        n=time.time(); d=min(.4,n-ult); ult=n; e=g.evaluate(SIN,d); g.wait_for_timeout(60)
        if e=='calibrar' and not foto_c and time.time()-t0>6: av(g,.02); foto(g,'05'); foto_c=True; ult=time.time()
        if e=='apuntar' and fo==0: av(g,.02); foto(g,'camap'); fo=1; ult=time.time()
        if g.evaluate('__tiros.length')>=4 and time.time()-t0>75: break
    print('conexiones externas en',round(time.time()-t0),'s:',P)
    print(g.evaluate('JSON.stringify({log:__log.slice(0,60),tiros:__tiros,n:__n,fps:CHUZA.cam.fps,lat:CHUZA.cam.lat,hilo:CHUZA.cam.hilo})')); print(round(time.time()-t0),'s'); g.evaluate("CHUZA.menu()"); g.wait_for_timeout(200); print('cámara liberada:',g.evaluate('CHUZA.cam.v.srcObject===null')); b.close()
