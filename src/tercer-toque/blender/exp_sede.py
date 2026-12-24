"""Exporta una sede: malla fija con luz horneada, piso, sonda de entorno y fondo panorámico."""
from exp_gente import *; from sedes2 import *
import cv2,time
def rgbe(img,f):
    m=img.max(2); e=np.ceil(np.log2(np.maximum(m,1e-8))); s=np.where(m>1e-8,2.**-e*255.,0); o=np.dstack([np.clip(img*s[...,None],0,255),np.clip(e+128,0,255)]).astype(np.uint8); cv2.imwrite(f,o[...,[2,1,0,3]])
def pix(im): a=np.empty(len(im.pixels),np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1],im.size[0],4)
def pano(w,h,out,spp,loc=(0,0,1.7)):
    s=bpy.context.scene; c=bpy.data.cameras.new('p'); c.type='PANO'
    try: c.panorama_type='EQUIRECTANGULAR'
    except Exception: c.cycles.panorama_type='EQUIRECTANGULAR'
    o=bpy.data.objects.new('p',c); s.collection.objects.link(o); s.camera=o; o.location=loc; o.rotation_euler=(np.pi/2,0,0)
    s.render.engine='CYCLES'; y=s.cycles; y.samples=spp; y.use_adaptive_sampling=True; y.adaptive_threshold=.03; y.use_denoising=True; y.max_bounces=4; y.transparent_max_bounces=16; y.sample_clamp_indirect=4; s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100; s.view_settings.view_transform='Raw'; s.render.image_settings.file_format='OPEN_EXR'; s.render.filepath='/tmp/pano.exr'; t=time.time(); bpy.ops.render.render(write_still=True); im=bpy.data.images.load('/tmp/pano.exr'); a=pix(im)[::-1,:,:3].copy(); bpy.data.images.remove(im); print('pano',out,round(time.time()-t),'s',flush=True); return a
def tomalla(objs,uvw=True):
    """junta mallas evaluadas: devuelve por cara mundo (sin compartir vértices) con id de material"""
    dg=bpy.context.evaluated_depsgraph_get(); V=[];F=[];M=[];mats=[];n=0;U=[]
    for o in objs:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world); me.calc_loop_triangles(); nt=len(me.loop_triangles)
        if not nt: continue
        co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); tv=np.empty(nt*3,np.int32); me.loop_triangles.foreach_get('vertices',tv); tl=np.empty(nt*3,np.int32); me.loop_triangles.foreach_get('loops',tl); mi=np.empty(nt,np.int32); me.loop_triangles.foreach_get('material_index',mi); 
        ul=me.uv_layers.active; uu=np.zeros((nt*3,2),np.float32)
        if ul: q=np.empty(len(me.loops)*2,np.float32); ul.data.foreach_get('uv',q); uu=q.reshape(-1,2)[tl]
        V.append(co[tv]);U.append(uu)
        ids=[]
        for m in (me.materials if len(me.materials) else [None]):
            nm=m.name if m else 'x'
            if nm not in mats: mats.append(nm)
            ids.append(mats.index(nm))
        M.append(np.array(ids)[np.clip(mi,0,len(ids)-1)]); bpy.data.meshes.remove(me)
    return np.concatenate(V).reshape(-1,3,3),np.concatenate(M),mats,np.concatenate(U).reshape(-1,3,2)
def bakeset(spp,direct=True,indirect=True,color=False,vert=False,sunoff=False,sunonly=False):
    s=bpy.context.scene; s.render.engine='CYCLES'; y=s.cycles; y.samples=spp; y.use_denoising=not vert; y.max_bounces=5; y.diffuse_bounces=4; y.sample_clamp_indirect=5; y.transparent_max_bounces=16; b=s.render.bake; b.use_pass_direct=direct; b.use_pass_indirect=indirect; b.use_pass_color=color; b.margin=6; b.target='VERTEX_COLORS' if vert else 'IMAGE_TEXTURES'
def suns(on):
    for o in bpy.context.scene.objects:
        if o.type=='LIGHT' and o.data.type=='SUN': o.hide_render=not on
