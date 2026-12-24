"""Vestuario, pelo, calzado y armado del jugador en Blender."""
import bpy, numpy as np, os, hashlib, json, pickle
from gente import *
C='/home/claude/work/tt/cache/'; T='/home/claude/work/tt/tex/'
# ---------- util malla
def mesh(name,v,f,mat=None,smooth_=True,uv=None,attrs=None,col=None):
    me=bpy.data.meshes.new(name); me.from_pydata(np.asarray(v).tolist(),[],[list(map(int,q)) for q in f]); me.update()
    if smooth_: me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool))
    if uv is not None:
        u=me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv',np.asarray(uv,np.float32).ravel())
    for k,a in (attrs or {}).items():
        a=np.asarray(a,np.float32)
        t='FLOAT' if a.ndim==1 else 'FLOAT_VECTOR'; at=me.attributes.new(k,t,'POINT'); at.data.foreach_set('value' if a.ndim==1 else 'vector',a.ravel())
    ob=bpy.data.objects.new(name,me); (col or bpy.context.scene.collection).objects.link(ob)
    if mat: me.materials.append(mat)
    return ob
def compact(F):
    u,inv=np.unique(F,return_inverse=True); return u,inv.reshape(F.shape)
def subdiv(v,F,ex):
    """subdivisión lineal de quads; ex: lista de arreglos por vértice"""
    E_=np.concatenate([F[:,[k,(k+1)%4]] for k in range(4)]); Es=np.sort(E_,1); u,inv=np.unique(Es,axis=0,return_inverse=True); inv=inv.ravel()
    n=len(v);m=len(F);e=inv.reshape(4,m)+n; c=np.arange(m)+n+len(u)
    up=lambda a: np.concatenate([a,(a[u[:,0]]+a[u[:,1]])/2,a[F].mean(1)])
    NF=np.concatenate([np.stack([F[:,k],e[k],c,e[(k+3)%4]],1) for k in range(4)])
    return up(v),NF,[up(a) for a in ex]
def sublap(n,F):
    e=np.concatenate([F[:,[k,(k+1)%4]] for k in range(4)]); s=np.sort(e,1); u,ct=np.unique(s,axis=0,return_counts=True)
    b=u[ct==1]; isb=np.zeros(n,bool); isb[b.ravel()]=1
    keep=u[(~isb[u[:,0]])|(~isb[u[:,1]])]
    # vértices de borde solo miran a otros del borde
    r=np.r_[u[:,0],u[:,1]];c=np.r_[u[:,1],u[:,0]]; ok=(~isb[r]); 
    r2=np.r_[b[:,0],b[:,1]];c2=np.r_[b[:,1],b[:,0]]
    A=sp.coo_matrix((np.ones(ok.sum()+len(r2)),(np.r_[r[ok],r2],np.r_[c[ok],c2])),(n,n)).tocsr()
    d=np.maximum(np.asarray(A.sum(1)).ravel(),1); return sp.diags(1/d)@A,isb
# ---------- materiales
def nodes(m):
    m.use_nodes=True; return m.node_tree.nodes,m.node_tree.links
