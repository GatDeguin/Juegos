from vest import *
from kits import kit
names,IX,PAR,WG,RG=rig()
ALLB=base()[1][base()[3]=='body']; ALLT=base()[2][base()[3]=='body']
def wsum(*keys): return WG[:,[i for i,n in enumerate(names) if any(n.startswith(k) for k in keys)]].sum(1)
BV=np.zeros(len(base()[0]),bool); BV[np.unique(ALLB)]=1
SOLE=.022
def rest_attr(v,h): 
    s=1.9/(v[BV][:,2].max()); return v*s, (v-h[IX['root']]*[0,0,1])*s
def dis_uv(rel,ny):
    x=rel[:,0]; vv=(rel[:,2]+.15)/.85
    u=np.where(ny<0,.25+x*.5,.75-x*.5); return np.stack([u,vv,0*u],1)
def red_mask(v,h):
    r=np.zeros(len(v))
    def bl(n,s,a): 
        d=np.linalg.norm(v-h[IX[n]],axis=1); r[:]=np.maximum(r,a*np.exp(-(d/s)**2))
    for S in 'LR':
        for k in range(1,6):
            for j in (1,2,3): bl(f'finger{k}-{j}.{S}',.011,.42)
        bl('lowerarm01.'+S,.05,.4); bl('lowerleg01.'+S,.07,.4); bl('wrist.'+S,.03,.15)
    e=(h[IX['eye.L']]+h[IX['eye.R']])/2
    for p,s,a in ((e+[0,-.03,-.045],.022,.45),(e+[.05,.0,-.045],.028,.3),(e+[-.05,0,-.045],.028,.3),(e+[.085,.09,-.02],.035,.45),(e+[-.085,.09,-.02],.035,.45)):
        d=np.linalg.norm(v-p,axis=1); r=np.maximum(r,a*np.exp(-(d/s)**2))
    return r
def lip_mask(v,h):
    w=wsum('oris'); return np.clip((w-.62)*3,0,1)*0
