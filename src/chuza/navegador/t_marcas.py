from t_partida import *
with sync_playwright() as p:
    b,g=abrir(p); r=g.evaluate("""async(n)=>{const C=CHUZA.cam;await C.motor();const out=[];for(let i=1;i<=n;i++){const im=await createImageBitmap(await(await fetch('/test/fr/'+String(i).padStart(4,'0')+'.jpg')).blob(),{resizeWidth:384,resizeHeight:288});const t=1000+i*1000/24;out.push(await new Promise(r=>{C.w.onmessage=e=>r(e.data.l&&e.data.l.map(q=>[q.x,q.y,q.z,q.visibility].map(v=>+v.toFixed(4))));C.w.postMessage({b:im,t,ep:0},[im])}))}return out}""",480)
    json.dump(r,open('test/marcas.json','w')); print(len(r),sum(1 for q in r if q)); b.close()