MAT={}
def mat(name,rgb,rough=.5,spec=.5,metal=0,sss=0,coat=0,emit=0,bump=None,sheen=0):
    if name in MAT: return MAT[name]
    m=bpy.data.materials.new(name); N,K=nodes(m); b=N['Principled BSDF']
    b.inputs['Base Color'].default_value=(*rgb,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    b.inputs['Specular IOR Level'].default_value=spec; b.inputs['Coat Weight'].default_value=coat; b.inputs['Sheen Weight'].default_value=sheen
    if emit: b.inputs['Emission Color'].default_value=(*rgb,1); b.inputs['Emission Strength'].default_value=emit
    if bump:
        t=N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=bump[0]; t.inputs['Detail'].default_value=4; c=N.new('ShaderNodeTexCoord'); K.new(c.outputs['Object'],t.inputs['Vector'])
        q=N.new('ShaderNodeBump'); q.inputs['Strength'].default_value=bump[1]; q.inputs['Distance'].default_value=bump[2]; K.new(t.outputs['Fac'],q.inputs['Height']); K.new(q.outputs[0],b.inputs['Normal'])
    MAT[name]=m; return m
SK={'clara':(.62,.36,.25),'media':(.50,.27,.17),'oliva':(.40,.215,.125),'morena':(.25,.125,.07),'oscura':(.105,.05,.03)}
def skinmat(tone,sweat=.25,hc=(.02,.015,.01)):
    k=f'piel_{tone}_{sweat}_{hc}'
    if k in MAT: return MAT[k]
    m=bpy.data.materials.new(k);N,K=nodes(m);b=N['Principled BSDF']; c=np.array(SK[tone])
    at=N.new('ShaderNodeAttribute');at.attribute_name='rojo'; al=N.new('ShaderNodeAttribute');al.attribute_name='labio'; rs=N.new('ShaderNodeAttribute');rs.attribute_name='rest'
    n1=N.new('ShaderNodeTexNoise');n1.inputs['Scale'].default_value=14;n1.inputs['Detail'].default_value=6;K.new(rs.outputs['Vector'],n1.inputs['Vector'])
    r=N.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.32;r.color_ramp.elements[1].position=.7
    r.color_ramp.elements[0].color=(*(c*[.80,.72,.70]),1);r.color_ramp.elements[1].color=(*np.minimum(1,c*[1.10,1.10,1.08]),1);K.new(n1.outputs['Fac'],r.inputs['Fac'])
    x=N.new('ShaderNodeMix');x.data_type='RGBA';K.new(at.outputs['Fac'],x.inputs[0]);K.new(r.outputs[0],x.inputs[6]);x.inputs[7].default_value=(*(c*[1.02,.55,.50]),1)
    y=N.new('ShaderNodeMix');y.data_type='RGBA';K.new(al.outputs['Fac'],y.inputs[0]);K.new(x.outputs[2],y.inputs[6]);y.inputs[7].default_value=(*(c*[.86,.42,.42]),1)
    pa=N.new('ShaderNodeAttribute');pa.attribute_name='pelo';w=N.new('ShaderNodeMix');w.data_type='RGBA';K.new(pa.outputs['Fac'],w.inputs[0]);K.new(y.outputs[2],w.inputs[6]);w.inputs[7].default_value=(*(np.array(hc)*.8),1);K.new(w.outputs[2],b.inputs['Base Color'])
    b.inputs['Subsurface Weight'].default_value=.22;b.inputs['Subsurface Radius'].default_value=(1,.35,.18);b.inputs['Subsurface Scale'].default_value=.008
    n3=N.new('ShaderNodeTexNoise');n3.inputs['Scale'].default_value=9;K.new(rs.outputs['Vector'],n3.inputs['Vector'])
    mr=N.new('ShaderNodeMapRange');mr.inputs[1].default_value=.3;mr.inputs[2].default_value=.7;mr.inputs[3].default_value=.42-sweat*.3;mr.inputs[4].default_value=.60-sweat*.25;K.new(n3.outputs['Fac'],mr.inputs[0]);K.new(mr.outputs[0],b.inputs['Roughness'])
    b.inputs['Specular IOR Level'].default_value=.45
    v=N.new('ShaderNodeTexVoronoi');v.inputs['Scale'].default_value=900;K.new(rs.outputs['Vector'],v.inputs['Vector'])
    n2=N.new('ShaderNodeTexNoise');n2.inputs['Scale'].default_value=160;n2.inputs['Detail'].default_value=5;K.new(rs.outputs['Vector'],n2.inputs['Vector'])
    ad=N.new('ShaderNodeMath');ad.operation='MULTIPLY_ADD';ad.inputs[1].default_value=.45;K.new(v.outputs['Distance'],ad.inputs[0]);K.new(n2.outputs['Fac'],ad.inputs[2])
    q=N.new('ShaderNodeBump');q.inputs['Strength'].default_value=.28;q.inputs['Distance'].default_value=.0009;K.new(ad.outputs[0],q.inputs['Height']);n5=N.new('ShaderNodeTexNoise');n5.inputs['Scale'].default_value=17;n5.inputs['Detail'].default_value=3;K.new(rs.outputs['Vector'],n5.inputs['Vector']);q5=N.new('ShaderNodeBump');q5.inputs['Strength'].default_value=.35;q5.inputs['Distance'].default_value=.007;K.new(n5.outputs['Fac'],q5.inputs['Height']);K.new(q.outputs[0],q5.inputs['Normal']);K.new(q5.outputs[0],b.inputs['Normal'])
    MAT[k]=m;return m
def kitmat(img,rough=.62):
    """tela técnica con diseño frente/espalda por coordenadas de reposo"""
    k='tela_'+os.path.basename(img)
    if k in MAT: return MAT[k]
    m=bpy.data.materials.new(k);N,K=nodes(m);b=N['Principled BSDF'];uv=N.new('ShaderNodeAttribute');uv.attribute_name='dis'
    im=N.new('ShaderNodeTexImage');im.image=bpy.data.images.load(img,check_existing=True);im.extension='EXTEND';K.new(uv.outputs['Vector'],im.inputs['Vector']);K.new(im.outputs[0],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=rough;b.inputs['Sheen Weight'].default_value=.12;b.inputs['Specular IOR Level'].default_value=.35
    rs=N.new('ShaderNodeAttribute');rs.attribute_name='rest'
    v=N.new('ShaderNodeTexVoronoi');v.inputs['Scale'].default_value=420;v.inputs['Randomness'].default_value=.12;K.new(rs.outputs['Vector'],v.inputs['Vector'])
    q=N.new('ShaderNodeBump');q.inputs['Strength'].default_value=.35;q.inputs['Distance'].default_value=.0008;K.new(v.outputs['Distance'],q.inputs['Height'])
    n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=22;n.inputs['Detail'].default_value=3;K.new(rs.outputs['Vector'],n.inputs['Vector'])
    q2=N.new('ShaderNodeBump');q2.inputs['Strength'].default_value=.35;q2.inputs['Distance'].default_value=.006;K.new(n.outputs['Fac'],q2.inputs['Height']);K.new(q.outputs[0],q2.inputs['Normal']);K.new(q2.outputs[0],b.inputs['Normal'])
    MAT[k]=m;return m
def hairmat(rgb):
    k='pelo'+str(rgb)
    if k in MAT: return MAT[k]
    m=bpy.data.materials.new(k);N,K=nodes(m);N.remove(N['Principled BSDF']);h=N.new('ShaderNodeBsdfHairPrincipled');h.model='CHIANG' if hasattr(h,'model') else h.model
    h.parametrization='COLOR';h.inputs['Color'].default_value=(*rgb,1);h.inputs['Roughness'].default_value=.32;h.inputs['Radial Roughness'].default_value=.45;h.inputs['Random Roughness'].default_value=.3
    try: h.inputs['Random Color'].default_value=.25
    except Exception: pass
    K.new(h.outputs[0],N['Material Output'].inputs[0]);MAT[k]=m;return m
def eyemat():
    if 'ojo' in MAT: return MAT['ojo']
    m=bpy.data.materials.new('ojo');N,K=nodes(m);b=N['Principled BSDF'];im=N.new('ShaderNodeTexImage');im.image=bpy.data.images.load(D+'eyes/materials/brown_eye.png');im.image.alpha_mode='CHANNEL_PACKED';K.new(im.outputs[0],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=.12;g=N.new('ShaderNodeBsdfGlossy');g.inputs['Roughness'].default_value=.02;t=N.new('ShaderNodeBsdfTransparent');fr=N.new('ShaderNodeFresnel');fr.inputs[0].default_value=1.38;x=N.new('ShaderNodeMixShader');K.new(fr.outputs[0],x.inputs[0]);K.new(t.outputs[0],x.inputs[1]);K.new(g.outputs[0],x.inputs[2])
    y=N.new('ShaderNodeMixShader');K.new(im.outputs[1],y.inputs[0]);K.new(x.outputs[0],y.inputs[1]);K.new(b.outputs[0],y.inputs[2]);K.new(y.outputs[0],N['Material Output'].inputs[0]);MAT['ojo']=m;return m
@lru_cache(None)
def eyes_src():
    V=[];VT=[];F=[];FT=[]
    for l in open(D+'eyes/high-poly/high-poly.obj'):
        p=l.split()
        if not p: continue
        if p[0]=='v':V.append([float(x) for x in p[1:4]])
        elif p[0]=='vt':VT.append([float(x) for x in p[1:3]])
        elif p[0]=='f':
            a=[q.split('/') for q in p[1:]];F.append([int(q[0])-1 for q in a]);FT.append([int(q[1])-1 for q in a])
    R=[];on=False
    for l in open(D+'eyes/high-poly/high-poly.mhclo'):
        p=l.split()
        if p[:1]==['verts']: on=True;continue
        if on and len(p)>=6: 
            try:R.append([float(x) for x in p[:9]])
            except ValueError: break
        elif on and len(p)==1 and p[0].isdigit(): R.append([float(p[0])]*3+[1,0,0,0,0,0])
    return np.array(V),np.array(VT),F,FT,np.array(R)
def eyes(v):
    V,VT,F,FT,R=eyes_src(); i=R[:,:3].astype(int); w=R[:,3:6]
    sc=[abs(v[a]-v[b]).max()/s for a,b,s in ((5399,11998,1.6482),(962,5320,2.2795),(791,881,2.7213))]
    off=R[:,6:9]; o=np.stack([off[:,0]*sc[0],-off[:,2]*sc[2],off[:,1]*sc[1]],1)
    p=(v[i]*w[:,:,None]).sum(1)+o
    uv=np.array([VT[j] for f in FT for j in f]); return p,F,uv
# ---------- prendas
def cut(v,sel,thr=4):
    F=base()[1][base()[3]=='body']; return F[sel[F].sum(1)>=thr]
def garment(v,d,off,loose,sm=8,sub=1,hem=None):
    """d: campo escalar por vértice (positivo adentro). El borde se corta sobre d=0. hem=(z,largo,anillos): faldón"""
    FB=base()[1][base()[3]=='body']; F=FB[(d[FB].max(1)>0)&(d[FB].min(1)>-.12)]
    N=vnormals(v,FB); W0=rig()[3].copy(); p0=v.copy()
    acc=np.zeros((len(v),3));cn=np.zeros(len(v))
    for i in range(4):
        for j in (1,3,2):
            b=F[:,i];a_=F[:,(i+j)%4]; m=(d[b]<=0)&(d[a_]>0); b,a_=b[m],a_[m]; t=(d[a_]/(d[a_]-d[b]+1e-9))[:,None]; w=1. if j!=2 else .05
            np.add.at(acc,b,w*(v[a_]*(1-t)+v[b]*t)); np.add.at(cn,b,w)
    m=cn>0; p0[m]=acc[m]/cn[m][:,None]
    u,f=compact(F); W=W0[u]; q=p0[u]+N[u]*off
    # elimina quads degenerados
    M,isb=sublap(len(q),f); keep=q.copy(); r0=v[u]
    qq=smooth(q,sm,M,.5); q=np.where(isb[:,None],.5*q+.5*smooth(q,3,M,.5),qq)
    n=vnormals(q,f); l=loose(p0[u]) if callable(loose) else loose
    q=q+n*(np.asarray(l).reshape(-1,1) if np.ndim(l) else l)
    if hem:
        zc,ln,k=hem; e=np.concatenate([f[:,[i,(i+1)%4]] for i in range(4)]); es=np.sort(e,1); uu,inv,ct=np.unique(es,axis=0,return_inverse=True,return_counts=True); be=e[(ct[inv.ravel()]==1)]
        be=be[(p0[u][be][:,:,2]<zc+.02).all(1)]; bv=np.unique(be); idx={x:i for i,x in enumerate(bv)}; c=q[bv].mean(0); root=rig()[1]['root']; prev=bv; zmin=q[bv,2].copy()
        for r in range(1,k+1):
            o=(q[bv]-c)*[1,1,0]; o/=np.linalg.norm(o,axis=1,keepdims=True)+1e-9
            nw=q[bv]+o*(.010*r/k+.004)-np.array([0,0,1.])*(ln*r/k); new=np.arange(len(bv))+len(q)+0
            q=np.concatenate([q,nw]); WW=W[bv]*(1-.35*r/k); WW[:,root]+=.35*r/k; W=np.concatenate([W,WW])
            f=np.concatenate([f,np.array([[prev[idx[b_]],prev[idx[a_]],new[idx[a_]],new[idx[b_]]] for a_,b_ in be])]); prev=new
    for _ in range(sub): q,f,(W,)=subdiv(q,f,[W])
    M,isb=sublap(len(q),f); q=smooth(q,3,M,.45)
    return q,f,W
def seg(v,a,b): # parámetro a lo largo de un hueso
    d=b-a; return ((v-a)@d)/(d@d)
def cloth(q,f,W,v,Rg,H,h,tag,pins,air=0,frames=20,settle=9,stiff=6,gap=.005):
    """simulación de tela real de Blender desde reposo a la pose, con colisión contra el cuerpo"""
    key=hashlib.md5(pickle.dumps((q.round(4),W.shape,Rg.round(3),H.round(3),tag,air,frames,settle,stiff,gap))).hexdigest(); fn=C+key+'.npy'
    if os.path.exists(fn): return np.load(fn)
    FB=base()[1][base()[3]=='body']; nm_=rig()[0]; ex=[i for i,n in enumerate(nm_) if n.startswith(('finger','metac','wrist','lowerarm02','toe','foot','lowerleg','head','jaw','or','lev','ocul','ris','temp','spec','ton','eye','neck03'))]
    FB=FB[rig()[3][:,ex].sum(1)[FB].max(1)<.5]; ub,fb=compact(FB)
    sc0=bpy.context.window.scene if bpy.context.window else bpy.context.scene
    sc=bpy.data.scenes.new('sim'); 
    KF=5
    def mk(vr,fc,Wk,name,full):
        me=bpy.data.meshes.new(name);me.from_pydata(vr.tolist(),[],fc.tolist());o=bpy.data.objects.new(name,me);sc.collection.objects.link(o)
        return o
    body_=mk(v[ub],fb,None,'cu',1); body_.shape_key_add(name='b')
    names,ix,par,_,r=rig(); keys=[]
    H0=H.copy()
    for k in range(1,KF+1):
        t=k/KF; e=t*t*(3-2*t); R_,K_=poseblend(v,Rg,h,e,H); vp=deform(v,R_,K_,h) if k==KF else skin(v,R_,K_,h)[0]
        sk=body_.shape_key_add(name=f'k{k}'); sk.data.foreach_set('co',vp[ub].astype(np.float32).ravel()); keys.append(sk)
    for k,sk in enumerate(keys,1):
        for kk in range(0,KF+1):
            sk.value=1. if kk==k else 0.; sk.keyframe_insert('value',frame=1+kk*frames/KF)
    for fc in _fcurves(body_.data.shape_keys):
        for kp in fc.keyframe_points: kp.interpolation='LINEAR'
    cm=body_.modifiers.new('c','COLLISION'); body_.collision.thickness_outer=gap; body_.collision.cloth_friction=8
    g=mk(q,f,None,'pr',1); g.shape_key_add(name='b')
    vg=g.vertex_groups.new(name='pin')
    for i in np.nonzero(pins>0)[0]: vg.add([int(i)],float(pins[i]),'REPLACE')
    # los fijos siguen al cuerpo por claves
    gk=[]
    for k in range(1,KF+1):
        t=k/KF; e=t*t*(3-2*t); R_,K_=poseblend(v,Rg,h,e,H); vp,_=skin(q,R_,K_,h,W); sk=g.shape_key_add(name=f'k{k}'); sk.data.foreach_set('co',vp.astype(np.float32).ravel()); gk.append(sk)
    for k,sk in enumerate(gk,1):
        for kk in range(0,KF+1): sk.value=1. if kk==k else 0.; sk.keyframe_insert('value',frame=1+kk*frames/KF)
    for fc in _fcurves(g.data.shape_keys):
        for kp in fc.keyframe_points: kp.interpolation='LINEAR'
    m=g.modifiers.new('cl','CLOTH'); s=m.settings; s.quality=6; s.mass=.18; s.tension_stiffness=stiff*3; s.compression_stiffness=stiff*3; s.shear_stiffness=stiff; s.bending_stiffness=.06; s.air_damping=1.4
    s.vertex_group_mass='pin'; s.pin_stiffness=1; m.collision_settings.distance_min=.003; m.collision_settings.collision_quality=2; m.collision_settings.use_self_collision=False
    s.effector_weights.gravity=1-air
    m.point_cache.frame_start=1; m.point_cache.frame_end=frames+settle+1
    sc.frame_start=1; sc.frame_end=frames+settle+1; vl=sc.view_layers[0]
    out=None
    for fr in range(1,frames+settle+2): sc.frame_set(fr)
    dg=vl.depsgraph; dg.update(); eo=g.evaluated_get(dg); n=len(eo.data.vertices); a=np.empty(n*3,np.float32); eo.data.vertices.foreach_get('co',a); a=a.reshape(-1,3)
    for o in (body_,g): 
        me=o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    bpy.data.scenes.remove(sc)
    ref,_=skin(q,Rg,H,h,W); bad=~np.isfinite(a).all(1)|(np.linalg.norm(a-ref,axis=1)>.35)
    if bad.mean()>.02: print('TELA inestable',tag,bad.mean()); a=ref
    else: a[bad]=ref[bad]
    np.save(fn,a); return a
def _fcurves(idb):
    act=idb.animation_data.action
    if hasattr(act,'fcurves'):
        return act.fcurves
    out=[]
    for la in act.layers:
        for st in la.strips:
            for cb in st.channelbags: out+=list(cb.fcurves)
    return out
