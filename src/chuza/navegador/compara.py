import cv2,numpy as np,sys
P=[a.split(':') for a in sys.argv[2:]]; F=[]
for c,r in P:
    a=cv2.resize(cv2.imread(f'/home/claude/chuza/out/galeria/{c}.jpg'),(560,315),interpolation=cv2.INTER_AREA); b=cv2.resize(cv2.imread(f'j_{r}.png'),(560,315),interpolation=cv2.INTER_AREA); F.append(np.hstack([a,b]))
if len(F)%2:F.append(F[0]*0)
cv2.imwrite(sys.argv[1],np.vstack([np.hstack(F[i:i+2]) for i in range(0,len(F),2)]))
