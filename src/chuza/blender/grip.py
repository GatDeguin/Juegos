import numpy as np, json
from human import *
RB=.10795
def solve_grip(H,side='Right',R=RB,duck=False,support=False):
    """Apoya la mano sobre la esfera; después los agujeros se perforan donde entran los dedos."""
    h=H.head; hn=side+'Hand'; H.reset(); n=H.finger_axes(side)
    F=['Index','Middle','Ring','Pinky']; ax={}
    for f in F:
        d=nz(H.head[hn+f+'3']-H.head[hn+f+'1']); ax[f]=nz(np.cross(d,n))   # rot + => punta hacia n
    dt=nz(H.tail[hn+'Thumb3']-H.head[hn+'Thumb1']); 
    tb=nz(np.cross(dt,nz(H.head[hn+'Pinky1']-H.head[hn+'Thumb2']))); tc=nz(np.cross(dt,tb))
    def app(x):
        k=3
        for f in F:
            for j in(1,2,3):
                a=x[k];k+=1
                H.R[hn+f+str(j)]=Rot.from_rotvec(ax[f]*a).as_matrix()
            sp=x[k];k+=1
            H.R[hn+f+'1']=Rot.from_rotvec(n*sp).as_matrix()@H.R[hn+f+'1']
        for j in(1,2,3):
            a,b=x[k],x[k+1];k+=2
            H.R[hn+'Thumb'+str(j)]=Rot.from_rotvec(tb*a+tc*b).as_matrix()
        H.solve(); return x[:3]
    def res(x):
        C=app(x); r=[]; D=lambda p:np.linalg.norm(p-C)-R
        r+=[6*(D(H.p[hn+f+'1'])-.017) for f in F]
        r+=[1.5*(D((H.p[hn]+H.p[hn+'Middle1'])/2)-.026)]
        k=3
        for f in F:
            ins=(f in('Middle','Ring')) and not duck and not support
            p2,p3,t=H.p[hn+f+'2'],H.p[hn+f+'3'],H.tip(hn+f+'3')
            if ins: r+=[8*(D(p2)-.013),8*(D(p3)-.004),8*(D(t)+.017)]
            else: r+=[8*(D(p2)-.011),8*(D(p3)-.0095),8*(D(t)-.0075)]
            c=x[k:k+3]; r+=list(.012*np.minimum(c,0)*20)+list(.012*np.maximum(c-1.6,0)*20)+[.02*x[k+3]*(1 if ins else .8), .012*(c[1]-c[2]*1.1)]
            k+=4
        p2,p3,t=H.p[hn+'Thumb2'],H.p[hn+'Thumb3'],H.tip(hn+'Thumb3')
        if duck or support: r+=[6*(D(p2)-.016),6*(D(p3)-.012),6*(D(t)-.009)]
        else: r+=[6*(D(p2)-.020),8*(D(p3)-.006),8*(D(t)+.022)]
        r+=list(.012*x[k:k+6])
        # medio y anular juntos
        if not duck and not support:
            r+=[4*(np.linalg.norm(H.p[hn+'Middle3']-H.p[hn+'Ring3'])-.023)]
        return np.array(r)
    x0=np.zeros(3+16+6); c0=(H.head[hn+'Middle1']+H.head[hn])/2*.4+H.head[hn+'Middle1']*.6; x0[:3]=c0+n*(R+.02)
    for i in range(4): x0[3+4*i:6+4*i]=[.3,.5,.4]
    s=least_squares(res,x0,max_nfev=120); C=app(s.x).copy()
    out=dict(C=C,cost=s.cost,holes=[],x=s.x)
    if not duck and not support:
        for f,r in(('Middle',.0122),('Ring',.0118),('Thumb',.0138)):
            a=H.p[hn+f+'3'].copy(); b=H.tip(hn+f+'3').copy(); out['holes'].append((a,b,r))
    out['fing']={k:H.R[k].copy() for k in H.R if k.startswith(hn) and k!=hn}
    print('grip',side,'cost',round(s.cost,6),{f:[round(1000*(np.linalg.norm(q-C)-R),1) for q in (H.p[hn+f+'1'],H.p[hn+f+'2'],H.p[hn+f+'3'],H.tip(hn+f+'3'))] for f in F+['Thumb']})
    # todo relativo a la muñeca en reposo
    out['Cw']=C-H.head[hn]; out['hw']=[(a-H.head[hn],b-H.head[hn],r) for a,b,r in out['holes']]
    H.reset(); return out
if __name__=='__main__':
    H=Human(); print({k:H.head[k].round(3).tolist() for k in('RightHand','RightArm','LeftArm','Head','RightFoot')}, H.V[:13380].max(0),H.V[:13380].min(0))
    solve_grip(H); solve_grip(H,'Left',support=True)
