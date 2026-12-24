# Siluetas y articulaciones reales del modelo, proyectadas a SVG
import numpy as np,cv2,json
from human import *
import bpy
from sedes import pose_stand,relax,pose_release
b=base(); FC=[f for f,g in zip(b['F'],b['G']) if g=='body']
J={'cab':'Head','hd':'RightArm','cd':'RightForeArm','md':'RightHand','hi':'LeftArm','ci':'LeftForeArm','mi':'LeftHand','cad':'RightUpLeg','cai':'LeftUpLeg','rd':'RightLeg','ri':'LeftLeg','td':'RightFoot','ti':'LeftFoot'}
def sil(H,view):
    X=H.verts()[:13380]; S=420
    pr=(lambda p:np.stack([p[...,0],p[...,2]],-1)) if view=='f' else (lambda p:np.stack([p[...,1],p[...,2]],-1))
    P=pr(X); off=np.array([1.2,.1]); im=np.zeros((900,1010),'uint8')
    Q=((P+off)*S*8).astype(int); 
    for f in FC: cv2.fillConvexPoly(im,Q[f].astype(np.int32),255,shift=3)
    im=cv2.flip(im,0); im=cv2.GaussianBlur(im,(0,0),2.2); im=(im>127).astype('uint8')
    cs,_=cv2.findContours(im,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_TC89_L1); d=''
    for q,c in enumerate(cs):
        if len(c)>8 and (_[0][q][3]<0 or cv2.contourArea(c)>900): d+='M'+'L'.join(f'{x},{y}' for x,y in c[:,0])+'Z'
    j={k:[float(v) for v in ((pr(H.p[n])+off)*S)] for k,n in J.items()}; [v.__setitem__(1,900-v[1]) for v in j.values()]
    hd=pr(H.tip('Head')); j['top']=[float((hd[0]+1.2)*S),float(900-(hd[1]+.1)*S)]
    return dict(d=d,j=j)
O={}
H=Human(height=1.76)
def arms(r,l,rf=None,lf=None):
    H.aim('RightArm',r,'RightForeArm'); H.aim('RightForeArm',rf or r,'RightHand'); H.aim('LeftArm',l,'LeftForeArm'); H.aim('LeftForeArm',lf or l,'LeftHand')
pose_stand(H,(0,0)); arms((.55,0,-.85),(-.55,0,-.85),(.35,0,-.9),(-.35,0,-.9)); O['calib']=sil(H,'f')
pose_stand(H,(0,0)); arms((.12,.25,-1),(-.1,.45,-1),(-.05,1,.35),(.1,1,.3)); O['s1']=sil(H,'s')
pose_stand(H,(0,0)); H.rot('Spine',(1,0,0),-10); arms((.12,.75,-.6),(-.3,.5,-.8),(.0,1,-.1)); O['s2']=sil(H,'s')
pose_stand(H,(0,0)); H.rot('Spine',(1,0,0),-22); arms((.1,-.85,-.55),(-.7,.3,-.4)); O['s3']=sil(H,'s')
pose_stand(H,(0,0)); H.rot('Spine',(1,0,0),-26); arms((.1,.85,-.5),(-.8,-.3,-.2),(.0,.95,.1)); O['s4']=sil(H,'s')
pose_stand(H,(0,0)); H.rot('Spine',(1,0,0),-12); arms((.05,.6,.6),(-.7,-.2,-.6),(-.1,.5,1)); O['s5']=sil(H,'s')
pose_stand(H,(0,0)); arms((.2,.3,-1),(-.4,0,-.9),(-.05,.6,.8)); O['f1']=sil(H,'f')
json.dump(O,open('r/sil.json','w')); print({k:len(v['d']) for k,v in O.items()})