def bakeimg(o,w,h,**k):
    im=bpy.data.images.new('b',w,h,float_buffer=True,alpha=False); 
    for m in o.data.materials:
        N=m.node_tree.nodes; t=N.new('ShaderNodeTexImage'); t.image=im; N.active=t
        for q in N: q.select=(q==t)
    bakeset(**k); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; t=time.time(); bpy.ops.object.bake(type='DIFFUSE'); a=pix(im)[::-1,:,:3].copy(); print('horneado',o.name,w,h,round(time.time()-t),'s',flush=True)
    try: a=cv2.ximgproc.createGuidedFilter(np.float32(a),4,1e-4).filter(np.float32(a)) if 0 else a
    except Exception: pass
    return a
def salva_lm(a,f,scale):
    a=np.nan_to_num(np.float32(a)); md=cv2.medianBlur(a,5); a=np.where((a>md*1.18+.004*scale)|(a<md*.8),md,a); a=cv2.GaussianBlur(a,(0,0),1.2) if 'lmf' in f else a; q=np.sqrt(np.clip(a/scale,0,1)); q=cv2.fastNlMeansDenoisingColored((q[...,::-1]*255).astype(np.uint8),None,3,3,5,11); cv2.imwrite(f,q,[cv2.IMWRITE_WEBP_QUALITY,90])
