# Exporta mano, manga, personas, clips, bolas y maderas a un paquete binario.
import sys,json,lib,pov
from sedes import *
from scipy.spatial import cKDTree
P='/home/claude/work/pack/'
pov.NCUFF=120
OUT={}; BIN=bytearray()
def put(a): 
    global BIN
    while len(BIN)%4: BIN+=b'\0'
    o=len(BIN); BIN+=a.tobytes(); return [o,a.size,a.dtype.str]
def grab(o,H,mat,extra=None,flip=False,src='c'):
    """malla evaluada + pesos por cercanía a la malla original"""
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg); me=bpy.data.meshes.new_from_object(e); me.calc_loop_triangles()
    n=len(me.vertices); X=np.empty(n*3,'f'); me.vertices.foreach_get('co',X); X=X.reshape(-1,3); N_=np.empty(n*3,'f'); me.vertices.foreach_get('normal',N_); N_=N_.reshape(-1,3)
    T=np.empty(len(me.loop_triangles)*3,'i'); me.loop_triangles.foreach_get('vertices',T); T=T.reshape(-1,3)
    at=lambda k:(lambda b:(me.attributes[k].data.foreach_get('value',b),b)[1])(np.empty(n,'f')) if k in me.attributes else np.zeros(n,'f')
    return dict(X=X,N=N_,T=T,m=np.full(n,mat,'u1'),a=np.clip(np.stack([at('nail'),at('red')],1),0,1),b=at('banda'),src=src)
def pack(name,parts,H,bones):
    X=np.concatenate([p['X'] for p in parts]); N_=np.concatenate([p['N'] for p in parts]); off=np.cumsum([0]+[len(p['X']) for p in parts]); T=np.concatenate([p['T']+o for p,o in zip(parts,off)]).astype('u4')
    m=np.concatenate([p['m'] for p in parts]); a=np.concatenate([p['a'] for p in parts]); b=np.concatenate([p['b'] for p in parts])
    Ws=[]
    for p in parts:
        r=np.arange(13380) if p['src']=='c' else np.arange(15328,18002); tr=cKDTree(H.V[r]); d,i=tr.query(p['X'],k=6); w=1/(d+1.5e-3)**2; w/=w.sum(1,keepdims=True); Ws.append((H.W[r[i]]*w[...,None]).sum(1))
    W=np.concatenate(Ws)
    bi=[H.ix[k] for k in bones]; W=W[:,bi]; j=np.argsort(-W,1)[:,:4]; ww=np.take_along_axis(W,j,1); ww/=np.maximum(ww.sum(1,keepdims=True),1e-6)
    lo=X.min(0); sc=(X.max(0)-lo).max(); q=np.round((X-lo)/sc*65535).astype('u2')
    aux=np.stack([m,(a[:,0]*255).astype('u1'),(a[:,1]*255).astype('u1'),np.clip(b*400+128,0,255).astype('u1')],1)
    OUT[name]=dict(n=len(X),lo=lo.tolist(),s=float(sc),pos=put(np.concatenate([q,np.zeros((len(q),1),'u2')],1)),nor=put(np.concatenate([np.round(N_*127).astype('i1'),np.zeros((len(q),1),'i1')],1)),aux=put(aux),ji=put(j.astype('u1')),jw=put(np.round(ww*255).astype('u1')),idx=put(T.reshape(-1)),bones=bones,par=[H.par[k] if H.par[k] in bones else '' for k in bones],head=[H.head[k].round(5).tolist() for k in bones],tail=[H.tail[k].round(5).tolist() for k in bones])
    print(name,len(X),'vért',len(T),'tri',flush=True)
