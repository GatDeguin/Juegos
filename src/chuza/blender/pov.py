from lib import *
from scipy.spatial.transform import Rotation as Rt
_G={}
NCUFF=240
def grips(H):
    if 'R' not in _G: _G['R']=grip.solve_grip(H,'Right'); _G['L']=grip.solve_grip(H,'Left',support=True); _G['D']=grip.solve_grip(H,'Right',R=.0635,duck=True)
    return _G
def fingers(H,g,k=1.):
    for n,R in g['fing'].items():
        H.R[n]=Rt.from_rotvec(Rt.from_matrix(R).as_rotvec()*k).as_matrix()
    H.solve()
def hand_on_ball(H,side,g,C,G,pole,kf=1.,reach=.94):
    """Coloca la mano con orientación global G de modo que el centro de la bola quede en C."""
    w=np.array(C)-G@g['Cw']; H.solve()
    a,b,h=side+'Arm',side+'ForeArm',side+'Hand'; L=(np.linalg.norm(H.head[b]-H.head[a])+np.linalg.norm(H.head[h]-H.head[b]))*reach; d=w-H.p[a]; D=np.linalg.norm(d)
    if D>L: H.off[a]=H.off.get(a,0)+d/D*(D-L); H.solve(); (print('hombro corrido',side,round(D-L,3)))
    H.ik(side+'Arm',side+'ForeArm',side+'Hand',w,pole); H.setg(side+'Hand',G); 
    # repartir la torsión en el antebrazo (evita el efecto caramelo)
    fa=side+'ForeArm'; ax=human.nz(H.p[side+'Hand']-H.p[fa]); rel=H.g[side+'Hand']@H.g[fa].T; rv=Rt.from_matrix(rel).as_rotvec(); tw=rv@ax
    H.setg(fa,Rt.from_rotvec(ax*tw*.62).as_matrix()@H.g[fa]); H.setg(side+'Hand',G); fingers(H,g,kf)
def ballholes(H,g,C,G):
    r=[]; w=np.array(C)-G@g['Cw']
    for a,b,q in g['hw']: a2=w+G@a-C; b2=w+G@b-C; d=human.nz(b2-a2); r.append((Vector(a2-d*.03),Vector(b2+d*.006),q))
    return r
def basis(H,side='Right'):
    """ejes de la mano en reposo: f=dedos, n=palma, l=lateral"""
    hn=side+'Hand'; n=H.finger_axes(side); f=human.nz(H.head[hn+'Middle1']-H.head[hn]); f=human.nz(f-(f@n)*n); return np.stack([f,n,np.cross(f,n)],1)
def orient(H,side,fdir,ndir):
    f=human.nz(np.array(fdir,float)); n=np.array(ndir,float); n=human.nz(n-(n@f)*f); return np.stack([f,n,np.cross(f,n)],1)@basis(H,side).T
ARM=lambda s:['%sHand'%s]+['%sHand%s%d'%(s,f,j) for f in('Index','Middle','Ring','Pinky','Thumb') for j in(1,2,3)]+['%sForeArm'%s]
def sleeve(H,side,col=PE,stripe=(CH,CREAM),cut=.82):
    """Campera satinada con puño tejido a rayas."""
    fa,hn=side+'ForeArm',side+'Hand'; a=H.head[fa]; d=H.head[hn]-a; L=np.linalg.norm(d); d=d/L
    t=lambda c:(c-a)@d/L
    garment(H,cloth('saten',col,satin=True),lambda c,b:(b in(fa,side+'Arm',side+'Shoulder') and t(c)<cut-.02),off=.015,name='manga',wr=.011,wscale=15,seed=1 if side=='Right' else 2,sub=3,smooth=3,thick=.0015)
    X=H.verts()
    # puño: anillos sobre la sección real de la muñeca
    G=H.g[fa]; o0=H.p[fa]; D=G@d; 
    def sect(tt):
        m=(np.abs((H.V[:13380]-a)@d/L-tt)<.03)&(H.W[:13380,H.ix[fa]]+H.W[:13380,H.ix[hn]]>.6); P=X[:13380][m]; c=P.mean(0); r=np.linalg.norm((P-c)-np.outer((P-c)@D,D),axis=1); return c,min(.034,r.max())
    u=human.nz(np.cross(D,[.3,.2,1.])); v=np.cross(D,u); n=NCUFF; V=[];F=[];K=26
    q0,q1=sect(.74),sect(.90); off=[(q[0]-o0)-((q[0]-o0)@D)*D for q in(q0,q1)]
    for i in range(K):
        s=i/(K-1); tt=cut-.07+s*.20; m_=min(1,max(0,(tt-.74)/.16)); c=o0+D*tt*L+off[0]*(1-m_)+off[1]*m_; r=q0[1]*(1-m_)+q1[1]*m_
        r=r+.0055+.005*math.sin(math.pi*min(1,.12+s*.86))**.6
        for k in range(n): q=2*math.pi*k/n; rr=r+.0007*math.cos(q*40); V.append(c+rr*(u*math.cos(q)+v*math.sin(q)))
    for i in range(K-1):
        for k in range(n): F.append((i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k))
    ms=[cloth('tejP',tuple(c*.8 for c in col),rough=.9,scale=2600),cloth('tejC',stripe[0],rough=.9,scale=2600),cloth('tejK',stripe[1],rough=.9,scale=2600)]
    o=obj('puno',V,F,ms[0],True); o.data.materials.append(ms[1]); o.data.materials.append(ms[2])
    for p in o.data.polygons:
        i=p.index//n; p.material_index=1 if 8<=i<12 else 2 if 14<=i<18 else 0
    m=o.modifiers.new('t','SOLIDIFY'); m.thickness=.003; m.offset=-1
def povbody(H,eye):
    """cuerpo parado con los ojos en eye"""
    H.reset(); e=(H.V[14598:14741].mean(0)); H.root=np.array(eye)-e; H.root[2]=eye[2]-e[2]; H.solve()
