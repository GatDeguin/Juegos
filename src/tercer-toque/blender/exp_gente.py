"""Exporta jugadores (malla única + esqueleto reducido) y público para el juego."""
from jugador import *
import struct,gzip,sys
OUT='/home/claude/work/juego/datos/'
BONES=['root','spine05','spine04','spine03','spine02','spine01','neck01','neck03','head']
for S in 'LR':
    BONES+=[f'clavicle.{S}',f'shoulder01.{S}',f'upperarm01.{S}',f'upperarm02.{S}',f'lowerarm01.{S}',f'lowerarm02.{S}',f'wrist.{S}']+[f'finger{k}-{j}.{S}' for k in range(1,6) for j in (1,2,3)]+[f'upperleg01.{S}',f'upperleg02.{S}',f'lowerleg01.{S}',f'foot.{S}',f'toe2-1.{S}']
BI={b:i for i,b in enumerate(BONES)}
MAPA=np.zeros(len(names),int)
for i,n in enumerate(names):
    j=i; 
    while names[j] not in BI:
        if names[j].startswith('toe'): j=IX['toe2-1.'+n[-1]]; break
        if names[j]=='lowerleg02.'+n[-1]: j=IX['lowerleg01.'+n[-1]]; break
        if names[j]=='neck02': j=IX['neck01']; break
        j=PAR[j]
    MAPA[i]=BI[names[j]]
PARB=[]
for b in BONES:
    j=PAR[IX[b]]
    while j>=0 and names[j] not in BI:
        if names[j]=='neck02': j=IX['neck01']; break
        if names[j]=='lowerleg02.'+b[-1]: j=IX['lowerleg01.'+b[-1]]; break
        j=PAR[j]
    PARB.append(BI[names[j]] if j>=0 else -1)
def redu(W):
    R=np.zeros((len(W),len(BONES)),np.float32)
    for i in range(W.shape[1]): R[:,MAPA[i]]+=W[:,i]
    ix=np.argsort(-R,1)[:,:4]; w=np.take_along_axis(R,ix,1); w/=w.sum(1,keepdims=True)+1e-9; q=np.round(w*255).astype(int); q[:,0]+=255-q.sum(1); return ix.astype(np.uint8),q.astype(np.uint8)
def cc(v,F,W):
    """Catmull-Clark sobre quads"""
    n=len(v);m=len(F);E=np.concatenate([F[:,[k,(k+1)%4]] for k in range(4)]); Es=np.sort(E,1);u,inv,ct=np.unique(Es,axis=0,return_inverse=True,return_counts=True);inv=inv.ravel();fp=v[F].mean(1)
    fs=np.zeros((len(u),3)); np.add.at(fs,inv,np.tile(fp,(4,1))); mid=(v[u[:,0]]+v[u[:,1]])/2; b=ct==1; ep=np.where(b[:,None],mid,(v[u[:,0]]+v[u[:,1]]+fs)/4)
    val=np.bincount(F.ravel(),minlength=n); fa=np.zeros((n,3)); np.add.at(fa,F.ravel(),np.repeat(fp,4,0)); fa/=np.maximum(val,1)[:,None]
    ne=np.bincount(u.ravel(),minlength=n); ra=np.zeros((n,3)); np.add.at(ra,u[:,0],mid);np.add.at(ra,u[:,1],mid); ra/=np.maximum(ne,1)[:,None]; k=np.maximum(ne,1)[:,None]
    vp=(fa+2*ra+(k-3)*v)/k; bv=np.zeros(n,bool);bv[u[b].ravel()]=1; bs=np.zeros((n,3));np.add.at(bs,u[b][:,0],mid[b]);np.add.at(bs,u[b][:,1],mid[b]); vp[bv]=(bs[bv]/2+v[bv])/2
    e=inv.reshape(4,m)+n;c=np.arange(m)+n+len(u); NF=np.concatenate([np.stack([F[:,q],e[q],c,e[(q+3)%4]],1) for q in range(4)]); NW=np.concatenate([W,(W[u[:,0]]+W[u[:,1]])/2,W[F].mean(1)]); return np.concatenate([vp,ep,fp]),NF,NW