# ---------- pelo
def hair(v,h,style,rgb,Rg,H,rng,n=9000,sway=(0,0,0),thick=1.,band=None):
    ze=h[IX['eye.L']][2]; hv=v[BV&(wsum('head','lev','temp','orb')>.6)]; hv=hv[hv[:,2]>ze-.02]
    cy=(hv[:,1].min()+hv[:,1].max())/2+.012; top=hv[:,2].max(); c=np.array([0,cy,ze+.035])
    F=ALLB[(WG[ALLB][:,:,[IX['head'],IX['neck03'],IX['neck02']]].sum(2).min(1)>.3)]
    a,b,d=v[F[:,0]],v[F[:,1]],v[F[:,2]]; e=v[F[:,3]]
    ce=(a+b+d+e)/4; nn=np.cross(d-a,e-b); ar=np.linalg.norm(nn,axis=1)/2; nn/=ar[:,None]*2+1e-12
    fr=-(ce[:,1]-cy)/.1
    zl=np.interp(fr,[-1,-.55,-.15,.12,.45,.75,1.],[ze-.062,ze-.045,ze-.012,ze-.012,ze+.052,ze+.068,ze+.074])
    ear=(np.abs(ce[:,0])>.0715)&(ce[:,2]<ze+.034)&(fr<.22)&(fr>-.45)
    outw=((ce-c)*nn).sum(1)>0
    ok=(ce[:,2]>zl)&~ear&outw
    F=F[ok];ar=ar[ok];nn=nn[ok]
    pi=rng.choice(len(F),n,p=ar/ar.sum()); r1,r2=rng.random((2,n)); a,b,d,e=[v[F[pi,k]] for k in range(4)]
    root=(a*(1-r1)[:,None]+b*r1[:,None])*(1-r2)[:,None]+(e*(1-r1)[:,None]+d*r1[:,None])*r2[:,None]; nm=nn[pi]
    fr=-(root[:,1]-cy)/.1; hgt=(root[:,2]-ze)/.1
    K=10 if style not in('rulos',) else 16
    s=np.linspace(0,1,K); out=[]
    G=np.array([0,0,-1.])
    clump=root.copy()
    if style in('corto','rapado','jopo','rulos'):
        base_l={'corto':.024,'rapado':.007,'jopo':.034,'rulos':.05}[style]
        l=base_l*(.75+.5*rng.random(n))
        side=np.clip(1-hgt*.9,0,1)
        if style in('corto','jopo'): l*=1-.72*side
        if style=='jopo': l*=1+.8*np.clip(fr,0,1)
        fwd=np.array([.25,-1,.0]) if style=='corto' else np.array([.15,.55,.9])
        dr=nm*.55+fwd*.65*(1-side)[:,None]+np.array([0,.25,-.9])*side[:,None]
        # mechones
        cid=rng.integers(0,n,n//35); 
        from scipy.spatial import cKDTree
        t=cKDTree(root[cid]); near=t.query(root)[1]; jt=rng.normal(size=(len(cid),3))*.28; dr=dr+jt[near]+rng.normal(size=(n,3))*.08
        dr/=np.linalg.norm(dr,axis=1,keepdims=True)
        P=root[:,None]+nm[:,None]*(.0+.0)+dr[:,None]*(l[:,None]*s)[...,None]
        P=P+(nm[:,None]*np.sin(s*np.pi/2)[None,:,None]*(l*.18)[:,None,None])
        tip=root[cid]+ (dr[cid]*l[cid][:,None])
        k=.55*(s**1.5)[None,:,None]; P=P*(1-k)+(P-P[:,-1:]+tip[near][:,None])*k
        if style=='rulos':
            ph=rng.random(n)[:,None]*6.28*0+ (near%97)[:,None]; w=.0065*np.minimum(1,s*3)
            ax1=np.cross(dr,[0,0,1.]);ax1/=np.linalg.norm(ax1,axis=1,keepdims=True)+1e-9; ax2=np.cross(dr,ax1); q=s*20+ph
            P=root[:,None]+dr[:,None]*(l[:,None]*s*.8)[...,None]+ax1[:,None]*(np.cos(q)*w)[...,None]+ax2[:,None]*(np.sin(q)*w)[...,None]
    else:
        tie=c+np.array([0,.108,.062 if style!='rodete' else .075])
        # peinado tirante: del nacimiento a la colita rodeando el cráneo
        R0=np.linalg.norm((root-c)/[.078,.1,.095],axis=1); P=np.zeros((n,K,3))
        for j,t_ in enumerate(s):
            q=root*(1-t_)+tie*t_; dq=(q-c)/[.078,.1,.095]; m=np.linalg.norm(dq,axis=1); want=R0*(1-t_)+np.linalg.norm((tie-c)/[.078,.1,.095])*t_+.06*np.sin(np.pi*t_)
            P[:,j]=c+(q-c)*(np.maximum(m,want)/m)[:,None]
        P+= (rng.normal(size=(n,1,3))*.0012)
    PP=[(P,.00005*thick)]
    if style in('cola','rodete','trenza'):
        m=n//3; K2=14; s2=np.linspace(0,1,K2); a_=rng.random(m)*6.28; rr=np.sqrt(rng.random(m)); 
        if style=='cola':
            ln=.27*(.7+.45*rng.random(m)); sw=np.array(sway,float); d0=nz([0,1,.35]); 
            o1=np.cos(a_)*rr;o2=np.sin(a_)*rr
            pos=np.zeros((m,K2,3)); cur=np.tile(tie,(m,1))+np.stack([o1*.011,0*o1,o2*.011],1); dirv=np.tile(d0,(m,1))+rng.normal(size=(m,3))*.07+np.stack([o1,0*o1,o2],1)*.22
            for j in range(K2):
                pos[:,j]=cur; dirv=dirv+(G*.42+sw*.42)/1.0*(1 if j else .1); dirv/=np.linalg.norm(dirv,axis=1,keepdims=True); cur=cur+dirv*(ln/K2)[:,None]
            wv=np.sin(s2*9+o1[:,None]*2)*.004*s2; pos[...,0]+=wv
        else:
            u=rng.random(m)*6.28; q=u[:,None]+s2*3.2; tr=.019*(rr[:,None]*.5+.5); bc=tie+np.array([0,.022,0]); ph=a_[:,None]+s2*2
            R1=.021+tr*np.cos(ph); pos=np.stack([np.cos(q)*R1, tr*np.sin(ph), np.sin(q)*R1],-1)+bc
        PP.append((pos,PP[0][1]))
    hb=IX['head']; R=Rg[hb]; mt=hairmat(rgb); obs=[]
    for P,rad in PP:
        n_,k_=P.shape[:2]; w=(P-h[hb])@R.T+H[hb]
        cu=bpy.data.hair_curves.new('pelo'); cu.add_curves([k_]*n_); cu.attributes['position'].data.foreach_set('vector',w.astype(np.float32).ravel())
        ra=cu.attributes.new('radius','FLOAT','POINT'); rr=np.tile(rad*np.linspace(1,.35,k_),n_); ra.data.foreach_set('value',rr.astype(np.float32))
        cu.materials.append(mt); o=bpy.data.objects.new('pelo',cu); bpy.context.scene.collection.objects.link(o); obs.append(o)
    return obs
def brows(v,h,rgb,Rg,H,rng,Pv):
    """cejas por pelos cortos sobre la malla posada"""
    out=[]; ze=h[IX['eye.L']]; 
    F=ALLB[wsum('head','orb','temp','lev','oculi','ris','spec')[ALLB].min(1)>.5]; ce=v[F].mean(1)
    for sg in(1,-1):
        x=ce[:,0]*sg; t=(x-.012)/.045; arc=ze[2]+.0195+.0055*np.sin(np.clip(t,0,1)*np.pi*.75)
        ok=(t>0)&(t<1)&(abs(ce[:,2]-arc)<.0042)&(ce[:,1]<ze[1]+.03); fi=np.nonzero(ok)[0]
        if not len(fi): continue
        pi=rng.choice(fi,260); r=rng.random((260,2)); q=Pv[F[pi]]; p=(q[:,0]*(1-r[:,:1])+q[:,1]*r[:,:1])*(1-r[:,1:])+(q[:,3]*(1-r[:,:1])+q[:,2]*r[:,:1])*r[:,1:]
        Rh=Rg[IX['head']]; d=Rh@np.array([sg*.9,-.25,.18]); nrm=Rh@np.array([0,-1.,0])
        s=np.linspace(0,1,4); P=p[:,None]+(d[None]+rng.normal(size=(260,3))*.25)[:,None]*(s*.0085)[None,:,None]+nrm*(.0008+.0012*np.sin(s*3.14))[None,:,None]; out.append(P)
    if not out: return []
    P=np.concatenate(out); cu=bpy.data.hair_curves.new('cejas'); cu.add_curves([4]*len(P)); cu.attributes['position'].data.foreach_set('vector',P.astype(np.float32).ravel()); ra=cu.attributes.new('radius','FLOAT','POINT'); ra.data.foreach_set('value',np.tile(np.array([1,1,.8,.3],np.float32)*.00016,len(P)))
    cu.materials.append(hairmat(rgb)); o=bpy.data.objects.new('cejas',cu); bpy.context.scene.collection.objects.link(o); return [o]
# ---------- calzado
def shoe(v,h,S,Rg,H,cols):
    f=WG[:,[i for i,n in enumerate(names) if (n.startswith('foot') or n.startswith('toe')) and n.endswith(S)]].sum(1)>.5; p=v[f&BV]
    an=h[IX['foot.'+S]]; to=h[IX['toe2-1.'+S]]; d=nz((to-an)*[1,1,0]); l=np.cross([0,0,1],d); y=(p-an)@d; x=(p-an)@l
    y0,y1=y.min()-.008,y.max()+.012; LEN=y1-y0; NT=34; NA=26; ts=np.linspace(0,1,NT); V=[];
    hw=np.interp(ts,[0,.03,.12,.3,.5,.68,.82,.93,.985,1],[.010,.022,.034,.034,.035,.046,.045,.034,.014,.004])*(LEN/.29)
    cx=np.interp(ts,[0,.3,.6,.8,1],[0,0,.002*0,.0,-.006 if S=='L' else .006])
    med=np.interp(ts,[0,.3,.5,.7,1],[0]*5)
    cxm=np.array([ (x[(abs(y-(y0+t*LEN))<.02)].min()+x[(abs(y-(y0+t*LEN))<.02)].max())/2 if (abs(y-(y0+t*LEN))<.02).any() else np.nan for t in ts]); g=~np.isnan(cxm); cxm=np.interp(ts,ts[g],cxm[g]); cxm=np.convolve(np.pad(cxm,3,'edge'),np.ones(7)/7,'valid')
    tp=np.interp(ts,[0,.04,.12,.3,.40,.55,.72,.88,.97,1],[.035,.078,.092,.088,.082,.066,.050,.040,.027,.012])
    zb=np.interp(ts,[0,.08,.6,.85,1],[.004,.0,0,.002,.012])-SOLE
    SO=np.interp(ts,[0,.1,.5,.8,1],[.030,.030,.024,.020,.018]) # alto de entresuela
    def ring(w,z0,z1,e): 
        a=np.linspace(0,np.pi,NA); c,s=np.cos(a),np.sin(a); return np.stack([np.sign(c)*abs(c)**(2/e)*w, z0+(z1-z0)*abs(s)**(2/e)],1)
    up=[];sl=[]
    for i,t in enumerate(ts):
        o=an*[1,1,0]+d*(y0+t*LEN)+l*cxm[i]; zt=zb[i]+SO[i]
        r=ring(hw[i],zt-.004,tp[i],2.6 if .1<t<.45 else 2.3); up.append(o+np.outer(r[:,0],l)+np.outer(r[:,1],[0,0,1]))
        w=hw[i]+.0055; q=np.array([[w*.80,zb[i]],[w*.97,zb[i]+.004],[w,zb[i]+.012],[w*.985,zt-.002],[w*.95,zt+.0015],[w*.90,zt],[-w*.90,zt],[-w*.95,zt+.0015],[-w*.985,zt-.002],[-w,zb[i]+.012],[-w*.97,zb[i]+.004],[-w*.80,zb[i]]]); sl.append(o+np.outer(q[:,0],l)+np.outer(q[:,1],[0,0,1]))
    def loft(R_,close):
        R_=np.array(R_); nt,na=R_.shape[:2]; f=[]; 
        for i in range(nt-1):
            for j in range(na if close else na-1): f.append([i*na+j,i*na+(j+1)%na,(i+1)*na+(j+1)%na,(i+1)*na+j])
        return R_.reshape(-1,3),np.array(f)
    uv_,uf=loft(up,False); sv,sf=loft(sl,True)
    b=IX['foot.'+S]; toeb=IX['toe2-1.'+S]
    def sk(p):
        k=np.clip(((p-an)@d-((to-an)@d-.015))/.05,0,1)[:,None]; A=(p-h[b])@Rg[b].T+H[b]; B=(p-h[toeb])@Rg[toeb].T+H[toeb]; return A*(1-k)+B*k
    tt=np.repeat(ts,NA); aa=np.tile(np.linspace(0,1,NA),NT)
    fi=uf[:,0]; tm=tt[fi]; am=abs(aa[fi]-.5+.02)
    o=[]
    mu=mat('zap_'+str(cols[0]),cols[0],.55,sheen=.1,bump=(700,.25,.0006)); ma=mat('zap_'+str(cols[1]),cols[1],.4,coat=.2); ms=mat('suela_b',(.82,.80,.74),.55); mg=mat('suela_g',(.42,.22,.10),.6)
    ob=mesh('zapa',sk(uv_),uf,mu); ob.data.materials.append(ma); ob.data.materials.append(mat('len',(.9,.88,.84),.7))
    mi=np.zeros(len(uf),int); 
    for q in (0.42,.50,.58): mi[(abs(tm-(q+(.30-am)*.38))<.017)&(am>.14)&(am<.46)]=1
    mi[(tm>.9)|(tm<.10)]=1; mi[(tm>.34)&(tm<.66)&(am<.10)]=2
    ob.data.polygons.foreach_set('material_index',mi); ob.modifiers.new('s','SUBSURF').render_levels=1; o.append(ob)
    os_=mesh('suela',sk(sv),sf,ms); os_.data.materials.append(mg); j=sf[:,0]%12; os_.data.polygons.foreach_set('material_index',((j>=11)|(j<1)|(j==10)|(j==0)).astype(int)); os_.modifiers.new('s','SUBSURF').render_levels=1; o.append(os_)
    # cordones
    LP=[]
    for k in range(6):
        t=.40+k*.043; 
        for dirn in(1,-1):
            pts=[]
            for u in np.linspace(-1,1,7):
                a=.5+u*.115*dirn; tt_=t+u*.018; i=tt_*(NT-1); i0=int(i); fr_=i-i0; aj=a*(NA-1); j0=int(aj); g=aj-j0
                U=np.array(up); p=(U[i0,j0]*(1-g)+U[i0,j0+1]*g)*(1-fr_)+(U[i0+1,j0]*(1-g)+U[i0+1,j0+1]*g)*fr_; pts.append(p+[0,0,.0025+.001*(dirn>0)])
            LP.append(sk(np.array(pts)))
    o.append(tubes(LP,.0022,mat('cordon',(.85,.83,.78),.8))); return o
def tubes(paths,r,m):
    c=bpy.data.curves.new('t','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=2
    for p in paths:
        s=c.splines.new('POLY');s.points.add(len(p)-1);s.points.foreach_set('co',np.c_[p,np.ones(len(p))].astype(np.float32).ravel());s.use_smooth=True
    c.materials.append(m);o=bpy.data.objects.new('t',c);bpy.context.scene.collection.objects.link(o);return o
# ---------- jugador completo
CACHEB={}
def player(sp_,P,loc=(0,0,0),yaw=0,pov=False,lod=0,sim=True,air=0,sway=(0,0,0),tape=False,eff=0.):
    """sp_: ficha. yaw 0 mira a +Y del mundo. Devuelve dict con marcos útiles"""
    sp_={**dict(sex='male',muscle=.7,weight=.45,race=(.8,.1,.1),height=1.92,seed=1,tone='media',hair='corto',hcol=(.03,.018,.01),kit='casa',num=7,name='',shorts=(.12,.008,.018),shoe=((.80,.78,.72),(.35,.01,.03)),knee=(.02,.02,.022),band=None),**sp_}
    ck=json.dumps([sp_[k] for k in('sex','muscle','weight','race','height','seed')]+[round(eff,2)])
    if ck not in CACHEB:
        ex=[('expression/units/caucasian/'+n,w*eff) for n,w in (('mouth-open',.55),('eyebrows-left-down',.8),('eyebrows-right-down',.8),('mouth-retraction',.5),('nose-compression',.5))] if eff>0 else [('expression/units/caucasian/'+n,w*-eff) for n,w in (('mouth-corner-puller',1.),('mouth-parling',.8),('mouth-open',.35),('eye-left-slit',.3),('eye-right-slit',.3))] if eff<0 else []
        CACHEB[ck]=body(sp_['sex'],sp_['muscle'],sp_['weight'],sp_['race'],sp_['height'],ex,sp_['seed'])
    v=CACHEB[ck]; rng=np.random.default_rng(sp_['seed']+5)
    P=dict(P); k_=sp_['height']/1.92
    Rg,H,h=solve(v,P); H=H.copy(); H[:,2]+=SOLE
    before=set(bpy.data.objects); 
    vp=deform(v,Rg,H,h); rest,rel=rest_attr(v,h); N=vnormals(v,ALLB)
    z=v[:,2]; rz=h[IX['root'],2]
    # selección de prendas en reposo
    arm=np.zeros(len(v))+9; 
    for S in 'LR':
        m=wsum('upperarm01.'+S,'upperarm02.'+S,'lowerarm','wrist.'+S,'finger','metac')>.5
        side=(v[:,0]>0)==(S=='L'); s=seg(v,h[IX['upperarm01.'+S]],h[IX['lowerarm01.'+S]]); arm=np.where(m&side,s,arm)
    isarm=arm<8.9; neck=wsum('neck','head','jaw','or','lev','ocul','ris','temp','spec','ton','eye'); AL=.29*k_; LL=.45*k_
    sleeve=.52
    zh=rz-.045*k_; dj=np.minimum(z-zh,(.60-neck)*.12); dj=np.where(isarm,np.minimum((sleeve-arm)*AL,.05),dj); dj[~BV]=-9; jer=dj>0
    leg=np.zeros(len(v))+9
    for S in 'LR':
        side=(v[:,0]>0)==(S=='L'); s=seg(v,h[IX['upperleg01.'+S]],h[IX['lowerleg01.'+S]]); leg=np.where(side,s,leg)
    ds=np.minimum(rz+.035*k_-z,(sp_.get('pierna',.55)-leg)*LL); ds[isarm|~BV]=-9; sho=ds>0
    O=[]
    cover=np.zeros(len(v),bool)
    M,_=lap(),0
    def erode(m,n):
        x=m.astype(float)
        for _ in range(n): x=(M@x>.999)&(x>.5); x=x.astype(float)
        return x>.5
    if not pov or True:
        # camiseta
        hem=lambda p: .004+.022*np.clip((rz+.30-p[:,2])/.36,0,1)
        q,f,W=garment(v,dj,.012,hem,8,1,hem=(zh,.085*k_,4))
        qrel=(q-h[IX['root']]*[0,0,1])*(1.9/v[BV][:,2].max()); nn=vnormals(q,f)
        top=np.clip((q[:,2]-(h[IX['spine01']][2]+.055))/.04,0,1); pins=np.where(np.abs(q[:,0])<.15,top,top*0); pins=np.where(pins>.05,pins,0)
        if sim and lod==0: qp=cloth(q,f,W,v,Rg,H,h,'jer',pins,air,gap=.011)
        else: qp,_=skin(q,Rg,H,h,W)
        ob=mesh('camiseta',qp,f,kitmat(kit(sp_['kit'],sp_['num'],sp_['name'])),attrs={'rest':q*1.0,'dis':dis_uv(qrel,smooth(nn,6,sublap(len(q),f)[0])[:,1])}); s_=ob.modifiers.new('g','SOLIDIFY'); s_.thickness=.0022; s_.offset=-1
        if lod==0: ob.modifiers.new('s','SUBSURF').render_levels=1
        O.append(ob); cover|=erode(jer&(~isarm|(arm<.12)),4)
        # short
        q,f,W=garment(v,ds,.004,lambda p:.000+.026*np.clip((rz-.06-p[:,2])/.22,0,1),8,1)
        pins=np.clip((q[:,2]-(rz-.02))/.03,0,1)
        if sim and lod==0: qp=cloth(q,f,W,v,Rg,H,h,'sho',pins,air,stiff=8,gap=.004)
        else: qp,_=skin(q,Rg,H,h,W)
        ob=mesh('short',qp,f,mat('short'+str(sp_['shorts']),sp_['shorts'],.7,sheen=.2,bump=(500,.25,.0008)),attrs={'rest':q}); s_=ob.modifiers.new('g','SOLIDIFY'); s_.thickness=.0025; s_.offset=-1
        if lod==0: ob.modifiers.new('s','SUBSURF').render_levels=1
        O.append(ob); cover|=erode(sho&(leg<.22),3)
    # rodilleras y medias
    for S in 'LR':
        side=(v[:,0]>0)==(S=='L'); a,b=h[IX['lowerleg01.'+S]],h[IX['foot.'+S]]; s=seg(v,a,b); 
        up_=h[IX['upperleg01.'+S]]; s2=seg(v,a,up_)
        if sp_['knee'] and not sp_.get('barefoot'):
            dk=np.where(s>0,(.23-s)*LL,9); dk=np.minimum(dk,np.where(s2>0,(.23-s2)*LL,9)); dk[~(BV&side&~isarm&(z<rz*.85))]=-9; kn=dk>0
            q,f,W=garment(v,dk,.0085,lambda p:.012*np.exp(-((p-a-[0,-.05,0])**2).sum(1)/.0045),6,1); qp=mushg(q,W,Rg,H,h,vp,v,kn,f)
            O.append(mesh('rodillera',qp,f,mat('rod'+str(sp_['knee']),sp_['knee'],.85,sheen=.3,bump=(300,.4,.001)))); cover|=erode(kn,1)
        if not sp_.get('barefoot'):
            do=(s-.74)*LL; do[~(BV&side&(z<rz*.5))]=-9; so=do>0; q,f,W=garment(v,do,.0035,0.,3,1); qp,_=skin(q,Rg,H,h,W); O.append(mesh('media',qp,f,mat('media',(.80,.78,.74),.9,sheen=.3,bump=(260,.5,.001)))); cover|=erode(so,2)
            O+=shoe(v,h,S,Rg,H,sp_['shoe'])
    if tape:
        for S in 'LR':
            for k in (2,3,4):
                for j in ((2,) if k!=3 else (2,)):
                    a_,b_=h[IX[f'finger{k}-{j}.{S}']],h[IX[f'finger{k}-{j+1}.{S}']]; s=seg(v,a_,b_); m=np.where(BV&(WG[:,[IX[f'finger{k}-{x}.{S}'] for x in(1,2,3)]].sum(1)>.6),np.minimum(s+.05,.95-s)*.025,-9)
                    q,f,W=garment(v,m,.0011,0.,0,1); 
                    if len(f)<6: continue
                    qp,_=skin(q,Rg,H,h,W); o_=mesh('cinta',qp,f,mat('cinta',(.86,.84,.78),.8,sheen=.2,bump=(900,.6,.0005))); o_.modifiers.new('g','SOLIDIFY').thickness=.0009; o_.modifiers.new('s','SUBSURF').render_levels=1; O.append(o_)
    # muñequera y vello del antebrazo
    if tape:
        S='L'; a_,b_=h[IX['lowerarm01.'+S]],h[IX['wrist.'+S]]; s=seg(v,a_,b_); m=np.where(BV&(v[:,0]>0)&(wsum('lowerarm01.L','lowerarm02.L','wrist.L')>.5),np.minimum(s-.70,.97-s)*.25,-9)
        q,f,W=garment(v,m,.0045,0.,3,1); qp,_=skin(q,Rg,H,h,W); o_=mesh('muneq',qp,f,mat('muneq',(.30,.012,.025),.95,sheen=.5,bump=(420,.7,.0012))); o_.modifiers.new('g','SOLIDIFY').thickness=.0025; o_.modifiers.new('s','SUBSURF').render_levels=1; O.append(o_)
    if pov:
        PH=[]
        for S in 'LR':
            ia,ib=IX['lowerarm01.'+S],IX['wrist.'+S]; s=seg(v,h[ia],h[ib]); m=BV&(wsum('lowerarm01.'+S,'lowerarm02.'+S)>.6)&(s>.05)&(s<(.68 if S=='L' else .98)); Fh=ALLB[m[ALLB].all(1)]; Np=vnormals(vp,ALLB)
            ax=nz(H[ib]-H[ia]); pi=rng.integers(0,len(Fh),1500); r=rng.random((1500,2)); Q=vp[Fh[pi]]; p=(Q[:,0]*(1-r[:,:1])+Q[:,1]*r[:,:1])*(1-r[:,1:])+(Q[:,3]*(1-r[:,:1])+Q[:,2]*r[:,:1])*r[:,1:]; nn=Np[Fh[pi]].mean(1); t=np.linspace(0,1,4); ln=rng.uniform(.005,.012,1500); PH.append(p[:,None]+(ax*.85+rng.normal(size=(1500,3))*.22)[:,None]*(t*ln[:,None])[...,None]+nn[:,None]*(np.sin(t*2.2)*ln[:,None]*.35)[...,None])
        PH=np.concatenate(PH); cu=bpy.data.hair_curves.new('vello'); cu.add_curves([4]*len(PH)); cu.attributes['position'].data.foreach_set('vector',PH.astype(np.float32).ravel()); ra=cu.attributes.new('radius','FLOAT','POINT'); ra.data.foreach_set('value',np.tile(np.array([1,.9,.6,.2],np.float32)*.00006,len(PH))); cu.materials.append(hairmat((.05,.03,.018))); o_=bpy.data.objects.new('vello',cu); bpy.context.scene.collection.objects.link(o_); O.append(o_)
    # piel
    keep=~cover[ALLB].all(1)
    if pov: keep&=~(neck[ALLB].max(1)>.35)
    F=ALLB[keep]; u,f=compact(F); 
    lm=lip(v,h)
    ob=mesh('piel',vp[u],f,skinmat(sp_['tone'],sp_.get('sweat',.35),tuple(sp_['hcol'])),attrs={'pelo':scalp(v,h,sp_['hair'])[u],'rest':rest[u],'rojo':red_mask(v,h)[u],'labio':lm[u]})
    ms=ob.modifiers.new('s','SUBSURF'); ms.render_levels=2 if pov else 1; O.append(ob)
    if not pov:
        ev,ef,euv=eyes(v); hb=IX['eye.L']; Re=Rg[IX['head']]; O.append(mesh('ojos',(ev-h[IX['head']])@Re.T+H[IX['head']],ef,eyemat(),uv=euv))
        el=np.isin(base()[3],[g for g in np.unique(base()[3]) if 'eyelash' in g]); fu,ff=compact(base()[1][el]); O.append(mesh('pestañas',vp[fu],ff,mat('pest',(.012,.008,.006),.6)))
        for gg,mm in ((('helper-upper-teeth','helper-lower-teeth'),mat('diente',(.72,.66,.56),.25)),(('helper-tongue',),mat('lengua',(.35,.08,.07),.4))):
            tf=np.isin(base()[3],gg); fu,ff=compact(base()[1][tf]); O.append(mesh('boca',vp[fu],ff,mm))
        if lod<2 and sp_['hair']: O+=hair(v,h,sp_['hair'],sp_['hcol'],Rg,H,rng,n=15000 if lod==0 else 4500,sway=(Rg[IX['head']].T@np.array(sway,float)),thick=2.6 if lod==0 else 5)
        if lod==0: O+=brows(v,h,tuple(np.array(sp_['hcol'])*.8),Rg,H,rng,vp)
        if sp_['band']:
            ze=h[IX['eye.L']][2]; fr=-(v[:,1]-h[IX['head']][1])
            cz=ze+.064+ .22*(np.clip(-v[:,1]+h[IX['head']][1],-.1,.2)-.05); m=np.where(BV&(neck>.6),.016-np.abs(v[:,2]-cz),-9)
            if 1: 
                q,f,W=garment(v,m,.006,0.,2,1); qp=(q-h[IX['head']])@Re.T+H[IX['head']]; o_=mesh('vincha',qp,f,mat('vin'+str(sp_['band']),sp_['band'],.8,sheen=.3)); o_.modifiers.new('g','SOLIDIFY').thickness=.002; O.append(o_)
    # a mundo
    e=bpy.data.objects.new('jug',None); bpy.context.scene.collection.objects.link(e); e.location=loc; e.rotation_euler=(0,0,np.pi+yaw*RAD)
    for o in O: o.parent=e
    Rw=axang([0,0,1],np.pi+yaw*RAD); tw=lambda p:Rw@np.asarray(p)+np.array(loc)
    return dict(e=e,O=O,eye=tw((H[IX['eye.L']]+H[IX['eye.R']])/2+Rg[IX['head']]@np.array([0,-.0,0])),J={n:tw(H[IX[n]]) for n in names},R=Rw,Rh=Rw@Rg[IX['head']])
def scalp(v,h,style):
    if not style: return np.zeros(len(v))
    ze=h[IX['eye.L']][2]; hv=v[BV&(wsum('head','lev','temp','orb')>.6)]; hv=hv[hv[:,2]>ze-.02]; cy=(hv[:,1].min()+hv[:,1].max())/2+.012
    fr=-(v[:,1]-cy)/.1; zl=np.interp(fr,[-1,-.55,-.15,.12,.45,.75,1.],[ze-.062,ze-.045,ze-.012,ze-.012,ze+.052,ze+.068,ze+.074])
    ear=(np.abs(v[:,0])>.0715)&(v[:,2]<ze+.034)&(fr<.22)&(fr>-.45)
    return np.clip((v[:,2]-zl)/.012,0,1)*(~ear)*(wsum('head','neck03','neck02','lev','temp','orb')>.5)*.93
def lip(v,h):
    e=(h[IX['eye.L']]+h[IX['eye.R']])/2; jw=WG[:,[i for i,n in enumerate(names) if n.startswith('oris')]].sum(1)
    d=np.abs(v[:,2]-(e[2]-.0735*(v[BV][:,2].max()/1.92)))
    return np.where((jw>.35)&(np.abs(v[:,0])<.027),np.clip(1.4-d/.0085,0,1),0)
def mushg(q,W,Rg,H,h,vp,v,m,f):
    p,A=skin(q,Rg,H,h,W); M,isb=sublap(len(q),f); s0=smooth(q,5,M); d=q-s0; s1=smooth(p,5,M); U,_,Vt=np.linalg.svd(A); return s1+np.einsum('vij,vj->vi',U@Vt,d)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); MAT.clear()
def cam(loc,look,fov=60,roll=0,dof=None,fst=2.8):
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); s=bpy.context.scene; s.collection.objects.link(o); s.camera=o
    f=nz(np.array(look,float)-np.array(loc,float)); r=nz(np.cross(f,[0,0,1])); u=np.cross(r,f); a=roll*RAD; r,u=r*np.cos(a)+u*np.sin(a),u*np.cos(a)-r*np.sin(a)
    import mathutils
    m=np.eye(4); m[:3,0]=r;m[:3,1]=u;m[:3,2]=-f;m[:3,3]=loc; o.matrix_world=mathutils.Matrix(m.tolist())
    c.sensor_width=36; c.lens=18/np.tan(fov*RAD/2); c.clip_start=.02; c.clip_end=5000
    if dof: c.dof.use_dof=True; c.dof.focus_distance=dof; c.dof.aperture_fstop=fst
    return o
