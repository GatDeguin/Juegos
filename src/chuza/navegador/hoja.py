import cv2,sys,numpy as np
T=[cv2.resize(cv2.imread(f'j_{n}.png'),(800,450),interpolation=cv2.INTER_AREA) for n in sys.argv[2:]]
if len(T)%2:T.append(T[0]*0)
cv2.imwrite(sys.argv[1],np.vstack([np.hstack(T[i:i+2]) for i in range(0,len(T),2)]))
