import sys; from t_partida import *
AUTO='''(tope)=>new Promise(async R=>{const J=CHUZA;let n=0;const t0=performance.now();const log=[];while(performance.now()-t0<tope*1000){for(let i=0;i<12;i++){if(J.est==='apuntar'&&!J.sw&&J.jug()&&!J.jug().ia){J.sw={tecla:true,pull:0};J.__k=0}if(J.sw?.tecla&&(J.__k=(J.__k||0)+1)>55)J.lanzarTecla();if(['rival','rodando','resultado'].includes(J.est))J.rapido=true;J.cuadro(1/60)}if(J.est==='cambio')J.seguir?.();if(J.est==='final')break;if(J.rep&&!J.rep.auto)break;await new Promise(r=>setTimeout(r,1))}R(JSON.stringify({est:J.est,s:Math.round((performance.now()-t0)/1000),pl:J.partida?.J?.map(j=>[j.n,j.pl.cuadros.map(c=>c.join('')).join('|')]),hechos:J.partida?.hechos}))})'''
def pasos(g,*sel):
    for s in sel:
        for i in range(60):
            if g.locator(s).count() and g.locator(s).first.is_visible(): break
            g.wait_for_timeout(100); av(g,.05)
        g.click(s); g.wait_for_timeout(120)
CASOS={
 'historia1':(['[data-a=jugar]','[data-i="0"]','[data-b="0"]','[data-c=mouse]','[data-g=seguir]'],'subsuelo'),
 'historia2':(['[data-a=jugar]','[data-i="1"]','[data-b="0"]','[data-c=mouse]','[data-g=seguir]'],'estacion'),
 'historia3':(['[data-a=jugar]','[data-i="2"]','[data-b="0"]','[data-c=mouse]','[data-g=seguir]'],'salina'),
 'chico':(['[data-a=chico]','[data-c=mouse]'],'x'),'turnos':(['[data-a=turnos]','[data-t=mas]','[data-t=ya]'],'x'),'remates':(['[data-a=remates]','[data-b="0"]','[data-c=mouse]'],'x')}
if __name__=='__main__':
    EST={'pref':{'auto':False},'yo':{'n':'Gaston'},'rec':{},'des':{'tut':1},'est':{},'cap':3}
    with sync_playwright() as p:
        for c in sys.argv[1:] or CASOS:
            b,g=abrir(p,est=EST); q,_=CASOS[c]; pasos(g,*q[:4]); 
            if len(q)>4: 
                for i in range(100):
                    if g.evaluate('CHUZA.esc')=='intro': break
                    g.wait_for_timeout(100); av(g,.05)
                g.wait_for_timeout(700); av(g,.8); foto(g,c+'_i'); pasos(g,q[4])
            for i in range(100):
                e=g.evaluate('CHUZA.est'); 
                if e in('apuntar','cambio'): break
                g.wait_for_timeout(100); g.evaluate('CHUZA.cuadro(.016)')
            if e=='cambio': g.wait_for_timeout(500); av(g,.3); foto(g,c+'_t'); g.click('[data-g=seguir]'); g.wait_for_timeout(600)
            av(g,1.2); foto(g,c+'_a'); r=g.evaluate(AUTO,150); print(c,r); g.wait_for_timeout(1000); av(g,1.8); foto(g,c+'_f'); print('   ',g.inner_text('#pant').replace('\n',' / ')[:200]); b.close()
