import cv2,sys,numpy as np
pre=sys.argv[1]; out=sys.argv[2]; T=[]
for n in sys.argv[3:]:
    i=cv2.imread(f'r/{pre}{n}.png'); i=np.zeros((360,640,3),'uint8') if i is None else cv2.resize(i,(640,360),interpolation=cv2.INTER_AREA); cv2.putText(i,n,(8,28),0,.9,(255,255,255),2); T.append(i)
c=2
while len(T)%c: T.append(T[0]*0)
cv2.imwrite(out,np.vstack([np.hstack(T[k:k+c]) for k in range(0,len(T),c)]))
