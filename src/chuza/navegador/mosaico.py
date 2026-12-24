import cv2,numpy as np
r=lambda n,h=560:(lambda i:cv2.resize(i,(int(i.shape[1]*h/i.shape[0]),h),interpolation=cv2.INTER_AREA))(cv2.imread(f'/home/claude/work/j_{n}.png'))
a=np.hstack([r(n) for n in('cel_v','cel_bv','cel_cv','cel_av','cel_rv')]); b=np.hstack([r(n,300) for n in('cel_h','cel_bh','cel_ah')]); c=np.hstack([r(n,300) for n in('perm','pausa','chica','ultra')])
W=max(x.shape[1] for x in(a,b,c)); cv2.imwrite('/home/claude/work/h.png',np.vstack([np.pad(x,((0,0),(0,W-x.shape[1]),(0,0))) for x in(a,b,c)]))