quat=lambda R:Rt.from_matrix(R).as_quat().round(4).tolist()
reset(); H=Human(height=1.78); g=grips(H)
FG=lambda s:[f'{s}Hand{f}{j}' for f in('Thumb','Index','Middle','Ring','Pinky') for j in(1,2,3)]
# ---- brazos en primera persona
for s in('Right','Left'):
    H.reset(); a=H.head[s+'ForeArm']; d=H.head[s+'Hand']-a; L=np.linalg.norm(d); d/=L; keep=ARM(s)
    o=body(H,skinmat('claro'),keep=keep,sub=1); 
    p=[grab(o,H,0)]
    k=p[0]; t=(k['X']-a)@d/L; f=~((t<.74)[k['T']].all(1)); k['T']=k['T'][f]
    n0=len(bpy.data.objects); sleeve(H,s)
    m=[q for q in bpy.context.scene.objects if q.name.startswith('manga')][-1]; c=[q for q in bpy.context.scene.objects if q.name.startswith('puno')][-1]; m.modifiers['s'].levels=2; m.modifiers['s'].render_levels=2
    p.append(grab(m,H,1,src='t')); 
    bpy.context.view_layer.update(); cm=c.data; pi=np.empty(len(cm.polygons),'i'); cm.polygons.foreach_get('material_index',pi)
    ring=grab(c,H,2); 
    nv=len(cm.vertices); vi=np.zeros(nv,'u1'); K=26
    for i in range(K): vi[i*120:(i+1)*120]=3 if 8<=i<=12 else 4 if 14<=i<=18 else 2
    ring['m'][:nv]=vi; ring['m'][nv:2*nv]=vi if len(ring['m'])>=2*nv else 2
    p.append(ring); bones=[s+'Arm',s+'ForeArm',s+'Hand']+FG(s); pack('brazo'+s[0],p,H,bones)
    for q in list(bpy.context.scene.objects): bpy.data.objects.remove(q)
H.reset(); relax(H,.35); rel={k:quat(H.R[k]) for s in('Right','Left') for k in FG(s)}
H.reset(); opn={}
for k,R in g['R']['fing'].items(): opn[k]=quat(Rt.from_rotvec(Rt.from_matrix(R).as_rotvec()*.32).as_matrix())
OUT['dedos']=dict(bola={k:quat(R) for k,R in g['R']['fing'].items()},apoyo={k:quat(R) for k,R in g['L']['fing'].items()},chica={k:quat(R) for k,R in g['D']['fing'].items()},suelta=rel,abierta=opn)
OUT['agarre']=dict(R=g['R']['Cw'].tolist(),L=g['L']['Cw'].tolist(),D=g['D']['Cw'].tolist(),palmaR=H.finger_axes('Right').tolist(),palmaL=H.finger_axes('Left').tolist(),hombroR=H.head['RightArm'].tolist(),hombroL=H.head['LeftArm'].tolist(),ojo=H.V[14598:14741].mean(0).tolist())
# ---- bola perforada, marco = mano en reposo
R=.10795; ho=[(Vector(a-g['R']['Cw']),Vector(b-g['R']['Cw']),r) for a,b,r in g['R']['hw']]; hs=[(a-(b-a).normalized()*.03,b+(b-a).normalized()*.006,r) for a,b,r in ho]
lib.sphere_=lib.sphere; b=ball('corrientes',(0,0,0),holes=hs); b.modifiers.clear(); me=b.data; md=b.modifiers.new('t','TRIANGULATE'); 
k=grab(b,H,0); X=k['X']; r=np.linalg.norm(X,axis=1); ins=(r<R-.0006).astype('u1'); 
NN=k['N'].copy(); surf_=ins==0; NN[surf_]=X[surf_]/r[surf_,None]
OUT['bola']=dict(n=len(X),pos=put(np.concatenate([X,ins[:,None].astype('f')],1).astype('f4')),nor=put(np.concatenate([np.round(NN*127).astype('i1'),np.zeros((len(X),1),'i1')],1)),idx=put(k['T'].astype('u4').reshape(-1)),holes=[[*a,*b_,r_] for a,b_,r_ in hs]); print('bola',len(X),len(k['T']))
# ---- personas
def person(name,H,seed,hairlen,style):
    H.reset(); hip=H.head['Hips'][2]; nk=H.head['Neck'][2]; dom=H.W.argmax(1); nm=H.order
    for q in list(bpy.context.scene.objects): bpy.data.objects.remove(q)
    b=persona(H,seed=seed,hidehair=True); obs=list(bpy.context.scene.objects); arms=('LeftArm','RightArm')
    def cover(f):
        c=H.V[f].mean(0); bn=nm[np.bincount(dom[f]).argmax()]
        if bn in arms: a=H.head[bn];d=H.head[bn.replace('Arm','ForeArm')]-a; return (c-a)@d/(d@d)<.42
        if 'Foot' in bn or 'Toe' in bn: return True
        if bn in('LeftLeg','RightLeg'): return c[2]>.12
        return c[2]<nk-.03 and 'Hand' not in bn and 'ForeArm' not in bn
    bpy.data.objects.remove(b); b=body(H,skinmat('claro'),sub=0,hide=cover); P_=[grab(b,H,0)]
    for o in [q for q in bpy.context.scene.objects if q!=b]:
        n=o.name.split('.')[0]
        if n=='shoe': dm=o.modifiers.new('dc','DECIMATE'); dm.ratio=.12
        else: cam=len([1 for p in P_ if p['m'][0]==1])==0; o.modifiers.remove(o.modifiers['t']); o.modifiers['s'].levels=o.modifiers['s'].render_levels=2 if cam else 1
        P_.append(grab(o,H,{'Cloth':1 if len([1 for p in P_ if p['m'][0]==1])==0 else 2,'shoe':3}[n],src='c' if n=='shoe' else 't'))
    # ojos
    B_=human.base()
    for s_ in('l','r'):
        F=[f for f,gg in zip(B_['F'],B_['G']) if gg==f'helper-{s_}-eye']; u=sorted({i for f in F for i in f}); mp={i:k for k,i in enumerate(u)}; o=obj('eye',H.V[u],[tuple(mp[i] for i in f) for f in F],simple('o',(1,1,1)),True); e=grab(o,H,4); c=e['X'].mean(0); rr=np.linalg.norm(e['X']-c,axis=1).max(); e['a'][:,0]=np.clip((e['X'][:,1]-c[1])/rr,0,1); P_.append(e)
    # cuero cabelludo para el pelo por capas
    F=[f for f,gg in zip(B_['F'],B_['G']) if gg=='body']; top=H.V[:13380,2].max(); hd=H.head['Head']; hh=top-hd[2]
    def isf(i): 
        q=H.V[i]; z=(q[2]-hd[2])/hh; y=q[1]-hd[1]; line=.80-(0 if y>.03 else .62*min(1,(.03-y)/.055)); return z>line and z>.12 and not(abs(q[0])>.068 and z<.55 and y>-.04) and dom[i] in(H.ix['Head'],H.ix['Neck'])
    ok=np.array([isf(i) if dom[i] in(H.ix['Head'],H.ix['Neck']) else False for i in range(13380)]); F=[f for f in F if ok[f].sum()>=2]; u=sorted({i for f in F for i in f}); mp={i:k for k,i in enumerate(u)}
    o=obj('sc',H.V[u],[tuple(mp[i] for i in f) for f in F],simple('o',(1,1,1)),True); mm=o.modifiers.new('s','SUBSURF'); mm.levels=1; at=o.data.attributes.new('nail','FLOAT','POINT'); at.data.foreach_set('value',ok[u].astype('f')); e=grab(o,H,5); P_.append(e)
    bones=[k for k in H.order if not any(f in k for f in('Index3','Middle3','Ring3','Pinky3'))] if 0 else H.order
    pack(name,P_,H,bones)
    clips(name,H,style)