def area(loc,look,size,power,col=(1,1,1),size_y=None,spread=180):
    l=bpy.data.lights.new('a','AREA'); l.energy=power; l.color=col; l.size=size; l.spread=spread*RAD
    if size_y: l.shape='RECTANGLE'; l.size_y=size_y
    o=bpy.data.objects.new('a',l); bpy.context.scene.collection.objects.link(o); import mathutils
    d=mathutils.Vector(np.array(look,float)-np.array(loc,float)); o.location=loc; o.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); return o
def sun(el,az,power,col=(1,.9,.75),ang=.6):
    l=bpy.data.lights.new('s','SUN'); l.energy=power;l.color=col;l.angle=ang*RAD; o=bpy.data.objects.new('s',l); bpy.context.scene.collection.objects.link(o); import mathutils
    d=mathutils.Vector((-np.cos(el*RAD)*np.sin(az*RAD),-np.cos(el*RAD)*np.cos(az*RAD),-np.sin(el*RAD))); o.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); return o
def world(rgb=(.05,.05,.06),st=1,hdr=None,rot=0,tint=None,sat=1.):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; N,K=w.node_tree.nodes,w.node_tree.links; b=N['Background']; b.inputs[0].default_value=(*rgb,1); b.inputs[1].default_value=st
    if hdr:
        e=N.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(hdr); m=N.new('ShaderNodeMapping'); m.inputs['Rotation'].default_value[2]=rot*RAD; c=N.new('ShaderNodeTexCoord'); K.new(c.outputs['Generated'],m.inputs[0]); K.new(m.outputs[0],e.inputs[0]); h=N.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value=sat; K.new(e.outputs[0],h.inputs['Color']); x=N.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1; x.inputs[7].default_value=(*(tint or (1,1,1)),1); x.clamp_result=False; K.new(h.outputs[0],x.inputs[6]); K.new(x.outputs[2],b.inputs[0])
    return w
def render(out,w=1600,h=900,spp=48,exp=0,look='AgX - Medium High Contrast',bounces=6,denoise=True):
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.02; c.use_denoising=denoise; c.denoiser='OPENIMAGEDENOISE'
    c.max_bounces=bounces; c.diffuse_bounces=3; c.glossy_bounces=3; c.transparent_max_bounces=24; c.transmission_bounces=4; c.sample_clamp_indirect=6; c.caustics_reflective=False; c.caustics_refractive=False
    s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100; s.view_settings.view_transform='AgX'
    try: s.view_settings.look=look
    except Exception as e: print(e)
    s.view_settings.exposure=exp; s.render.image_settings.file_format='PNG'; s.render.filepath=out; s.render.threads_mode='AUTO'; s.render.use_persistent_data=False
    import time; t=time.time(); bpy.ops.render.render(write_still=True); print('RENDER',out,round(time.time()-t,1),'s',flush=True)
