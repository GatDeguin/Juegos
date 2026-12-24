# npz de sedes -> binario cuantizado; murales -> webp
import numpy as np,json,os,cv2
P='/home/claude/work/pack/'; 
for v in('salina','subsuelo','estacion'):
    if not os.path.exists(P+v+'.npz') or not os.path.exists(P+v+'.json'): continue
    z=np.load(P+v+'.npz'); X=z['pos']; UV=z['uv'].copy()
    if v=='subsuelo':
        from scipy.spatial import cKDTree
        cl=z['cl']; L=np.where((X[:,0]<-6.8)&np.isin(cl,[1,4])&(np.abs(z['nor'][:,0])>.9))[0]; R=np.where((X[:,0]>6.8)&np.isin(cl,[1,4])&(np.abs(z['nor'][:,0])>.9))[0]; M=X[L].copy(); M[:,0]*=-1; d,i=cKDTree(np.c_[M,cl[L]*10]).query(np.c_[X[R],cl[R]*10]); UV[R[d<.06]]=UV[L[i[d<.06]]]; print('pared derecha',(d<.06).sum(),len(R))
    lo=X.min(0); s=float((X.max(0)-lo).max()); n=len(X); B=bytearray(); J=json.load(open(P+v+'.json')); J={k:q for k,q in J.items() if k!='malla'}
    def put(a):
        while len(B)%4: B.extend(b'\0')
        o=len(B); B.extend(a.tobytes()); return [o,a.size,a.dtype.str]
    q=np.round((X-lo)/s*65535).astype('u2'); J['malla']=dict(n=n,lo=lo.tolist(),s=s,pos=put(np.concatenate([q,np.zeros((n,1),'u2')],1)),nor=put(np.concatenate([np.round(z['nor']*127).astype('i1'),z['cl'][:,None].astype('i1')],1)),uv=put(np.round(np.clip(UV,0,1)*65535).astype('u2')),idx=put(z['idx'].astype('u4').reshape(-1)))
    open(P+v+'.bin','wb').write(bytes(B)); json.dump(J,open(P+v+'.json','w')); print(v,n,len(B)//1024,'KiB')
for a,b,w,h in(('mural','mural-subsuelo',2800,500),('mural2','mural-estacion',1536,640),('lona','mural-salina',768,768)):
    f='/home/claude/chuza/r/'+a+'.png'
    if os.path.exists(f): cv2.imwrite(P+b+'.webp',cv2.resize(cv2.imread(f),(w,h),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,88])