def sm(a,b,t): t=np.clip((t-a)/(b-a),0,1); return t*t*(3-2*t)
def lerp(a,b,t): return np.array(a,float)*(1-t)+np.array(b,float)*t
def clips(name,H,style):
    side=style.get('mano','Right'); o='Left' if side=='Right' else 'Right'; k=1 if side=='Right' else -1; hs=H.k/1.; g=grip.solve_grip(H,side); H.reset(); H.solve()
    leg=np.linalg.norm(H.head['RightLeg']-H.head['RightUpLeg'])+np.linalg.norm(H.head['RightFoot']-H.head['RightLeg']); ank=H.head['RightFoot'][2]; fx=abs(H.head['RightFoot'][0])*.75
    amp=style.get('amp',1.); low=style.get('low',1.)
    def frame(t):
        H.reset(); tr=2.0  # soltado
        # pisadas: lado hábil, otro, hábil, otro (desliza)
        S={side:[(-1,.0,-3.72),(.38,.62,-3.25),(1.10,1.46,-1.72)],o:[(-1,0,-3.72),(.72,1.04,-2.60),(1.50,1.98,-.36)]}
        ft={}
        for s in(side,o):
            y=-3.72; z=ank; pit=0
            for (a,b,y1) in S[s][1:]:
                y0=y
                if t>=b: y=y1
                elif t>a: u=(t-a)/(b-a); us=u*u*(3-2*u); y=y0+(y1-y0)*us; z=ank+(.10 if not(s==o and y1>-.5) else .03)*math.sin(math.pi*u); pit=-26*math.sin(math.pi*u)*(1-u); break
            ft[s]=[y,z,pit]
        post=sm(1.72,2.35,t)
        by=(ft['Left'][0]+ft['Right'][0])/2; fwd=sm(1.4,2.0,t); py=by+.10+fwd*(.36); drop=.02+.035*sm(.2,.7,t)+.25*low*sm(1.25,2.0,t)-.03*sm(2.5,3.2,t)
        if t>1.98: py=ft[o][0]-.33+.0*t
        py=py if t<=1.98 else py
        lean=6+10*sm(.2,1.,t)+26*sm(1.1,1.95,t)-8*sm(2.5,3.3,t); tw=k*(-14*sm(.9,1.5,t)+26*sm(1.6,2.1,t))
        H.R['Hips']=Rt.from_euler('zx',[tw*.4,-lean*.35],degrees=True).as_matrix(); H.root=np.array([0,py,-drop]); H.solve()
        for b,w in(('Spine',.25),('Spine1',.25),('Spine2',.2)): H.rot(b,(1,0,0),-lean*w)
        H.rot('Spine1',(0,0,1),tw*.35); H.rot('Neck',(1,0,0),lean*.42); H.rot('Head',(1,0,0),lean*.38)
        # piernas
        for s,q in((side,k),(o,-k)):
            y,z,pit=ft[s]; x=q*fx*(1-.55*(sm(1.3,1.95,t) if s==o else 0)); yaw=0
            if s==side and t>1.62: u=sm(1.62,2.2,t); x=lerp([x],[-k*.40],u)[0]; y=lerp([y],[ft[o][0]-.92],u)[0]; z=ank+.10*math.sin(math.pi*min(1,u))+.07*u; pit=-46*u; yaw=k*34*u
            H.ik(s+'UpLeg',s+'Leg',s+'Foot',(x,y,z),(q*.12,1,.08)); H.setg(s+'Foot',Rt.from_euler('xz',[pit,yaw],degrees=True).as_matrix()); H.setg(s+'ToeBase',Rt.from_euler('xz',[pit*.3,yaw],degrees=True).as_matrix())
        # brazo que tira: ángulo en el plano del péndulo
        T=[0,.42,.72,1.08,1.52,1.80,2.0,2.22,2.5,3.6]; A=[30,42,58,-2,-68*amp,-40*amp,8,82,128,112]; 
        from scipy.interpolate import PchipInterpolator
        an=math.radians(PchipInterpolator(T,A)(t)); sh=H.p[side+'Arm']; d=np.array([k*.03,math.sin(an),-math.cos(an)]); bend=1-sm(.4,.85,t); rb=sm(2.15,2.6,t)*.75
        chest=np.array([k*.10,H.p['Spine2'][1]+.33,H.p['Spine2'][2]+.02]); L1=np.linalg.norm(H.head[side+'ForeArm']-H.head[side+'Arm']); L2=np.linalg.norm(H.head[side+'Hand']-H.head[side+'ForeArm'])
        w=lerp(sh+d*(L1+L2)*(.985-.16*rb),chest+np.array([k*.03,-.02,-.08]),bend); H.ik(side+'Arm',side+'ForeArm',side+'Hand',w,(k*.6,-.6,-.6)); 
        if t<2.12: 
            f=human.nz(H.p[side+'Hand']-H.p[side+'ForeArm']); fd=lerp(f,[-k*.1,.8,.25],bend*.9); nd=lerp(np.cross(np.array([-k*1.,0,0]) if k>0 else np.array([-1.,0,0])*-1*-1,f)*(1 if k>0 else -1)*1.,[-k*.2,.2,1],bend*.9)
            nd=lerp(human.nz(np.cross([1,0,0],f)),[-k*.2,.2,1.],bend); H.setg(side+'Hand',orient(H,side,fd,nd)); fingers(H,g,1-.6*sm(1.99,2.12,t))
        # brazo libre
        out=sm(.55,1.3,t); shO=H.p[o+'Arm']; hold=chest+np.array([-k*.13,.03,-.02]); free=shO+human.nz(np.array([-k*.9,-.30+.1*post,-.18+.25*post]))*(L1+L2)*.95; H.ik(o+'Arm',o+'ForeArm',o+'Hand',lerp(hold,free,out),(-k*.4,-.7,-.6))
        r2=H.finger_axes(o)
        for i,fn in enumerate(('Index','Middle','Ring','Pinky')):
            dd=human.nz(H.head[o+'Hand'+fn+'3']-H.head[o+'Hand'+fn+'1']); ax=human.nz(np.cross(dd,r2))
            for j in(1,2,3): H.R[f'{o}Hand{fn}{j}']=Rt.from_rotvec(ax*.32).as_matrix()
        H.solve()
    def stand(t,arm):
        H.reset(); br=math.sin(t*math.pi); H.root=np.array([0,0,-.012]); H.solve(); H.rot('Spine1',(1,0,0),-2+1.2*br); H.rot('Neck',(1,0,0),1-1*br)
        for s,q in(('Left',-1),('Right',1)): H.ik(s+'UpLeg',s+'Leg',s+'Foot',(q*fx*1.15,0,ank),(q*.1,1,0)); H.setg(s+'Foot',Rt.from_euler('z',-q*9,degrees=True).as_matrix()); H.setg(s+'ToeBase',Rt.from_euler('z',-q*9,degrees=True).as_matrix())
        arm(t,br); relaxkeep(H)
    def relaxkeep(H):
        for s in('Left','Right'):
            n=H.finger_axes(s)
            for i,f in enumerate(('Index','Middle','Ring','Pinky')):
                d=human.nz(H.head[s+'Hand'+f+'3']-H.head[s+'Hand'+f+'1']); ax=human.nz(np.cross(d,n))
                for j in(1,2,3): H.R[f'{s}Hand{f}{j}']=Rt.from_rotvec(ax*FC[s]).as_matrix()
        H.solve()
    FC=dict(Left=.4,Right=.4); ch=lambda:H.p['Spine2']
    def a_idle(t,br):
        for s,q in(('Left',-1),('Right',1)): H.aim(s+'Arm',(q*.17,.02+.01*br,-1),s+'ForeArm'); H.aim(s+'ForeArm',(q*.02,.24,-1),s+'Hand')
    def a_cruz(t,br):
        for s,q in(('Left',-1),('Right',1)): H.ik(s+'Arm',s+'ForeArm',s+'Hand',ch()+np.array([-q*.13,.215+(.03 if q>0 else 0),-.03+.004*br+q*.02]),(q*1,-.1,-.9))
    def a_fest(t,br):
        u=math.sin(min(1,t/.35)*math.pi/2); pump=.10*math.sin(t*9)*math.exp(-t*1.1); s,q=side,k; FC[s]=1.35; H.ik(s+'Arm',s+'ForeArm',s+'Hand',lerp(H.p[s+'Arm']+[q*.1,.1,-.5],H.p[s+'Arm']+[q*.13,.20,.24+pump],u),(q*.8,-.2,-.7)); H.aim(o+'Arm',(-k*.3,-.1,-1),o+'ForeArm'); H.aim(o+'ForeArm',(-k*.1,.3,-1),o+'Hand'); H.rot('Neck',(1,0,0),8*u)
    def a_bron(t,br):
        u=sm(0,.6,t)
        for s,q in(('Left',-1),('Right',1)): H.ik(s+'Arm',s+'ForeArm',s+'Hand',lerp(H.p[s+'Arm']+[q*.1,.1,-.5],H.p['Head']+[q*.085,.03,.17],u),(q*1,.2,-.2))
        H.rot('Spine2',(1,0,0),-10*u); H.rot('Neck',(1,0,0),-14*u)
    C={}
    for cn,dur,fn in(('tiro',3.6,frame),('espera',2.,lambda t:stand(t,a_idle)),('cruzado',2.,lambda t:stand(t,a_cruz)),('festejo',2.,lambda t:stand(t,a_fest)),('bronca',2.,lambda t:stand(t,a_bron))):
        FC.update(Left=.4,Right=.4); n=int(dur*24)+1; Qs=[];Rr=[]
        for i in range(n):
            fn(i/24); Qs.append([Rt.from_matrix(H.R[b]).as_quat() for b in H.order]); Rr.append(H.root.copy())
        Qs=np.array(Qs); 
        for i in range(1,n): fl=(Qs[i]*Qs[i-1]).sum(1)<0; Qs[i][fl]*=-1
        C[cn]=dict(n=n,q=put(np.round(Qs*32767).astype('i2')),r=put(np.array(Rr,'f4')))
    OUT[name]['clips']=C; OUT[name]['mano']=side; OUT[name]['Cw']=g['Cw'].tolist(); OUT[name]['relM']=[quat(H.R[b]) for b in H.order][:1]; print('clips',name,flush=True)
