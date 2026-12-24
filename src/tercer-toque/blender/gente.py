"""Cuerpo humano (MakeHuman CC0) + pose por IK + LBS con suavizado. Z arriba, frente -Y, izquierda +X, metros."""
import numpy as np, json, os, glob
from functools import lru_cache
import scipy.sparse as sp
D='/home/claude/ext/mh/makehuman/data/'
@lru_cache(None)
def base():
    V=[];F=[];FT=[];G=[];VT=[];g=''
    for l in open(D+'3dobjs/base.obj'):
        p=l.split()
        if not p: continue
        if p[0]=='v': V.append([float(x) for x in p[1:4]])
        elif p[0]=='vt': VT.append([float(x) for x in p[1:3]])
        elif p[0]=='g': g=p[1]
        elif p[0]=='f':
            a=[q.split('/') for q in p[1:]]
            F.append([int(q[0])-1 for q in a]); FT.append([int(q[1])-1 for q in a]); G.append(g)
    return np.array(V),np.array(F),np.array(FT),np.array(G),np.array(VT)
@lru_cache(None)
def target(name):
    f=D+'targets/'+name+'.target'; idx=[];d=[]
    for l in open(f):
        if l[0]=='#': continue
        p=l.split()
        if len(p)==4: idx.append(int(p[0])); d.append([float(x) for x in p[1:]])
    return np.array(idx,int),np.array(d).reshape(-1,3)
@lru_cache(None)
def rig():
    r=json.load(open(D+'rigs/default.mhskel')); w=json.load(open(D+'rigs/default_weights.mhw'))['weights']
    names=[];
    def add(n):
        if n in names: return
        p=r['bones'][n]['parent']
        if p: add(p)
        names.append(n)
    for n in r['bones']: add(n)
    ix={n:i for i,n in enumerate(names)}
    par=np.array([ix[r['bones'][n]['parent']] if r['bones'][n]['parent'] else -1 for n in names])
    nv=len(base()[0]); W=np.zeros((nv,len(names)),np.float32)
    for n,l in w.items():
        a=np.array(l)
        if len(a): W[a[:,0].astype(int),ix[n]]=a[:,1]
    s=W.sum(1); W[s==0,ix['root']]=1; W/=W.sum(1,keepdims=True)
    return names,ix,par,W,r
def toZ(v): v=np.asarray(v); return np.stack([v[...,0],-v[...,2],v[...,1]],-1)*0.1

def body(sex='male',muscle=.75,weight=.5,race=(.7,.2,.1),height=1.9,extra=(),seed=0):
    """race = caucasian, african, asian"""
    V=base()[0].copy()
    def ap(n,w):
        if abs(w)<1e-4 or not os.path.exists(D+'targets/'+n+'.target'): return
        i,d=target(n); V[i]+=d*w
    for r,w in zip(('caucasian','african','asian'),race): ap(f'macrodetails/{r}-{sex}-young',w)
    mu={'averagemuscle':1-abs(muscle-.5)*2,'maxmuscle':max(0,muscle*2-1),'minmuscle':max(0,1-2*muscle)}
    we={'averageweight':1-abs(weight-.5)*2,'maxweight':max(0,weight*2-1),'minweight':max(0,1-2*weight)}
    for a,x in mu.items():
        for b,y in we.items():
            ap(f'macrodetails/universal-{sex}-young-{a}-{b}',x*y)
            ap(f'macrodetails/height/{sex}-young-{a}-{b}-maxheight',x*y*.35)
            ap(f'macrodetails/proportions/{sex}-young-{a}-{b}-idealproportions',x*y*.6)
    rng=np.random.default_rng(seed)
    if seed:
        for n in ['nose/nose-scale-vert','nose/nose-hump','nose/nose-scale-horiz','chin/chin-width','chin/chin-height','chin/chin-prominent','head/head-scale-horiz','cheek/l-cheek-bones','mouth/mouth-scale-horiz','forehead/forehead-scale-vert','eyes/r-eye-scale']:
            w=rng.normal()*.45; s=('incr','decr') if w>0 else ('decr','incr')
            for t in ([n,n.replace('/l-','/r-')] if '/l-' in n else [n]): ap(t+'-'+s[0],abs(w))
        for n in ('head-oval','head-square','head-round','head-rectangular','head-diamond'): ap('head/'+n,rng.random()*.3)
    for n,w in extra: ap(n,w)
    v=toZ(V); bodyv=v[np.unique(base()[1][base()[3]=='body'])]
    s=height/(bodyv[:,2].max()-bodyv[:,2].min()); v=v*s; v[:,2]-=bodyv[:,2].min()*s
    return v