SOLO='solo' in sys.argv; SIGUE='sigue' in sys.argv
CLASE=[('pbrbrick_wall',1),('pbrpainted_plaster',2),('pbrweathered_brown',3),('pbrbrown_planks',3),('pbrcorrugated',4),('pbrconcrete',5),('pbrpainted_concrete',5),('grada',5)]
def sede(name,build,floor,fr,sp_=dict(lm=(1024,1536),wall=2048),panoloc=None,panobj=None,sunny=False,skipmat=()):
    reset(); build(); bpy.context.view_layer.update(); s=bpy.context.scene; info=dict(name=name)
    allm=[o for o in s.objects if o.type in('MESH','CURVE')]
    def mn(o): return [m.name for m in o.data.materials if m] or ['x']
    fl=[o for o in allm if mn(o)[0].startswith('piso_')]; aire=[o for o in allm if mn(o)[0].startswith(('haz','niebla')) or o.name.startswith(('haz','niebla'))]; 
    for o in aire: o.hide_render=True
    img=[o for o in allm if mn(o)[0].startswith('img')]; vid=[o for o in allm if mn(o)[0]=='vid']; sk=[o for o in allm if mn(o)[0].startswith(tuple(skipmat))] if skipmat else []
    rest=[o for o in allm if o not in fl and o not in aire and o not in img and o not in vid and o not in sk]
    pfar=panobj(rest) if panobj else []; rest=[o for o in rest if o not in pfar]
    cl=lambda n:next((c for p,c in CLASE if n.startswith(p)),0)
    if SOLO:
        import gzip as gz_; raw=gz_.decompress(open(OUT+f's_{name}.bin.gz','rb').read()); hn=struct.unpack('<I',raw[:4])[0]; hd=json.loads(raw[4:4+hn]); old={k:np.frombuffer(raw,dtype=t,count=c,offset=4+hn+o_) for k,(o_,c,t) in hd['b'].items()}
    # sonda
    s.render.film_transparent=False
    if not SOLO and not SIGUE: e=pano(512,256,'env',48,(0,-3,1.8)); rgbe(e,OUT+f'env_{name}.png')
    if SIGUE and panobj: info['fondo']=6.0
    if pfar is not None and panobj and not SOLO and not SIGUE:
        hid=[o for o in s.objects if o.type in('MESH','CURVE','CURVES') and o not in pfar and o not in aire]; 
        for o in hid: o.hide_render=True
        p=pano(4096,2048,'fondo',20,panoloc or (0,0,1.8)); 
        for o in hid: o.hide_render=False
        sc=6.0; q=np.sqrt(np.clip(p/sc,0,1)); info['fondo']=sc; cv2.imwrite(OUT+f'fondo_{name}.webp',(q[...,::-1]*255).astype(np.uint8)[:1240],[cv2.IMWRITE_WEBP_QUALITY,88])
    # malla fija
    Vt,Mi,mats,Uv=tomalla(rest); cls=np.array([cl(n) for n in mats])[Mi]
    col=[];emi=[]
    for n in mats:
        m=bpy.data.materials[n]; b=m.node_tree.nodes.get('Principled BSDF'); c=np.array(b.inputs['Base Color'].default_value[:3]) if b else np.ones(3); col.append(c); emi.append(np.array(b.inputs['Emission Color'].default_value[:3])*b.inputs['Emission Strength'].default_value if b else np.zeros(3))
    col=np.array(col)[Mi];emi=np.array(emi)[Mi]
    n=np.cross(Vt[:,1]-Vt[:,0],Vt[:,2]-Vt[:,0]); ar=np.linalg.norm(n,axis=1)/2; n/=ar[:,None]*2+1e-12
    # orienta hacia afuera las piezas chicas cerradas
    from scipy.sparse.csgraph import connected_components
    P=Vt.reshape(-1,3); _,vi=np.unique(P.round(4),axis=0,return_inverse=True); vi=vi.ravel().reshape(-1,3); nv=vi.max()+1; G_=sp.coo_matrix((np.ones(len(vi)*2),(np.r_[vi[:,0],vi[:,1]],np.r_[vi[:,1],vi[:,2]])),(nv,nv)); _,lab=connected_components(G_,directed=False); lt=lab[vi[:,0]]; ct=np.zeros((lab.max()+1,3)); cn=np.zeros(lab.max()+1); np.add.at(ct,lab,np.array([P[i] for i in np.unique(vi.ravel(),return_index=True)[1]])); np.add.at(cn,lab,1); ct/=cn[:,None]
    big=(cls>0)&(ar>.6)&(cls!=3); fl_=(((Vt.mean(1)-ct[lt])*n).sum(1)<-1e-6)&~big; Vt[fl_]=Vt[fl_][:,::-1]; n[fl_]*=-1; Uv[fl_]=Uv[fl_][:,::-1]
    big=(cls>0)&(ar>.6)&(cls!=3); ismall=~big
    for o in rest: o.hide_render=False
    def tri(name,sel,shared=False):
        P=Vt[sel].reshape(-1,3); return mesh(name,P,np.arange(len(P)).reshape(-1,3),None,False)
    bufs={}
    # mantiene los originales (rebotes de color) y hornea sobre copias apenas despegadas
    def bk(sel,nm):
        P=(Vt[sel]+n[sel][:,None]*.0015).reshape(-1,3); o=mesh(nm,P,np.arange(len(P)).reshape(-1,3),mat('hornobl',(.45,.40,.34),.9),False); o.visible_shadow=False; o.visible_diffuse=False; o.visible_glossy=False; return o
    if big.any() and not SOLO:
        o=bk(big,'paredes'); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; o.data.uv_layers.new(name='lm'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0001); bpy.ops.uv.smart_project(angle_limit=60*RAD,island_margin=.003); bpy.ops.object.mode_set(mode='OBJECT')
        me=o.data; me.calc_loop_triangles(); nt=len(me.loop_triangles); tv=np.empty(nt*3,np.int32); me.loop_triangles.foreach_get('vertices',tv); tl=np.empty(nt*3,np.int32); me.loop_triangles.foreach_get('loops',tl); co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); uvl=np.empty(len(me.loops)*2,np.float32); me.uv_layers.active.data.foreach_get('uv',uvl); L=uvl.reshape(-1,2)[tl]; PV=co[tv]; TN=np.cross(PV[1::3]-PV[0::3],PV[2::3]-PV[0::3]); TN/=np.linalg.norm(TN,axis=1,keepdims=True)+1e-12
        from scipy.spatial import cKDTree
        tr=cKDTree(Vt[big].mean(1)); near=tr.query(PV.reshape(-1,3,3).mean(1))[1]; c2=cls[big][near]
        W=sp_['wall']; a=bakeimg(o,W,W,spp=sp_.get('spp',48),direct=True,indirect=True); sc=float(np.percentile(a,99.7)); info['wall']=sc; salva_lm(a,OUT+f'lmw_{name}.webp',sc); o.hide_render=True
        bufs.update(bp=PV.astype(np.float32).ravel(),bn=np.repeat(np.round(TN*127).astype(np.int8),3,0).ravel(),bu=np.round(np.clip(L,0,1)*65535).astype(np.uint16).ravel(),bc=np.repeat(c2,3).astype(np.uint8)); info['big']=len(PV)//3
    if ismall.any():
        o=bk(ismall,'chico'); ca=o.data.color_attributes.new('horno','FLOAT_COLOR','POINT'); o.data.color_attributes.active_color=ca; bakeset(sp_.get('vspp',96),vert=True); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; t=time.time(); bpy.ops.object.bake(type='DIFFUSE',target='VERTEX_COLORS'); a=np.empty(len(o.data.vertices)*4,np.float32); ca.data.foreach_get('color',a); a=a.reshape(-1,4)[:,:3]; 
        abi=np.bincount(lab)[lt[ismall]]<=4
        if abi.any():
            P2=(Vt[ismall][abi][:,::-1]-n[ismall][abi][:,None]*.0015).reshape(-1,3); o2=mesh('chico2',P2,np.arange(len(P2)).reshape(-1,3),mat('hornobl',(.45,.40,.34),.9),False); o2.visible_shadow=False;o2.visible_diffuse=False;o2.visible_glossy=False; c2_=o2.data.color_attributes.new('horno','FLOAT_COLOR','POINT'); o2.data.color_attributes.active_color=c2_; bpy.ops.object.select_all(action='DESELECT'); o2.select_set(True); bpy.context.view_layer.objects.active=o2; bpy.ops.object.bake(type='DIFFUSE',target='VERTEX_COLORS'); b2=np.empty(len(P2)*4,np.float32); c2_.data.foreach_get('color',b2); b2=b2.reshape(-1,3,4)[:,::-1,:3]; a3=a.reshape(-1,3,3).copy(); a3[abi]=np.maximum(a3[abi],b2)*.85; a=a3.reshape(-1,3); o2.hide_render=True
        a=np.maximum(a,.09); print('vértices',len(a),round(time.time()-t),'s',a.mean(),flush=True); o.hide_render=True
        # funde brillo ruidoso: promedio por cara y vecinos coplanares
        sel=ismall; final=a*np.repeat(np.where(cls[sel][:,None]==3,1.,col[sel]),3,0)+np.repeat(emi[sel],3,0); sc=3.0
        q=np.round(np.sqrt(np.clip(final/sc,0,1))*255).astype(np.uint8); info['small']=sc; bufs.update(sp=Vt[sel].astype(np.float32).ravel(),sn=np.repeat(np.round(n[sel]*127).astype(np.int8),3,0).ravel(),sc=q.ravel(),sk=np.repeat(cls[sel],3).astype(np.uint8)); info['tri_s']=int(sel.sum())
    if SOLO:
        old.update(bufs); m_=hd['meta']; m_['small']=info['small']; pack('s_'+name,m_,old); return
    # imágenes (carteles)
    info['img']=[]
    for o in img:
        me=o.data; info['img'].append(dict(m=mn(o)[0],p=[[round(float(x),3) for x in (o.matrix_world@v.co)] for v in me.vertices],uv=[[round(float(x),3) for x in l.uv] for l in me.uv_layers.active.data]))
    if vid:
        Vg,_,_,_=tomalla(vid); bufs['gp']=Vg.astype(np.float32).ravel()
    # piso
    x0,y0,x1,y1=fr; o=quad([[x0,y0,.004],[x1,y0,.004],[x1,y1,.004],[x0,y1,.004]],mat('hornopiso',floor,.9),name='suelo'); o.visible_diffuse=False;o.visible_shadow=False
    w,h_=sp_['lm']
    if sunny:
        a=bakeimg(o,w,h_,spp=64,direct=False,indirect=True); suns(False); b=bakeimg(o,w,h_,spp=48,direct=True,indirect=False); suns(True); a=a+b
    else: a=bakeimg(o,w,h_,spp=64,direct=True,indirect=True)
    sc=float(np.percentile(a,99.8)); info['floor']=sc; salva_lm(a,OUT+f'lmf_{name}.webp',sc); info['fr']=fr
    pack('s_'+name,info,bufs)