if 'solo' not in sys.argv:
    person('gaston',Human(height=1.78),4,.03,dict())
    person('zurda',Human(sex='female',height=1.69),2,.05,dict(mano='Left',amp=1.12,low=1.1))
    person('inspector',Human(height=1.84,weight='minweight'),7,.02,dict(amp=.85,low=.8))
    person('aldo',Human(age='old',height=1.71,weight='maxweight'),6,.02,dict(amp=.62,low=.55))
    # ---- texturas: bolas equirrectangulares y maderas
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=4
    def bakecol(o,w,h):
        im=bpy.data.images.new('t',w,h,float_buffer=True); im.colorspace_settings.name='Non-Color'; m=o.data.materials[0]; t=m.node_tree; n=t.nodes.new('ShaderNodeTexImage'); n.image=im
        for q in t.nodes: q.select=False
        n.select=True; t.nodes.active=n; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.bake(type='EMIT'); a=np.empty(w*h*4,'f'); im.pixels.foreach_get(a); return a.reshape(h,w,4)[::-1,:,:3]
    def emitcol(mat):
        t=mat.node_tree; p=[n for n in t.nodes if n.type=='BSDF_PRINCIPLED'][0]; s_=p.inputs['Base Color']; e=t.nodes.new('ShaderNodeEmission'); 
        if s_.is_linked: t.links.new(s_.links[0].from_socket,e.inputs[0])
        else: e.inputs[0].default_value=s_.default_value
        ou=[n for n in t.nodes if n.type=='OUTPUT_MATERIAL'][0]; t.links.new(e.outputs[0],ou.inputs[0])
    import cv2
    sv=lambda a,n,q:cv2.imwrite(P+n,(np.clip(a,0,1)[...,::-1]**(1/2.2)*255+.5).astype('uint8'),[cv2.IMWRITE_WEBP_QUALITY,q])
    for k in BALLS:
        nu,nv=128,64; v=[];f=[];uv=[]
        for j in range(nv+1):
            for i in range(nu+1): th=math.pi*(j/nv-.5); ph=2*math.pi*i/nu; v.append((R*math.cos(th)*math.cos(ph),R*math.cos(th)*math.sin(ph),R*math.sin(th))); uv.append((i/nu,j/nv))
        for j in range(nv):
            for i in range(nu): a=j*(nu+1)+i; f.append((a,a+1,a+nu+2,a+nu+1))
        m=ballmat(k); emitcol(m); o=obj('b',v,f,m,True); l=o.data.uv_layers.new()
        for p in o.data.polygons:
            for li in p.loop_indices: l.data[li].uv=uv[o.data.loops[li].vertex_index]
        sv(bakecol(o,1024,512),f'bola-{k}.webp',88); print('tex',k,flush=True)
    for n,md,x,y0,y1,w,h in(('lane','lane',LW,0,19.25,1024,4096),('app','app',LW*4,-4.9,0,2048,1024),('nogal','dark',2.,0,2.4,1024,1024)):
        MATS.pop('w'+n,None); m=wood('w'+n,md,oil=False); emitcol(m); o=obj('w',[(-x/2,y0,0),(x/2,y0,0),(x/2,y1,0),(-x/2,y1,0)],[(0,1,2,3)],m); l=o.data.uv_layers.new(); [setattr(l.data[i],'uv',q) for i,q in enumerate([(0,0),(1,0),(1,1),(0,1)])]; sv(bakecol(o,w,h),f'madera-{n}.webp',82); print('madera',n,flush=True)
open(P+'mallas.bin','wb').write(bytes(BIN)); json.dump(OUT,open(P+'mallas.json','w')); print('TOTAL',len(BIN)/1e6,'MB')
