from t_partida import *
with sync_playwright() as p:
    b,g=abrir(p); 
    print('página:',g.evaluate("fetch('https://example.com').then(()=>'SALIÓ',e=>'bloqueado')"))
    print('hilo:',g.evaluate("new Promise(r=>{const w=new Worker(URL.createObjectURL(new Blob([\"fetch('https://example.com',{mode:'no-cors'}).then(()=>postMessage('SALIÓ'),e=>postMessage('bloqueado '+e.message));self.addEventListener('securitypolicyviolation',e=>postMessage('CSP '+e.effectiveDirective))\"])));w.onmessage=e=>r(e.data)})"))
    print(g.evaluate("JSON.stringify([CHUZA.efectos?.toString().slice(0,900)])")); b.close()