if __name__=='__main__':
    q=sys.argv[1]
    import sedes,sedes2
    # la red va aparte, animada en el juego
    sedes2.net=lambda *a,**k:None
    if q=='galpon': sede('galpon',lambda:galpon(people=False,mist=0,haz=0),(.30,.18,.09),(-11,-17,11,17),sunny=True)
    if q=='terraza': 
        far=lambda R:[o for o in R if (np.linalg.norm(np.array(o.matrix_world.translation)[:2])>20 and [m.name for m in o.data.materials][0]!='tubo') or [m.name for m in o.data.materials if m][0].startswith(('ciudad','tanq','pbrpainted_concrete'))]
        sede('terraza',lambda:terraza(people=False),(.2,.07,.05),(-9.5,-14.5,9.5,14.5),dict(lm=(768,1152),wall=512),panobj=far,panoloc=(0,0,2.0),skipmat=('foquito','cable','alambre'))
    if q=='estadio': sede('estadio',lambda:estadio(people=False),(.10,.04,.07),(-8.5,-14,8.5,14),dict(lm=(768,1280),wall=1024,vspp=48),skipmat=('oscuro',))
    if q=='publico':
        reset(); L_=crowdlib(); 
        for i,me in enumerate(L_):
            o=bpy.data.objects.new('p',me.copy()); bpy.context.scene.collection.objects.link(o); d=o.modifiers.new('d','DECIMATE'); nt=sum(len(p.vertices)-2 for p in me.polygons); d.ratio=720/nt; dg=bpy.context.evaluated_depsgraph_get(); dg.update(); m2=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); m2.calc_loop_triangles(); co=np.empty(len(m2.vertices)*3,np.float32); m2.vertices.foreach_get('co',co); co=co.reshape(-1,3); T=np.empty(len(m2.loop_triangles)*3,np.int32); m2.loop_triangles.foreach_get('vertices',T); mi=np.empty(len(m2.loop_triangles),np.int32); m2.loop_triangles.foreach_get('material_index',mi); al=np.zeros(len(co),np.float32); m2.attributes['alto'].data.foreach_get('value',al); nms=me['mats'].split(','); md={'piel':0,'ropa':1,'pant':2,'zap':3}; vm=np.zeros(len(co),np.uint8); vm[T]=np.repeat([md[nms[k]] for k in mi],3); vm[(al>.5)&(vm==0)]=4
            nr=np.empty(len(co)*3,np.float32); m2.vertices.foreach_get('normal',nr); lo,hi=co.min(0),co.max(0); pack(f'p_{i}',dict(lo=lo.tolist(),hi=hi.tolist(),tris=len(T)//3,tone=me['tone']),dict(p=np.round((co-lo)/(hi-lo)*65535).astype(np.uint16).ravel(),n=np.round(nr*127).astype(np.int8),i=T.astype(np.uint16),m=vm))
    if q=='playa':
        reset(); playa(people=False); s=bpy.context.scene; bpy.context.view_layer.update()
        ar=[o for o in s.objects if o.name.startswith('arena')][0]; co=np.empty(len(ar.data.vertices)*3); ar.data.vertices.foreach_get('co',co); co=co.reshape(-1,3); n=420; Z=co[:,2].reshape(n,n); ax=co[:,0].reshape(n,n)[:,0]
        from scipy.interpolate import RegularGridInterpolator as RG_; g=np.linspace(-20,20,321); X,Y=np.meshgrid(g,g,indexing='ij'); H_=RG_((ax,ax),Z)(np.c_[X.ravel(),Y.ravel()]).reshape(321,321); lo,hi=H_.min(),H_.max(); pack('s_playa',dict(name='playa',h=[float(lo),float(hi),321,-20,20],fondo=6.0),dict(h=np.round((H_-lo)/(hi-lo)*65535).astype(np.uint16).ravel()))
        for o in s.objects:
            if any(o.name.startswith(k) for k in('red','faja','lat','cil','t','caja','vigas')) and o.type in('MESH','CURVE') and np.linalg.norm(np.array(o.matrix_world@mathutils.Vector(o.bound_box[0]))[:2])<16 : o.hide_render=True
        rgbe(pano(512,256,'env',48,(0,-3,1.8)),OUT+'env_playa.png'); p=pano(4096,2048,'fondo',24,(0,0,1.8)); q_=np.sqrt(np.clip(p/6.,0,1)); cv2.imwrite(OUT+'fondo_playa.webp',(q_[...,::-1]*255).astype(np.uint8)[:1500],[cv2.IMWRITE_WEBP_QUALITY,88])