def joints(v):
    names,ix,par,W,r=rig(); J=r['joints']
    h=np.array([v[J[r['bones'][n]['head']]].mean(0) for n in names]); t=np.array([v[J[r['bones'][n]['tail']]].mean(0) for n in names])
    return h,t
# --- rotaciones
def nz(a): a=np.asarray(a,float); return a/(np.linalg.norm(a)+1e-12)
def axang(a,t):
    a=nz(a);K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]); return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def rotvec(R):
    c=np.clip((np.trace(R)-1)/2,-1,1);t=np.arccos(c)
    if t<1e-6: return np.zeros(3)
    if t>np.pi-1e-3:
        A=(R+np.eye(3))/2; i=np.argmax(np.diag(A)); return nz(A[i])*t
    return t/(2*np.sin(t))*np.array([R[2,1]-R[1,2],R[0,2]-R[2,0],R[1,0]-R[0,1]])
def rv(v):
    t=np.linalg.norm(v); return np.eye(3) if t<1e-9 else axang(v,t)
def slerp(A,B,k): return A@rv(rotvec(A.T@B)*k)
def frame(d,n):
    d=nz(d); n=np.asarray(n,float); n=nz(n-d*np.dot(n,d)); return np.stack([d,n,np.cross(d,n)],1)
def between(a,b):
    a=nz(a);b=nz(b);c=np.cross(a,b);s=np.linalg.norm(c)
    if s<1e-8: return np.eye(3)
    return axang(c,np.arctan2(s,np.dot(a,b)))
