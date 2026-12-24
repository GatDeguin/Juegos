import sys; from nav import *
p0=servir()
with sync_playwright() as p:
    b,g=nav(p,w=1280,h=720); t=time.time(); g.goto(f'http://127.0.0.1:{p0}/Chuza.html'); 
    g.wait_for_function('document.querySelector("#carga").classList.contains("ido")||document.querySelector("#cargaT").textContent.startsWith("No se")',timeout=180000); print('carga',round(time.time()-t,1),'s',g.inner_text('#cargaT')); g.wait_for_timeout(1500); g.screenshot(path='j0.png'); b.close()
