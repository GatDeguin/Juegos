# Clip de prueba: brazos sueltos, mano al pecho, péndulo. Persona "gaston", de frente.
import json,numpy as np
from human import *
from scipy.spatial.transform import Rotation as Rt
from sedes import pose_stand
def orden(H): return H.order
H=Human(height=1.78); k=1; FPS=24
def fr(t):
    pose_stand(H,(0,0))
    sh=None; L=.99
    T=[0,3.6,4.3,6.4]; # suelto hasta 3.6; sube hasta 4.3; pecho hasta 6.4; luego ciclos de 3.8 s
    def braz(th,flex):
        d=np.array([.07,np.sin(th),-np.cos(th)]); H.aim('RightArm',d,'RightForeArm'); t2=th+flex; H.aim('RightForeArm',np.array([-.02+.05*(flex>.5),np.sin(t2),-np.cos(t2)]),'RightHand')
    H.aim('LeftArm',(-.16,.03,-1),'LeftForeArm'); H.aim('LeftForeArm',(-.06,.15,-1),'LeftHand')
    s=lambda a,b:(lambda u:u*u*(3-2*u))(np.clip((t-a)/(b-a),0,1))
    if t<3.6: braz(.03,.10)
    else:
        q=(t-3.6)%5.4; tt=q
        if tt<.8: u=tt/.8; u=u*u*(3-2*u); braz(.03+.30*u,.10+1.75*u)
        elif tt<2.3: braz(.33,1.85)
        elif tt<2.75: u=(tt-2.3)/.45; braz(.33*(1-u),1.85*(1-min(1,u*1.4)))
        elif tt<3.17: u=(tt-2.75)/.42; braz(-1.0*np.sin(u*np.pi/2),.0)
        elif tt<3.53: u=(tt-3.17)/.36; braz(-1.0*np.cos(u*np.pi/2),.0)
        elif tt<3.87: u=(tt-3.53)/.34; braz(1.5*np.sin(u*np.pi/2),.1)
        else: u=min(1,(tt-3.87)/1.0); u=u*u*(3-2*u); braz(1.5*(1-u)+.03*u,.10)
    return [Rt.from_matrix(H.R[b]).as_quat().round(5).tolist() for b in H.order],H.root.round(5).tolist()
N=int(FPS*20); F=[fr(i/FPS) for i in range(N)]; json.dump(dict(n=N,q=[f[0] for f in F],r=[f[1] for f in F]),open('/home/claude/work/test/prueba.json','w')); print(N)