def L(p): p=np.asarray(p,float); return np.array([-p[0],-p[1],p[2]])  # (derecha,frente,arriba)->blender local
RAD=np.pi/180
def solve(v,P):
    """P: dict de pose, coordenadas locales (derecha, frente, arriba). Devuelve Rg(nb,3,3), H(nb,3) en espacio local."""
    names,ix,par,W,r=rig(); h,t=joints(v); nb=len(names); X=np.array([1.,0,0])
    Rg=np.tile(np.eye(3),(nb,1,1)); setR={}
    def eul(e): # (inclinacion adelante, inclinacion a la derecha, giro a la izquierda) grados
        e=np.asarray(e,float)*RAD
        return axang([0,0,1],e[2])@axang([0,1,0],-e[1])@axang([1,0,0],e[0])
    pel=eul(P.get('pelvis_rot',(0,0,0))); che=eul(P.get('chest_rot',(0,0,0))) # ambos absolutos (locales al personaje)
    H=np.zeros((nb,3)); H[ix['root']]=L(P.get('pelvis',(0,0,h[ix['root'],2])))
    root0=h[ix['root']]
    Rg[ix['root']]=pel
    sp_=['spine05','spine04','spine03','spine02','spine01']
    for i,n in enumerate(sp_): setR[n]=slerp(pel,che,(i+1)/5)
    look=P.get('look');
    hd=eul(P['head_rot']) if 'head_rot' in P else None
    done=np.zeros(nb,bool)
    def fk(i):
        if done[i]: return
        p=par[i]
        if p>=0:
            fk(p); H[i]=H[p]+Rg[p]@(h[i]-h[p]); Rg[i]=setR.get(names[i],Rg[p])
        done[i]=True
    done[ix['root']]=True
    fk(ix['head'])
    if look is not None:
        eye=H[ix['neck01']]+che@(h[ix['eye.L']]*[0,1,1]-h[ix['neck01']]); d=nz(L(look)-eye); hd=frame(d,[0,0,1])@frame([0,-1,.0],[0,0,1]).T
        if P.get('head_roll'): hd=axang(d,P['head_roll']*RAD)@hd
    if hd is None: hd=slerp(che,np.eye(3),.6)
    for i,n in enumerate(['neck01','neck02','neck03','head']):
        setR[n]=slerp(che,hd,[.2,.45,.7,1][i])
    # brazos
    for S,sg in (('L',1),('R',-1)):
        a=P.get('hand'+S); ia=ix['upperarm01.'+S]; ie=ix['lowerarm01.'+S]; iw=ix['wrist.'+S]
        # cadena clavícula
        for n in ('clavicle.','shoulder01.'): setR[n+S]=che
        shp=H[ix['spine01']]+che@(h[ia]-h[ix['spine01']])
        l1=np.linalg.norm(h[ie]-h[ia]); l2=np.linalg.norm(h[iw]-h[ie])
        tgt=L(a['pos']) if a else shp+np.array([sg*.12,.03,-(l1+l2)*.97])
        dloc=che.T@nz(tgt-shp)
        up=np.clip((dloc[2]+.35)/1.35,0,1); fw=np.clip(-dloc[1],0,1); reach=np.clip(np.linalg.norm(tgt-shp)/(l1+l2),0,1)
        cl=che@axang([0,1,0],-sg*up*34*RAD)@axang([0,0,1],-sg*fw*(1-up)*22*RAD*reach)
        setR['clavicle.'+S]=slerp(che,cl,.75); setR['shoulder01.'+S]=cl
        ic=ix['clavicle.'+S]; isd=ix['shoulder01.'+S]
        pc=H[ix['spine01']]+che@(h[ic]-h[ix['spine01']]); ps=pc+setR['clavicle.'+S]@(h[isd]-h[ic]); sh=ps+cl@(h[ia]-h[isd])
        d=tgt-sh; dist=np.linalg.norm(d); D_=nz(d); dist=min(dist,(l1+l2)*.9985)
        pole=L(a['pole']) if a and 'pole' in a else np.array([sg*.5,.7,-.5])
        pole=nz(pole-D_*np.dot(pole,D_))
        ca=(l1*l1+dist*dist-l2*l2)/(2*l1*dist); sa=np.sqrt(max(0,1-ca*ca))
        el=sh+D_*l1*ca+pole*l1*sa; wr=sh+D_*dist
        # eje de bisagra en reposo
        u0=h[ie]-h[ia]; f0=h[iw]-h[ie]; hinge0=np.cross(nz(u0),nz(f0)); 
        if np.linalg.norm(hinge0)<.03: hinge0=np.cross(u0,[0,-1,0])
        hinge=np.cross(el-sh,wr-el)
        if np.linalg.norm(hinge)<1e-4: hinge=np.cross(D_,-pole)
        Ru=frame(el-sh,hinge)@frame(u0,hinge0).T; Rf=frame(wr-el,hinge)@frame(f0,hinge0).T
        # torsión del húmero repartida
        Rsw=between(cl@u0,el-sh)@cl
        setR['upperarm01.'+S]=slerp(Rsw,Ru,.5); setR['upperarm02.'+S]=Ru
        # mano
        i2=h[ix['finger2-1.'+S]]; i5=h[ix['finger5-1.'+S]]; i3=h[ix['finger3-1.'+S]]
        fd0=nz(i3-h[iw]); lat0=nz(i2-i5); n0=nz(np.cross(fd0,lat0))*(-sg) # normal hacia afuera de la palma
        if a and 'fing' in a:
            Rh=frame(L(a['fing']),L(a['palm']))@frame(fd0,n0).T
        else: Rh=Rf
        q=Rf.T@Rh; ax=nz(f0); rvq=None
        # descomposición swing-twist alrededor de ax
        tr=q; w_=np.sqrt(max(0,1+np.trace(tr)))/2
        vec=np.array([tr[2,1]-tr[1,2],tr[0,2]-tr[2,0],tr[1,0]-tr[0,1]])/(4*max(w_,1e-6))
        tw=2*np.arctan2(np.dot(vec,ax),w_); tw=(tw+np.pi)%(2*np.pi)-np.pi
        setR['lowerarm01.'+S]=Rf@axang(ax,tw*.3); setR['lowerarm02.'+S]=Rf@axang(ax,tw*.75)
        setR['wrist.'+S]=Rh
        # dedos
        cur=(a or {}).get('curl',(12,14,16,18,22)); spr=(a or {}).get('spread',0.); th=(a or {}).get('thumb',(0,0))
        for k in range(1,6):
            chain=[f'finger{k}-{j}.{S}' for j in (1,2,3)]
            base_=Rh
            c=cur[k-1]; c=(c,c*1.15,c*.7) if np.isscalar(c) else c
            dk=nz(h[ix[chain[1]]]-h[ix[chain[0]]]); hin=nz(np.cross(dk,n0)) 
            if k==1:
                hin=nz(np.cross(dk,n0)*.55+np.cross(dk,-lat0)*.2+1e-6)
                R=base_@axang(n0,-sg*th[0]*RAD)@axang(fd0,sg*th[1]*RAD)
            else:
                R=base_@axang(n0,sg*spr*(k-3.4)*RAD)
            for j,b in enumerate(chain):
                R=R@axang(hin,c[j]*RAD); setR[b]=R
    # piernas
    for S,sg in (('L',1),('R',-1)):
        a=P.get('foot'+S); ih=ix['upperleg01.'+S]; ik=ix['lowerleg01.'+S]; ian=ix['foot.'+S]
        setR['pelvis.'+S]=pel
        ip=ix['pelvis.'+S]; hp=H[ix['root']]+pel@(h[ip]-root0)+pel@(h[ih]-h[ip])
        l1=np.linalg.norm(h[ik]-h[ih]); l2=np.linalg.norm(h[ian]-h[ik]); ankh=h[ian][2]
        Rf_=(axang([0,0,1],-a.get('yaw',0)*sg*RAD)if a else np.eye(3))@axang([1,0,0],(a or {}).get('pitch',0)*RAD) # yaw + = hacia afuera ; pitch + = punta abajo
        toe=(a or {}).get('pos',(-sg*.12,0,0))
        # pos = punto de apoyo bajo el tobillo (pitch rota sobre la punta si pitch>0)
        ball=h[ix['toe2-1.'+S]]*[1,1,0]; piv=ball-h[ian]*[1,1,0]
        ank=L(toe)+np.array([0,0,0])
        Ry=axang([0,0,1],-(a or {}).get('yaw',0)*sg*RAD)
        ank=ank+Ry@piv+Rf_@(-piv+np.array([0,0,ankh]))
        d=ank-hp; dist=min(np.linalg.norm(d),(l1+l2)*.998); D_=nz(d)
        pole=L(a['pole']) if a and 'pole' in a else Ry@np.array([sg*.08,-1,0])
        pole=nz(pole-D_*np.dot(pole,D_))
        ca=(l1*l1+dist*dist-l2*l2)/(2*l1*dist); sa=np.sqrt(max(0,1-ca*ca))
        kn=hp+D_*l1*ca+pole*l1*sa; an=hp+D_*dist
        u0=h[ik]-h[ih]; f0=h[ian]-h[ik]; y0=np.array([0,-1.,0])
        Ru=frame(kn-hp,pole)@frame(u0,y0).T; Rl=frame(an-kn,pole)@frame(f0,y0).T
        Rsw=between(pel@u0,kn-hp)@pel
        setR['upperleg01.'+S]=slerp(Rsw,Ru,.6); setR['upperleg02.'+S]=Ru; setR['lowerleg01.'+S]=Rl; setR['lowerleg02.'+S]=Rl; setR['foot.'+S]=Rf_
    done[:]=False; done[ix['root']]=True
    Rg[ix['root']]=pel
    for i in range(nb): fk(i)
    if P.get('auto_z'): pass
    return Rg,H,h