M_={'piel':0,'camiseta':1,'short':2,'rodillera':3,'media':4,'zapa':5,'zapa2':6,'suela':7,'ojo':8,'diente':9,'ceja':10,'cinta':11,'muneq':12,'vincha':13,'cordon':14}
from mathutils.bvhtree import BVHTree
def aobake(V,N,T,n=40,d=.45):
    bv=BVHTree.FromPolygons(V.tolist(),T.tolist()); rng=np.random.default_rng(0); D_=rng.normal(size=(n,3)); D_/=np.linalg.norm(D_,axis=1,keepdims=True); o=np.zeros(len(V))
    for i in range(len(V)):
        p=V[i]+N[i]*.004; c=0
        for q in D_:
            q=q if q@N[i]>0 else -q
            h=bv.ray_cast(p.tolist(),q.tolist(),d)
            c+=0 if h[0] is None else 1-h[3]/d
        o[i]=1-c/n
    return o
def pack(name,meta,bufs):
    hd={'meta':meta,'b':{}};blob=b''
    for k,a in bufs.items():
        a=np.ascontiguousarray(a); blob+=b'\0'*((4-len(blob)%4)%4); hd['b'][k]=[len(blob),int(a.size),a.dtype.name]; blob+=a.tobytes()
    h=json.dumps(hd,separators=(',',':')).encode(); h+=b' '*((4-len(h)%4)%4); d=struct.pack('<I',len(h))+h+blob; open(OUT+name+'.bin.gz','wb').write(gzip.compress(d,9)); print(name,len(d)//1024,'KB ->',os.path.getsize(OUT+name+'.bin.gz')//1024,'KB',meta.get('tris'))
def shoe_geo(v,h,S):
    """reutiliza el calzado sin pose"""
    I3=np.tile(np.eye(3),(len(names),1,1)); b=set(bpy.data.objects); o=shoe(v,h,S,I3,h,((.8,.78,.72),(.35,.01,.03))); out=[]
    for ob in o:
        if ob.type!='MESH': continue
        me=ob.data; vv=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',vv); f=np.array([list(p.vertices) for p in me.polygons]); mi=np.empty(len(f),int); me.polygons.foreach_get('material_index',mi); out.append((ob.name,vv.reshape(-1,3),f,mi))
    for ob in o: bpy.data.objects.remove(ob)
    return out
def export(name,sp_,pov=False,civil=False):
    sp_={**dict(sex='male',muscle=.7,weight=.45,race=(.8,.1,.1),height=1.92,seed=1,hair='corto'),**sp_}
    v=body(sp_['sex'],sp_['muscle'],sp_['weight'],sp_['race'],sp_['height'],[],sp_['seed']); h,t=joints(v); k_=sp_['height']/1.92; z=v[:,2]; rz=h[IX['root'],2]; Nb=vnormals(v,ALLB); s19=1.9/v[BV][:,2].max(); hroot=h[IX['root']]*[0,0,1]
    neck=wsum('neck','head','jaw','or','lev','ocul','ris','temp','spec','ton','eye'); AL=.29*k_;LL=.45*k_
    arm=np.zeros(len(v))+9;leg=np.zeros(len(v))+9
    for S in 'LR':
        side=(v[:,0]>0)==(S=='L'); m=wsum('upperarm01.'+S,'upperarm02.'+S,'lowerarm','wrist.'+S,'finger','metac')>.5
        arm=np.where(m&side,seg(v,h[IX['upperarm01.'+S]],h[IX['lowerarm01.'+S]]),arm); leg=np.where(side,seg(v,h[IX['upperleg01.'+S]],h[IX['lowerleg01.'+S]]),leg)
    isarm=arm<8.9; P=[]; # (v,f,W,mat,uv,aux)
    def add(p,f,W,m,uv=None,aux=None): P.append((p,f,W,np.full(len(p),m) if np.isscalar(m) else m,np.zeros((len(p),2)) if uv is None else uv,np.zeros(len(p)) if aux is None else aux))
    ML=lap(); 
    def erode(m,n):
        x=m.astype(float)
        for _ in range(n): x=((ML@x>.999)&(x>.5)).astype(float)
        return x>.5
    zh=rz-.045*k_; dj=np.minimum(z-zh,(.60-neck)*.12); dj=np.where(isarm,np.minimum((.52-arm)*AL,.05),dj); dj[~BV]=-9
    q,f,W=garment(v,dj,.012,lambda p:.004+.018*np.clip((rz+.30-p[:,2])/.36,0,1),8,1 if pov else 0,hem=(zh,.085*k_,4)); nn=smooth(vnormals(q,f),6,sublap(len(q),f)[0]); uv=dis_uv((q-hroot)*s19,nn[:,1])[:,:2]; add(q,f,W,1,uv)
    cover=dj>0
    ds=np.minimum(rz+.035*k_-z,(.55-leg)*LL); ds[isarm|~BV]=-9; q,f,W=garment(v,ds,.004,lambda p:.022*np.clip((rz-.06-p[:,2])/.22,0,1),8,0); add(q,f,W,2); cover|=ds>0
    dpies=np.zeros(len(v),bool)
    for S in 'LR':
        side=(v[:,0]>0)==(S=='L'); a,b=h[IX['lowerleg01.'+S]],h[IX['foot.'+S]]; s=seg(v,a,b); s2=seg(v,a,h[IX['upperleg01.'+S]])
        dk=np.where(s>0,(.23-s)*LL,9); dk=np.minimum(dk,np.where(s2>0,(.23-s2)*LL,9)); dk[~(BV&side&~isarm&(z<rz*.85))]=-9; q,f,W=garment(v,dk,.0085,lambda p:.012*np.exp(-((p-a-[0,-.05,0])**2).sum(1)/.0045),6,0); add(q,f,W,3); cover|=dk>0
        do=(s-.74)*LL; do[~(BV&side&(z<rz*.5))]=-9; q,f,W=garment(v,do,.0035,0.,3,0); add(q,f,W,4)
        for nm,vv,f,mi in shoe_geo(v,h,S):
            W=np.zeros((len(vv),len(names)),np.float32); an=h[IX['foot.'+S]];to=h[IX['toe2-1.'+S]]; d=nz((to-an)*[1,1,0]); kk=np.clip(((vv-an)@d-((to-an)@d-.015))/.05,0,1); W[:,IX['foot.'+S]]=1-kk; W[:,IX['toe2-1.'+S]]=kk
            if nm.startswith('zapa'):
                for j,mm in ((0,5),(1,6),(2,14)):
                    ff=f[mi==j]; 
                    if len(ff): u,g=compact(ff); add(vv[u],g,W[u],mm)
            else: add(vv,f,W,7)
    if pov:
        for S in 'LR':
            for k in (2,3,4):
                a_,b_=h[IX[f'finger{k}-2.{S}']],h[IX[f'finger{k}-3.{S}']]; s=seg(v,a_,b_); m=np.where(BV&(WG[:,[IX[f'finger{k}-{x}.{S}'] for x in(1,2,3)]].sum(1)>.6),np.minimum(s+.05,.95-s)*.025,-9); q,f,W=garment(v,m,.0013,0.,0,1); add(q,f,W,11)
    S='L'; a_,b_=h[IX['lowerarm01.L']],h[IX['wrist.L']]; s=seg(v,a_,b_); m=np.where(BV&(v[:,0]>0)&(wsum('lowerarm01.L','lowerarm02.L','wrist.L')>.5),np.minimum(s-.70,.97-s)*.25,-9); q,f,W=garment(v,m,.0045,0.,3,1 if pov else 0); add(q,f,W,12)
    # piel
    ft=WG[:,[i for i,n in enumerate(names) if n.startswith(('foot','toe'))]].sum(1)>.5; cover|=ft&(z<h[IX['foot.L'],2]-.005)
    keep=~cover[ALLB].all(1); 
    if pov: keep&=~(neck[ALLB].max(1)>.35)
    armf=((wsum('lowerarm','wrist','finger','metac','upperarm02')>.05)[ALLB]).any(1)&(z[ALLB].mean(1)>rz*.5)
    red=red_mask(v,h); sc=scalp(v,h,sp_['hair']); lp=lip(v,h)
    def skinpart(F,hi):
        u,f=compact(F); W=WG[u]; a=np.c_[red[u],sc[u],lp[u]]; q=v[u]
        if hi: q,f,W2=cc(q,f,np.c_[W,a]); W=W2[:,:-3]; a=W2[:,-3:]
        add(q,f,W,0,np.c_[a[:,1],a[:,2]],a[:,0])
    if pov: skinpart(ALLB[keep&armf],True); skinpart(ALLB[keep&~armf],False)
    else:
        skinpart(ALLB[keep],False); hW=np.zeros((1,len(names)),np.float32); hW[0,IX['head']]=1
        ev,ef,euv=eyes(v); V2=[];F2=[];U2=[];c=0
        im=bpy.data.images.load(D+'eyes/materials/brown_eye.png',check_existing=True); px=np.array(im.pixels[:]).reshape(im.size[1],im.size[0],-1)
        o=0
        for fc in ef:
            uu=euv[o:o+len(fc)]; o+=len(fc); cu=uu.mean(0); al=px[int(np.clip(cu[1],0,.999)*im.size[1]),int(np.clip(cu[0],0,.999)*im.size[0]),3]
            if al<.5: continue
            q=list(range(c,c+len(fc))); V2+=[ev[i] for i in fc]; U2+=uu.tolist(); c+=len(fc); F2.append(q if len(q)==4 else q+[q[2]])
        add(np.array(V2),np.array(F2),np.repeat(hW,len(V2),0),8,np.array(U2))
        for gg in (('helper-upper-teeth','helper-lower-teeth'),): fu,ff=compact(base()[1][np.isin(base()[3],gg)]); add(v[fu],ff,WG[fu],9)
        el=np.isin(base()[3],[g for g in np.unique(base()[3]) if 'eyelash' in g]); fu,ff=compact(base()[1][el]); add(v[fu],ff,WG[fu],10)
        # cejas como cinta sobre la piel
        ze=h[IX['eye.L']]; F=ALLB; ce=v[F].mean(1); x=np.abs(ce[:,0]); t_=(x-.012)/.045; arc=ze[2]+.0195+.0055*np.sin(np.clip(t_,0,1)*np.pi*.75); ok=(t_>-.05)&(t_<1.05)&(abs(ce[:,2]-arc)<.0058)&(ce[:,1]<ze[1]+.03)&(neck[F].min(1)>.5)
        if ok.any(): u,f=compact(F[ok]); add(v[u]+Nb[u]*.0012,f,WG[u],10)
        if sp_.get('band'):
            czz=ze[2]+.064+.22*(np.clip(-v[:,1]+h[IX['head']][1],-.1,.2)-.05); m=np.where(BV&(neck>.6),.016-np.abs(v[:,2]-czz),-9); q,f,W=garment(v,m,.007,0.,2,0); add(q,f,W,13)
    # une
    V=[];T_=[];Wx=[];MM=[];UV=[];AX=[];NN=[];o=0
    for p,f,W,m,uv,ax in P:
        T=np.concatenate([f[:,[0,1,2]],f[:,[0,2,3]]]); T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]; V.append(p);T_.append(T+o);Wx.append(W);MM.append(m);UV.append(uv);AX.append(ax);NN.append(vnormals(p,f));o+=len(p)
    V=np.concatenate(V);T=np.concatenate(T_);N=np.concatenate(NN);W=np.concatenate(Wx);MM=np.concatenate(MM);UV=np.concatenate(UV);AX=np.concatenate(AX); ao=aobake(V,N,T,28)
    si,sw=redu(W); lo,hi=V.min(0),V.max(0)
    meta=dict(name=name,tris=len(T),verts=len(V),lo=lo.tolist(),hi=hi.tolist(),joints=[h[IX[b]].round(5).tolist() for b in BONES],height=sp_['height'],eye=((h[IX['eye.L']]+h[IX['eye.R']])/2).tolist(),sole=SOLE)
    B=dict(p=np.round((V-lo)/(hi-lo)*65535).astype(np.uint16).ravel(),n=np.round(N*127).astype(np.int8).ravel(),t=np.round(np.clip(UV,0,1)*65535).astype(np.uint16).ravel(),i=T.astype(np.uint16 if len(V)<65536 else np.uint32).ravel(),j=si.ravel(),w=sw.ravel(),m=np.c_[MM,np.round(np.clip(AX,0,1)*255),np.round(ao*255)].astype(np.uint8).ravel())
    if not pov:
        # pelo: capas sobre el cuero cabelludo + cola o rodete
        ze=h[IX['eye.L']][2]; F=ALLB[(sc[ALLB].min(1)>.15)]; u,f=compact(F); st=sp_['hair']; L_={'corto':.020,'rapado':.005,'jopo':.030,'rulos':.048,'cola':.010,'rodete':.010}[st]; n=Nb[u]; hv=[];hf=[];hl=[];o=0; NL={'cola':5,'rodete':5,'rapado':3}.get(st,9); H_=np.clip((v[u][:,2]-ze)/.1,0,1); cyh=h[IX['head']][1]
        for k in range(NL):
            q=k/(NL-1); top=np.clip(-(v[u][:,1]-cyh)/.12,0,1); ln=L_*(1 if st in('rulos','cola','rodete','rapado') else (.35+.65*H_)*(1+(st=='jopo')*top)); dr=n+np.array([0,-.35 if st!='jopo' else .1,.25 if st=='jopo' else 0])*q*(st in('corto','jopo')); hv.append(v[u]+n*.0015+dr*(ln*q)[:,None] if np.ndim(ln) else v[u]+n*.0015+dr*ln*q); hf.append(f+o); hl.append(np.full(len(u),q)); o+=len(u)
        HV=np.concatenate(hv);HF=np.concatenate(hf);HL=np.concatenate(hl);HW=np.tile(WG[u],(NL,1)); HB=np.zeros(len(HV)); HN=np.tile(n,(NL,1))
        if st in('cola','rodete'):
            top=v[BV][:,2].max(); c=np.array([0,cyh+.012,ze+.035]); tie=c+np.array([0,.108,.062 if st=='cola' else .075]); vv=[];ff=[]
            if st=='cola':
                nr,na=14,12
                for i in range(nr):
                    t=i/(nr-1); r=.019*np.sin(np.pi*min(1,.18+t*.86))**.7+.002; ce=tie+np.array([0,.05*np.sin(t*2.2)+.012,.035*np.sin(t*3.1)-.27*t**1.25]); a=np.linspace(0,2*np.pi,na,endpoint=False); vv.append(ce+np.stack([np.cos(a)*r*1.15,np.sin(a)*r*.8,np.sin(a)*r*.5],1))
                vv=np.concatenate(vv); ff=np.array([[i*na+j,i*na+(j+1)%na,(i+1)*na+(j+1)%na,(i+1)*na+j] for i in range(nr-1) for j in range(na)]); bend=np.repeat(np.linspace(0,1,nr),na)
            else:
                nr,na=18,10; A=np.linspace(0,2*np.pi,nr,endpoint=False); B_=np.linspace(0,2*np.pi,na,endpoint=False); vv=np.concatenate([tie+[0,.02,0]+np.stack([np.cos(q)*(.019+.018*np.cos(B_)),.018*np.sin(B_),np.sin(q)*(.019+.018*np.cos(B_))],1) for q in A]); ff=np.array([[i*na+j,i*na+(j+1)%na,((i+1)%nr)*na+(j+1)%na,((i+1)%nr)*na+j] for i in range(nr) for j in range(na)]); bend=np.zeros(len(vv))
            Wt=np.zeros((len(vv),len(names)),np.float32);Wt[:,IX['head']]=1; HF=np.concatenate([HF,ff+len(HV)]); HV=np.concatenate([HV,vv]); HL=np.concatenate([HL,np.zeros(len(vv))]); HB=np.concatenate([HB,bend]); HW=np.concatenate([HW,Wt]); HN=np.concatenate([HN,vnormals(vv,ff)])
        T2=np.concatenate([HF[:,[0,1,2]],HF[:,[0,2,3]]]); si,sw=redu(HW); l2,h2=HV.min(0),HV.max(0); meta['hair']=dict(lo=l2.tolist(),hi=h2.tolist(),style=st,tris=len(T2)); B.update(hp=np.round((HV-l2)/(h2-l2)*65535).astype(np.uint16).ravel(),hn=np.round(HN*127).astype(np.int8).ravel(),hi=T2.astype(np.uint16).ravel(),hj=si.ravel(),hw=sw.ravel(),hl=np.c_[np.round(HL*255),np.round(HB*255)].astype(np.uint8).ravel())
    pack('g_'+name,meta,B)
if __name__=='__main__':
    reset(); from poses import ELENCO
    json.dump(dict(bones=BONES,parent=PARB),open(OUT+'huesos.json','w'))
    export('pov',ELENCO['vos'],pov=True)
    export('m1',ELENCO['vos']); export('m2',ELENCO['toro']); export('m3',dict(seed=34,hair='rapado',race=(.05,.9,.05),height=2.0,muscle=.82)); export('m4',dict(seed=32,hair='jopo',height=1.98,muscle=.75))
    export('f1',ELENCO['vera']); export('f2',ELENCO['ibarra']); export('f3',dict(sex='female',seed=33,hair='cola',height=1.84,muscle=.62,weight=.42))
