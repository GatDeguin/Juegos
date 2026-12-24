# Cuerpo MakeHuman (CC0) con esqueleto y skinning propios. Unidades: metros, z arriba, mira a +y.
import json,gzip,numpy as np
from scipy.spatial.transform import Rotation as Rot
from scipy.optimize import least_squares
B='/home/claude/assets/mpfb/src/mpfb/data/'
_c={}
def base():
    if 'V' in _c: return _c
    V=[];F=[];grp=[];g=''
    UV=[];FU=[]
    for l in open(B+'3dobjs/base.obj'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): UV.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('g '): g=l.split()[1]
        elif l.startswith('f '):
            t=[p.split('/') for p in l.split()[1:]]
            F.append([int(p[0])-1 for p in t]); grp.append(g)
    _c.update(V=np.array(V),F=F,G=grp,vg=json.load(open(B+'mesh_metadata/basemesh_vertex_groups.json')),
      rig=json.load(open(B+'rigs/standard/rig.mixamo.json'))['bones'],
      w=json.load(open(B+'rigs/standard/weights.mixamo.json'))['weights'])
    return _c
def target(V,name,a):
    if a==0: return
    with gzip.open(B+'targets/'+name+'.target.gz','rt') as f:
        for l in f:
            if l[0]=='#' or not l.strip(): continue
            i,x,y,z=l.split(); V[int(i)]+=a*np.array([float(x),float(y),float(z)])
def nz(v): return v/np.linalg.norm(v)
def rot_between(a,b):
    a=nz(a);b=nz(b);c=np.cross(a,b);s=np.linalg.norm(c);d=a@b
    if s<1e-8: return np.eye(3) if d>0 else Rot.from_rotvec(np.pi*nz(np.cross(a,[.3,.5,.8]))).as_matrix()
    return Rot.from_rotvec(c/s*np.arctan2(s,d)).as_matrix()
M='mixamorig:'
class Human:
    def __init__(s,race='caucasian',sex='male',age='young',muscle='averagemuscle',weight='averageweight',height=1.76,extra=()):
        b=base(); V=b['V'].copy()
        target(V,f'macrodetails/{race}-{sex}-{age}',1)
        target(V,f'macrodetails/universal-{sex}-{age}-{muscle}-{weight}',1)
        for n,a in extra: target(V,n,a)
        V=np.stack([-V[:,0],V[:,2],V[:,1]],1)*.1
        lo=V[:13380,2].min(); hi=V[:13380,2].max(); k=height/(hi-lo)
        V[:,2]-=lo; V*=k; s.V=V; s.k=k
        s.head={};s.tail={};s.par={}
        for n,d in b['rig'].items():
            n2=n.replace(M,''); s.par[n2]=(d['parent'] or '').replace(M,'')
            for e in('head','tail'):
                q=d[e]
                if q['strategy']=='CUBE':
                    r=b['vg'][q['cube_name']]; r=r if isinstance(r[0],list) else [r]
                    idx=np.concatenate([np.arange(x[0],x[1]+1) for x in r])
                elif q['strategy']=='MEAN': idx=np.array(q['vertex_indices'])
                else: idx=np.array([q['vertex_index']])
                (s.head if e=='head' else s.tail)[n2]=V[idx].mean(0)
        order=[];
        def add(p):
            for n in s.par:
                if s.par[n]==p: order.append(n); add(n)
        add(''); s.order=order; s.ix={n:i for i,n in enumerate(order)}
        W=np.zeros((len(V),len(order)))
        for n,l in b['w'].items():
            n=n.replace(M,'')
            if n in s.ix and l:
                a=np.array(l); W[a[:,0].astype(int),s.ix[n]]+=a[:,1]
        t=W.sum(1); W[t==0,s.ix['Hips']]=1; W/=W.sum(1,keepdims=True); s.W=W
        s.reset()
    def reset(s):
        s.R={n:np.eye(3) for n in s.order}; s.off={}; s.root=np.zeros(3); s.solve()
    def solve(s,only=None):
        if not hasattr(s,'g') or only is None: s.g={};s.p={}
        for n in s.order:
            p=s.par[n]
            if p=='': s.g[n]=s.R[n]; s.p[n]=s.head[n]+s.root
            else: s.g[n]=s.g[p]@s.R[n]; s.p[n]=s.p[p]+s.g[p]@(s.head[n]-s.head[p])+s.off.get(n,0)
    def tip(s,n): return s.p[n]+s.g[n]@(s.tail[n]-s.head[n])
    def rot(s,n,axis,deg):  # rotación local en ejes de reposo
        s.R[n]=Rot.from_rotvec(np.radians(deg)*nz(np.array(axis,float))).as_matrix()@s.R[n]; s.solve()
    def aim(s,n,d,child=None,twist=0):
        s.solve(); r=(s.head[child] if child else s.tail[n])-s.head[n]
        pg=s.g[s.par[n]] if s.par[n] else np.eye(3)
        A=rot_between(pg@r,np.array(d,float)); T=Rot.from_rotvec(np.radians(twist)*nz(np.array(d,float))).as_matrix()
        s.R[n]=pg.T@T@A@pg; s.solve()
    def setg(s,n,G): s.solve(); s.R[n]=s.g[s.par[n]].T@G; s.solve()
    def ik(s,a,b,c,target,pole,tw=0):
        s.solve(); P=s.p[a]; t=np.array(target,float); d=t-P; L=np.linalg.norm(d)
        l1=np.linalg.norm(s.head[b]-s.head[a]); l2=np.linalg.norm(s.head[c]-s.head[b])
        L=min(L,(l1+l2)*.9995); u=nz(d); ca=(l1*l1+L*L-l2*l2)/(2*l1*L)
        q=np.array(pole,float); q=nz(q-(q@u)*u); k=P+u*l1*ca+q*l1*np.sqrt(max(0,1-ca*ca))
        s.aim(a,k-P,b,tw); s.aim(b,P+u*L-k,c)
    def verts(s):
        s.solve(); X=np.zeros_like(s.V)
        for n,i in s.ix.items():
            w=s.W[:,i]; m=w>0
            if m.any(): X[m]+=w[m,None]*((s.V[m]-s.head[n])@s.g[n].T+s.p[n])
        return X
    def finger_axes(s,side='Right'):
        # normal palmar y eje de flexión en reposo
        h=s.head; H=side+'Hand'
        a=h[H+'Index1']-h[H]; b=h[H+'Pinky1']-h[H]; n=nz(np.cross(a,b)); 
        # palma: el pulgar flexiona hacia la palma; elegir signo con las puntas de los dedos
        c=s.tail[H+'Middle3']-h[H+'Middle1']; 
        if (h[H+'Thumb3']-h[H+'Index1'])@n<0: n=-n
        return n