@lru_cache(None)
def lap():
    V,F,_,G,_=base(); nv=len(V); f=F
    e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,3]],f[:,[3,0]]]); e=e[e[:,0]!=e[:,1]]
    A=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(nv,nv)).tocsr(); A.data[:]=1
    d=np.maximum(np.asarray(A.sum(1)).ravel(),1); M=sp.diags(1/d)@A
    return M
def vnormals(v,F):
    a=v[F[:,0]];n=np.cross(v[F[:,2]]-a,v[F[:,3]]-v[F[:,1]]); N=np.zeros_like(v)
    for k in range(4): np.add.at(N,F[:,k],n)
    return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
def skin(v,Rg,H,h,W=None):
    W=rig()[3] if W is None else W
    A=np.einsum('vb,bij->vij',W,Rg); T=np.einsum('vb,bi->vi',W,H-np.einsum('bij,bj->bi',Rg,h))
    return np.einsum('vij,vj->vi',A,v)+T, A
def smooth(v,n,M,k=.5):
    for _ in range(n): v=v+k*(M@v-v)
    return v
def mush(v,vp,A,n=8,mask=None):
    """delta mush: conserva volumen en hombros, codos y rodillas"""
    M=lap(); d=v-smooth(v,n,M); s=smooth(vp,n,M)
    U,_,Vt=np.linalg.svd(A); R=U@Vt
    out=s+np.einsum('vij,vj->vi',R,d)
    return out if mask is None else vp+(out-vp)*mask[:,None]
def poseblend(v,Rg,h,k,H):
    names,ix,par,W,r=rig(); R=np.array([rv(rotvec(m)*k) for m in Rg]); K=np.zeros_like(H); K[0]=h[0]*(1-k)+H[0]*k
    for i in range(1,len(names)): p=par[i]; K[i]=K[p]+R[p]@(h[i]-h[p])
    return R,K
def deform(v,Rg,H,h):
    names,ix,par,W,_=rig()
    vp,A=skin(v,Rg,H,h)
    big=[i for i,n in enumerate(names) if any(s in n for s in ('finger','metacarpal','wrist','toe','foot','orb','oris','lev','ocul','ris','temp','spec','jaw','tong','eye','head'))]
    m=1-np.clip(W[:,big].sum(1)*1.3,0,1)
    return mush(v,vp,A,9,m)
