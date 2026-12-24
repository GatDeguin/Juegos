from nav import *; import base64,subprocess
p0=servir()
with sync_playwright() as p:
    b,g=nav(p); g.goto(f'http://127.0.0.1:{p0}/dev/audio.html')
    for s,k in(('subsuelo',True),('estacion',True),('salina',False)):
        r=g.evaluate('([s,k])=>audio(s,k)',[s,k]); print(s,'pico',round(r['pk'],2),r['env']); open(f'a_{s}.wav','wb').write(base64.b64decode(r['b64']))
    b.close()
for s in('subsuelo','estacion','salina'): subprocess.run(f'ffmpeg -loglevel error -y -i a_{s}.wav -lavfi showspectrumpic=s=900x260:legend=0:scale=log:fscale=log a_{s}.png',shell=True)
import cv2,numpy as np; cv2.imwrite('a.png',np.vstack([cv2.imread(f'a_{s}.png') for s in('subsuelo','estacion','salina')]))
