from nav import *; import base64,subprocess
p0=servir()
with sync_playwright() as p:
    b,g=nav(p,w=640,h=480); g.goto(f'http://127.0.0.1:{p0}/dev/dev.html'); n=g.evaluate('iniP()'); t=time.time()
    ff=subprocess.Popen('ffmpeg -loglevel error -y -f image2pipe -c:v mjpeg -r 24 -i - -vf scale=640:480 -c:v mjpeg -q:v 4 -f mjpeg test/persona.mjpeg',shell=True,stdin=subprocess.PIPE)
    for i in range(n):
        d=base64.b64decode(g.evaluate('t=>cuadroP(t)',i/24).split(',')[1]); ff.stdin.write(d)
        if i in(40,110,152,165): open(f'v{i}.jpg','wb').write(d)
        if i==10: print('por cuadro',round((time.time()-t)/11,2),flush=True)
    ff.stdin.close(); ff.wait(); b.close()
