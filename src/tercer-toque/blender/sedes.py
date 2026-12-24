from jugador import *
from ph import tex,hdr
from web import shots
import mathutils
def box(c,s,m,rot=0,name='caja',bev=0):
    c=np.array(c,float);s=np.array(s,float)/2; q=np.array([[x,y,z] for x in(-1,1) for y in(-1,1) for z in(-1,1)])*s
    f=[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]; o=mesh(name,q,np.array(f),m,False); o.location=c; o.rotation_euler=(0,0,rot*RAD)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=2
    return o
def beam(a,b,w,h,m):
    a=np.array(a,float);b=np.array(b,float);d=nz(b-a);r=np.cross(d,[0,0,1]); r=nz(r) if np.linalg.norm(r)>.01 else np.array([1.,0,0]); u=np.cross(r,d); v=[]
    for p in(a,b):
        for i,j in((-1,-1),(1,-1),(1,1),(-1,1)): v.append(p+r*i*w/2+u*j*h/2)
    return v,[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]
def beams(L_,m,name='vigas'):
    V=[];F=[]
    for a,b,w,h in L_:
        v,f=beam(a,b,w,h,None); n=len(V); V+=v; F+=[[i+n for i in q] for q in f]
    return mesh(name,V,np.array(F),m,False)
def quad(p,m,uv=((0,0),(1,0),(1,1),(0,1)),name='plano'):
    return mesh(name,p,np.array([[0,1,2,3]]),m,False,uv=np.array(uv))
def pbr(n,scale=1,tint=(1,1,1),rough=None,bump=1.,res='2k',coord='Object',disp=0,mixc=None,sat=1.,val=1.):
    k=f'pbr{n}{scale}{tint}{rough}{mixc}{val}'
    if k in MAT: return MAT[k]
    fs=tex(n,res); m=bpy.data.materials.new(k);N,K=nodes(m);b=N['Principled BSDF'];c=N.new('ShaderNodeTexCoord');mp=N.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1/scale,)*3
    g=N.new('ShaderNodeNewGeometry'); K.new(g.outputs['Position'] if coord=='World' else c.outputs[coord],mp.inputs[0]); T_=[]
    for f in fs:
        t=N.new('ShaderNodeTexImage');t.image=bpy.data.images.load(f,check_existing=True);t.projection='BOX';t.projection_blend=.15;K.new(mp.outputs[0],t.inputs[0]);T_.append(t)
        if 'Diffuse' not in f:t.image.colorspace_settings.name='Non-Color'
    h=N.new('ShaderNodeHueSaturation');h.inputs['Saturation'].default_value=sat;h.inputs['Value'].default_value=val;K.new(T_[0].outputs[0],h.inputs['Color'])
    x=N.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;x.inputs[7].default_value=(*tint,1);K.new(h.outputs[0],x.inputs[6]);out=x.outputs[2]
    if mixc:
        y=N.new('ShaderNodeMix');y.data_type='RGBA';y.inputs[0].default_value=mixc[1];y.inputs[7].default_value=(*mixc[0],1);K.new(out,y.inputs[6]);out=y.outputs[2]
    K.new(out,b.inputs['Base Color']);nm=N.new('ShaderNodeNormalMap');nm.inputs[0].default_value=bump;K.new(T_[1].outputs[0],nm.inputs[1])
    # normal por caja: aproximado como relieve
    q=N.new('ShaderNodeBump');q.inputs['Strength'].default_value=.5*bump;q.inputs['Distance'].default_value=.02;sp_=N.new('ShaderNodeSeparateColor');K.new(T_[0].outputs[0],q.inputs['Height']);K.new(q.outputs[0],b.inputs['Normal'])
    if rough is None and len(T_)>2: K.new(T_[2].outputs[0],b.inputs['Roughness'])
    else: b.inputs['Roughness'].default_value=rough or .7
    MAT[k]=m;return m
def imgmat(f,emit=0,alpha=True,rough=.8,wear=0,back=True):
    k=f'img{f}{emit}{wear}'
    if k in MAT: return MAT[k]
    m=bpy.data.materials.new(k);N,K=nodes(m);b=N['Principled BSDF'];t=N.new('ShaderNodeTexImage');t.image=bpy.data.images.load(f,check_existing=True)
    b.inputs['Roughness'].default_value=rough
    if emit: K.new(t.outputs[0],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=emit;b.inputs['Base Color'].default_value=(0,0,0,1)
    else: K.new(t.outputs[0],b.inputs['Base Color'])
    if alpha:
        if wear:
            n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=3.2;n.inputs['Detail'].default_value=12;n.inputs['Roughness'].default_value=.75;g=N.new('ShaderNodeNewGeometry');K.new(g.outputs['Position'],n.inputs[0]);r=N.new('ShaderNodeMapRange');r.inputs[1].default_value=wear;r.inputs[2].default_value=wear+.12;K.new(n.outputs['Fac'],r.inputs[0]);x=N.new('ShaderNodeMath');x.operation='MULTIPLY';K.new(r.outputs[0],x.inputs[0]);K.new(t.outputs[1],x.inputs[1]);K.new(x.outputs[0],b.inputs['Alpha'])
        else: K.new(t.outputs[1],b.inputs['Alpha'])
    MAT[k]=m;return m
# ---------- parquet
def strips():
    f=T+'parquet.png'
    if os.path.exists(f): return f
    import cv2; rng=np.random.default_rng(4); S=2048; nrow=36; im=np.zeros((S,S,3),np.float32); hw=S/nrow
    gr=rng.normal(size=(S,S//32)).astype(np.float32); gr=cv2.resize(cv2.GaussianBlur(gr,(0,0),1.),(S,S),interpolation=cv2.INTER_CUBIC); g2=cv2.resize(cv2.GaussianBlur(rng.normal(size=(S//4,16)).astype(np.float32),(0,0),2.),(S,S),interpolation=cv2.INTER_CUBIC)
    for r in range(nrow):
        y0,y1=int(r*hw),int((r+1)*hw); x=-rng.integers(0,600)
        while x<S:
            l=rng.integers(330,900); c=np.array([.60,.355,.165])*(1+rng.normal()*.10)*np.array([1,1+rng.normal()*.03,1+rng.normal()*.06]); a,b=max(0,x),min(S,x+l)
            if b>a:
                sh=int(rng.integers(0,S)); G=np.roll(gr,sh,0)[y0:y1,a:b,None]*.045+np.roll(g2,sh,0)[y0:y1,a:b,None]*.10; im[y0:y1,a:b]=c*(1+G); im[y0:y1,a:a+2]*=.55
            x+=l
        im[y0:y0+1]*=.45; im[y0+1:y0+2]*=.8
    im=np.clip(im,0,1); im=np.where(im<.0031308,im*12.92,1.055*im**(1/2.4)-.055); cv2.imwrite(f,(im[...,::-1]*255).astype(np.uint8)); return f
def floormat(name,paint=None,k=.8,rough=(.10,.34),scale=2.0,wood=True):
    kk='piso_'+name
    if kk in MAT: return MAT[kk]
    m=bpy.data.materials.new(kk);N,K=nodes(m);b=N['Principled BSDF'];g=N.new('ShaderNodeNewGeometry')
    mp=N.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1/scale,)*3;mp.inputs['Rotation'].default_value[2]=np.pi/2;K.new(g.outputs['Position'],mp.inputs[0])
    if wood:
        t=N.new('ShaderNodeTexImage');t.image=bpy.data.images.load(strips(),check_existing=True);K.new(mp.outputs[0],t.inputs[0]);c=t.outputs[0]
        n0=N.new('ShaderNodeTexNoise');n0.inputs['Scale'].default_value=.35;K.new(g.outputs['Position'],n0.inputs[0]);h=N.new('ShaderNodeHueSaturation');r0=N.new('ShaderNodeMapRange');r0.inputs[3].default_value=.72;r0.inputs[4].default_value=1.18;K.new(n0.outputs[0],r0.inputs[0]);K.new(r0.outputs[0],h.inputs['Value']);K.new(c,h.inputs['Color']);c=h.outputs[0]
        if paint:
            bw=N.new('ShaderNodeRGBToBW');K.new(c,bw.inputs[0]);mr=N.new('ShaderNodeMapRange');mr.inputs[1].default_value=.02;mr.inputs[2].default_value=.42;mr.inputs[3].default_value=.45;mr.inputs[4].default_value=1.15;K.new(bw.outputs[0],mr.inputs[0]);x=N.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;x.inputs[6].default_value=(*paint,1);K.new(mr.outputs[0],x.inputs[7])
            w=N.new('ShaderNodeTexNoise');w.inputs['Scale'].default_value=1.7;w.inputs['Detail'].default_value=14;w.inputs['Roughness'].default_value=.78;K.new(g.outputs['Position'],w.inputs[0]);wr=N.new('ShaderNodeMapRange');wr.inputs[1].default_value=.64;wr.inputs[2].default_value=.72;wr.inputs[4].default_value=1-k+.35;K.new(w.outputs[0],wr.inputs[0]);y=N.new('ShaderNodeMix');y.data_type='RGBA';K.new(wr.outputs[0],y.inputs[0]);K.new(x.outputs[2],y.inputs[6]);K.new(c,y.inputs[7]);c=y.outputs[2]
        K.new(c,b.inputs['Base Color']);q=N.new('ShaderNodeBump');q.inputs['Strength'].default_value=.10;q.inputs['Distance'].default_value=.002;K.new(t.outputs[0],q.inputs['Height']);K.new(q.outputs[0],b.inputs['Normal'])
    else: b.inputs['Base Color'].default_value=(*paint,1)
    n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=2.3;n.inputs['Detail'].default_value=11;n.inputs['Roughness'].default_value=.7;K.new(g.outputs['Position'],n.inputs[0]);r=N.new('ShaderNodeMapRange');r.inputs[1].default_value=.35;r.inputs[2].default_value=.7;r.inputs[3].default_value=rough[0];r.inputs[4].default_value=rough[1];K.new(n.outputs[0],r.inputs[0]);K.new(r.outputs[0],b.inputs['Roughness'])
    b.inputs['Specular IOR Level'].default_value=.5;MAT[kk]=m;return m
def rect(x0,y0,x1,y1,z,m): return quad([[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]],m)
def court(inn,out,line,hw=11,hl=17,w=4.5,l=9.,att=True,z=0.):
    for a in((-hw,-hl,hw,-l),(-hw,l,hw,hl),(-hw,-l,-w,l),(w,-l,hw,l)): rect(*a,z,out)
    rect(-w,-l,w,l,z,inn); e=z+.0012; t=.05
    for y in(-l,l-t): rect(-w,y,w,y+t,e,line)
    for x in(-w,w-t): rect(x,-l,x+t,l,e,line)
    if att:
        rect(-w,-t/2,w,t/2,e,line)
        for y in(-3-t,3): rect(-w,y,w,y+t,e,line)
        for sx in(-1,1):
            for sy in(-3-t/2,3+t/2):
                for i in range(5): x=sx*(w+.2+i*.35); rect(min(x,x+sx*.15),sy-t/2,max(x,x+sx*.15),sy+t/2,e,line)
def net(h=2.43,w=5.0,padc=(.12,.008,.02),bulge=None,beach=False,ropec=(.02,.02,.022),band=(.86,.84,.78)):
    W=4.75 if not beach else 4.25; nx=int(W*2/.10); P=[]; sag=lambda x:-.022*(1-(x/W)**2)
    rng=np.random.default_rng(1); by=lambda x,z: .02*np.sin(x*1.3)*(h-z)+(0 if bulge is None else bulge[2]*np.exp(-((x-bulge[0])**2+(z-bulge[1])**2)/bulge[3]))
    zs=np.linspace(h-1+.03,h-.06,11)
    for i in range(nx+1):
        x=-W+i*2*W/nx; P.append(np.array([[x,by(x,z),z+sag(x)] for z in zs]))
    for z in zs: P.append(np.array([[x,by(x,z),z+sag(x)] for x in np.linspace(-W,W,nx+1)]))
    tubes(P,.0016,mat('red'+str(ropec),ropec,.8))
    X=np.linspace(-W,W,60)
    def strip(z0,z1,m,d=.007):
        v=[];f=[]
        for x in X:
            for (z,dy) in((z0,-d),(z1,-d*.6),(z1,d*.6),(z0,d)): v.append([x,by(x,(z0+z1)/2)+dy,z+sag(x)])
        for i in range(len(X)-1):
            for j in range(4): f.append([i*4+j,(i+1)*4+j,(i+1)*4+(j+1)%4,i*4+(j+1)%4])
        o=mesh('faja',v,np.array(f),m,True); return o
    bm=mat('faja'+str(band),band,.75,sheen=.2,bump=(260,.35,.001)); strip(h-.07,h,bm); strip(h-1,h-.95,bm)
    for sx in(-1,1):
        x=sx*4.5 if not beach else sx*4.; v=[[x-.025,-.009,h-1],[x+.025,-.009,h-1],[x+.025,-.009,h],[x-.025,-.009,h],[x-.025,.009,h-1],[x+.025,.009,h-1],[x+.025,.009,h],[x-.025,.009,h]]; mesh('lat',v,np.array([[0,1,2,3],[5,4,7,6]]),bm,False)
        for i in range(18): 
            z0=h-1+i*.1; cyl((x+sx*.012,.012,z0),(x+sx*.012,.012,z0+.1),.005,mat('ant'+str(i%2),((.75,.02,.03),(.9,.9,.9))[i%2],.35))
        xp=sx*w; pm=mat('acolch'+str(padc),padc,.5,bump=(60,.3,.004)); 
        if not beach: cyl((xp,0,0),(xp,0,1.95),.13,pm,seg=28); 
        cyl((xp,0,0),(xp,0,h+.04),.045,mat('poste',(.55,.56,.57),.3,metal=1),seg=20)
        for z in(h-.03,h-.97): tubes([np.array([[sx*W,0,z],[xp,0,z+.02]])],.004,mat('soga',(.7,.68,.6),.8))
def cyl(a,b,r,m,seg=12,r2=None):
    a=np.array(a,float);b=np.array(b,float);d=nz(b-a);t=nz(np.cross(d,[1,0,0] if abs(d[0])<.9 else [0,1,0]));u=np.cross(d,t);A=np.linspace(0,2*np.pi,seg,endpoint=False); r2=r if r2 is None else r2
    v=np.concatenate([a+r*(np.cos(A)[:,None]*t+np.sin(A)[:,None]*u),b+r2*(np.cos(A)[:,None]*t+np.sin(A)[:,None]*u)]); f=[[i,(i+1)%seg,seg+(i+1)%seg,seg+i] for i in range(seg)]
    me=bpy.data.meshes.new('cil'); me.from_pydata(v.tolist(),[],f+[list(range(seg))[::-1],list(range(seg,2*seg))]); me.polygons.foreach_set('use_smooth',[True]*seg+[False]*2); me.materials.append(m); o=bpy.data.objects.new('cil',me); bpy.context.scene.collection.objects.link(o); return o
# ---------- pelota propia de 18 paneles
BALLC=((.86,.80,.66),(.52,.025,.05),(.93,.52,.06))
def ball(p,r=.105,rot=(0,0,0),squash=None,cols=BALLC):
    n=60; g=np.linspace(-1,1,n+1); V=[];F=[];M_=[]; ax=[((1,0,0),(0,1,0)),((-1,0,0),(0,1,0)),((0,1,0),(0,0,1)),((0,-1,0),(0,0,1)),((0,0,1),(1,0,0)),((0,0,-1),(1,0,0))]
    for k,(d,u) in enumerate(ax):
        d=np.array(d,float);u=np.array(u,float);w=np.cross(d,u); a,b=np.meshgrid(np.tan(g*np.pi/4),np.tan(g*np.pi/4),indexing='ij'); q=d+a[...,None]*u+b[...,None]*w; q/=np.linalg.norm(q,axis=2,keepdims=True)
        ga,gb=np.meshgrid(g,g,indexing='ij'); s=np.minimum.reduce([abs(ga-1/3),abs(ga+1/3),1-abs(ga),1-abs(gb)]); dep=.024*np.exp(-(s/.030)**2); q*=(1-dep)[...,None]
        o=len(V); V+=q.reshape(-1,3).tolist()
        for i in range(n):
            for j in range(n):
                F.append([o+i*(n+1)+j,o+(i+1)*(n+1)+j,o+(i+1)*(n+1)+j+1,o+i*(n+1)+j+1]); st=int(np.clip((g[i]+g[i+1])/2*1.5+1.5,0,2.99)); M_.append((0,1,2)[st] if k//2!=9 else 0)
    V=np.array(V)*r
    R=axang([1,0,0],rot[0]*RAD)@axang([0,1,0],rot[1]*RAD)@axang([0,0,1],rot[2]*RAD); V=V@R.T
    if squash is not None: # (normal hacia la pelota, profundidad)
        nn=nz(squash[0]); dp=squash[1]*r; h_=V@nn; lim=-(r-dp); m=h_<lim+.35*dp
        t=np.maximum(lim-h_,0); V=V+nn*np.where(h_<lim,lim-h_,0)[:,None]; lat=V-(V@nn)[:,None]*nn; V=V+lat*(.10*squash[1]*np.exp(-((V@nn-lim)/(r*.7))**2))[:,None]*1.8
    ms=[]
    for i,c in enumerate(cols):
        k='pelota'+str(c)
        if k not in MAT:
            m=bpy.data.materials.new(k);N,K=nodes(m);b=N['Principled BSDF'];b.inputs['Roughness'].default_value=.42;b.inputs['Specular IOR Level'].default_value=.45;tc=N.new('ShaderNodeTexCoord');v=N.new('ShaderNodeTexVoronoi');v.inputs['Scale'].default_value=420;K.new(tc.outputs['Object'],v.inputs[0]);q=N.new('ShaderNodeBump');q.inputs['Strength'].default_value=.4;q.inputs['Distance'].default_value=.0006;q.invert=True;K.new(v.outputs['Distance'],q.inputs['Height']);K.new(q.outputs[0],b.inputs['Normal'])
            z=N.new('ShaderNodeTexNoise');z.inputs['Scale'].default_value=26;z.inputs['Detail'].default_value=8;K.new(tc.outputs['Object'],z.inputs[0]);rr=N.new('ShaderNodeMapRange');rr.inputs[1].default_value=.35;rr.inputs[2].default_value=.7;rr.inputs[3].default_value=1.;rr.inputs[4].default_value=.72;K.new(z.outputs[0],rr.inputs[0]);x=N.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;x.inputs[6].default_value=(*c,1);K.new(rr.outputs[0],x.inputs[7]);K.new(x.outputs[2],b.inputs['Base Color']);MAT[k]=m
        ms.append(MAT[k])
    o=mesh('pelota',V,np.array(F),ms[0]); [o.data.materials.append(q) for q in ms[1:]]; o.data.polygons.foreach_set('material_index',M_); o.location=p; return o
def curve2d(loops,m,th,loc,rx=np.pi/2,rz=0):
    c=bpy.data.curves.new('m','CURVE');c.dimensions='2D';c.fill_mode='BOTH';c.extrude=th/2
    for l in loops:
        s=c.splines.new('POLY');s.points.add(len(l)-1);s.points.foreach_set('co',np.c_[np.array(l),np.zeros(len(l)),np.ones(len(l))].astype(np.float32).ravel());s.use_cyclic_u=True
    c.materials.append(m);o=bpy.data.objects.new('muro',c);bpy.context.scene.collection.objects.link(o);o.location=loc;o.rotation_euler=(rx,0,rz);bpy.context.view_layer.update();me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));me.transform(o.matrix_world);bpy.data.objects.remove(o);p=bpy.data.objects.new('muro',me);me.materials.clear();me.materials.append(m);bpy.context.scene.collection.objects.link(p);return p
def arch(cx,w,z0,z1,n=14):
    r=w/2;h=z1-r*.55; a=np.linspace(0,np.pi,n); return [[cx-r,z0],[cx+r,z0]]+[[cx+r*np.cos(t),h+r*.55*np.sin(t)] for t in a]
def fog(c,s,dens,col):
    """niebla exponencial cerrada: absorción + emisión, sin dispersión (igual que en un shader de tiempo real)"""
    m=bpy.data.materials.new('niebla');N,K=nodes(m);N.remove(N['Principled BSDF']);a=N.new('ShaderNodeVolumeAbsorption');a.inputs['Color'].default_value=(0,0,0,1);a.inputs['Density'].default_value=dens;e=N.new('ShaderNodeEmission');e.inputs[0].default_value=(*col,1);e.inputs[1].default_value=dens;d=N.new('ShaderNodeAddShader');K.new(a.outputs[0],d.inputs[0]);K.new(e.outputs[0],d.inputs[1]);K.new(d.outputs[0],N['Material Output'].inputs['Volume']);o=box(c,s,m,name='niebla');o.visible_shadow=False;o.visible_diffuse=False;return o
def beamvol(v,f,st,col):
    k=f'haz{st}{col}'
    if k not in MAT:
        m=bpy.data.materials.new(k);N,K=nodes(m);N.remove(N['Principled BSDF']);e=N.new('ShaderNodeEmission');e.inputs[0].default_value=(*col,1);e.inputs[1].default_value=st;K.new(e.outputs[0],N['Material Output'].inputs['Volume']);MAT[k]=m
    o=mesh('haz',v,f,MAT[k],False);o.visible_shadow=False;o.visible_diffuse=False;o.visible_glossy=False;return o
def shaft(poly,d,L_,st,col):
    poly=np.array(poly,float);n=len(poly);V=np.concatenate([poly,poly+np.array(d)*L_]);me=bpy.data.meshes.new('haz');me.from_pydata(V.tolist(),[],[list(range(n))[::-1],list(range(n,2*n))]+[[i,(i+1)%n,n+(i+1)%n,n+i] for i in range(n)]);o=beamvol([[0,0,-99],[0,0,-98.99],[0,.01,-99],[.01,0,-99]],np.array([[0,1,2,3]]),st,col);m=o.data.materials[0];o.data=me;me.materials.append(m);return o
def cone(p,d,L_,r0,r1,st,col):
    d=nz(d);p=np.array(p,float); m0=beamvol([[0,0,-99],[0,0,-98.99],[0,.01,-99],[.01,0,-99]],np.array([[0,1,2,3]]),st,col); o=cyl(p,p+d*L_,r0,m0.data.materials[0],24,r1); o.visible_shadow=False;o.visible_diffuse=False;o.visible_glossy=False; return o
def decal(name,html,w,h): 
    f=T+name+'.png'
    if not os.path.exists(f): shots([(html,f)],w,h,True)
    return f
# ---------- público (instancias)
def crowdlib():
    f=C+'publico.blend'
    if not os.path.exists(f):
        keep=bpy.context.scene; objs=[]
        sc=bpy.data.scenes.new('lib'); 
        import random
        sit=lambda a:dict(pelvis=(0,-.05,.47),pelvis_rot=(6,0,0),chest_rot=(14+a,0,0),look=(0,6,1.0),footL=dict(pos=(-.16,.42,0),yaw=8),footR=dict(pos=(.15,.38,0),yaw=6))
        sta=lambda a:dict(pelvis=(0,0,.93),chest_rot=(a,a,0),look=(0,6,.9),footL=dict(pos=(-.15,.03,0),yaw=10),footR=dict(pos=(.15,-.02,0),yaw=10))
        hU=dict(handL=dict(pos=(-.38,.18,2.02),fing=(-.2,.05,1),palm=(.2,1,0),pole=(-1,0,-.3)),handR=dict(pos=(.35,.22,2.05),fing=(.15,.05,1),palm=(-.2,1,0),pole=(1,0,-.3)))
        clap=lambda z,y:dict(handL=dict(pos=(-.07,y,z),fing=(.1,.5,.8),palm=(1,.1,0),pole=(-.8,0,-.7)),handR=dict(pos=(.07,y,z),fing=(-.1,.5,.8),palm=(-1,.1,0),pole=(.8,0,-.7)))
        knee=dict(handL=dict(pos=(-.17,.34,.60),fing=(.1,.8,-.4),palm=(0,-.3,-1),pole=(-1,0,-.2)),handR=dict(pos=(.17,.32,.60),fing=(-.1,.8,-.4),palm=(0,-.3,-1),pole=(1,0,-.2)))
        fist=dict(handR=dict(pos=(.30,.20,1.98),fing=(0,.1,1),palm=(-.3,1,0),pole=(1,0,-.3),curl=(40,80,85,85,85)),handL=dict(pos=(-.30,.22,1.2),fing=(.2,.7,.5),palm=(.9,0,.2),pole=(-1,0,-.4),curl=(40,80,85,85,85)))
        mouth=dict(handL=dict(pos=(-.12,.18,1.52),fing=(.5,.3,.8),palm=(.7,-.6,0),pole=(-1,.2,-.6)),handR=dict(pos=(.12,.18,1.52),fing=(-.5,.3,.8),palm=(-.7,-.6,0),pole=(1,.2,-.6)))
        ps=[sit(0)|knee,sit(8)|knee,sit(-2)|clap(.98,.32),sit(4)|clap(1.05,.28),sta(0)|hU,sta(-4)|hU,sta(4)|fist,sta(2)|clap(1.35,.35),sta(-2)|clap(1.7,.3),sta(5)|mouth,sta(0),sit(2)|clap(1.3,.25)]
        tn=['clara','media','oliva','media','morena','clara','oliva','media','clara','oscura','media','oliva'];hs=['corto','cola','corto','rodete','corto','cola','rulos','corto','cola','corto','jopo','cola']
        for i,p in enumerate(ps):
            sx='female' if hs[i] in('cola','rodete') else 'male'
            r=player(dict(sex=sx,height=1.64 if sx=='female' else 1.76,muscle=.45,weight=[.4,.7,.55,.5,.6,.45][i%6],seed=20+i,tone=tn[i],hair=hs[i],hcol=[(.03,.018,.01),(.1,.05,.02),(.02,.015,.012),(.25,.14,.05)][i%4],knee=None,barefoot=True,civil=True),p,(0,0,0),0,lod=1,sim=False)
            r['e'].rotation_euler=(0,0,np.pi); bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
            V=[];F=[];mi=[];mats=[]
            for o in r['O']:
                if o.type=='CURVES' or o.name.startswith(('pestañas','ojos','boca')) : continue
                me=o.evaluated_get(dg).to_mesh(); 
                if me is None: continue
                n=len(V); 
                nm='ropa' if o.name.startswith('camiseta') else 'pant' if o.name.startswith('short') else 'piel' if o.name.startswith('piel') else 'zap'
                if nm not in mats: mats.append(nm)
                V+=[tuple(o.matrix_world@w.co) for w in me.vertices]; F+=[[j+n for j in q.vertices] for q in me.polygons]; mi+=[mats.index(nm)]*len(me.polygons)
            # pelo como casco
            me=bpy.data.meshes.new(f'gente{i}'); me['mats']=','.join(mats); me['tone']=tn[i]
            hp=r['J']['head']; 
            me.from_pydata(V,[],F); me.polygons.foreach_set('use_smooth',[True]*len(F)); me.polygons.foreach_set('material_index',mi); at=me.attributes.new('alto','FLOAT','POINT')
            v=CACHEB[list(CACHEB)[-1]]
            sk=[o for o in r['O'] if o.name.startswith('piel')][0]; pel=np.zeros(len(V),np.float32); n0=0
            for o in r['O']:
                if o.type=='CURVES' or o.name.startswith(('pestañas','ojos','boca')): continue
                m2=o.evaluated_get(dg).to_mesh()
                if m2 is None: continue
                if o is sk and 'pelo' in m2.attributes:
                    a=np.zeros(len(m2.vertices),np.float32); m2.attributes['pelo'].data.foreach_get('value',a); pel[n0:n0+len(a)]=a
                n0+=len(m2.vertices)
            at.data.foreach_set('value',pel)
            # volumen de pelo
            co=np.array(V); nr=np.zeros(len(V)*3,np.float32); me.vertices.foreach_get('normal',nr); co=co+nr.reshape(-1,3)*(pel>.5)[:,None]*(.022 if hs[i]!='rulos' else .045); me.vertices.foreach_set('co',co.astype(np.float32).ravel())
            objs.append(me)
            for o in r['O']+[r['e']]: bpy.data.objects.remove(o)
        bpy.data.libraries.write(f,set(objs),fake_user=True)
        for m in objs: bpy.data.meshes.remove(m)
        bpy.data.scenes.remove(sc)
    with bpy.data.libraries.load(f) as (a,b): b.meshes=sorted(a.meshes)
    out=[]
    for me in b.meshes:
        ix_=np.zeros(len(me.polygons),np.int32); me.polygons.foreach_get('material_index',ix_); me.materials.clear()
        for n in me['mats'].split(','):
            if n=='piel':
                k='pp'+me['tone']
                if k not in MAT:
                    m=mat(k,SK[me['tone']],.55); N,K=nodes(m); at=N.new('ShaderNodeAttribute'); at.attribute_name='alto'; oi=N.new('ShaderNodeObjectInfo'); x=N.new('ShaderNodeMix'); x.data_type='RGBA'; K.new(at.outputs['Fac'],x.inputs[0]); x.inputs[6].default_value=(*SK[me['tone']],1); r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color=(.012,.008,.006,1); r.color_ramp.elements[1].color=(.20,.11,.05,1); r.color_ramp.elements[1].position=1; K.new(oi.outputs['Random'],r.inputs[0]); K.new(r.outputs[0],x.inputs[7]); K.new(x.outputs[2],N['Principled BSDF'].inputs['Base Color'])
                me.materials.append(MAT[k])
            elif n=='ropa':
                if 'ropac' not in MAT:
                    m=mat('ropac',(.5,.5,.5),.85,sheen=.2,bump=(30,.5,.01)); N,K=nodes(m); oi=N.new('ShaderNodeObjectInfo'); K.new(oi.outputs['Color'],N['Principled BSDF'].inputs['Base Color'])
                me.materials.append(MAT['ropac'])
            elif n=='pant': me.materials.append(mat('pantc',(.035,.045,.075),.9))
            else: me.materials.append(mat('zapc',(.5,.5,.5),.6))
        me.polygons.foreach_set('material_index',ix_); me.update(); out.append(me)
    return out
SEAT=(0,1,2,3,11); STAND=(4,5,6,7,8,9,10)
def crowd(spots,cols,stand=.4,seed=0,face=None,seatz=0):
    lib=crowdlib(); rng=np.random.default_rng(seed)
    for (x,y,z,yaw) in spots:
        i=rng.choice(STAND) if rng.random()<stand else rng.choice(SEAT); o=bpy.data.objects.new('p',lib[i]); bpy.context.scene.collection.objects.link(o); s=rng.uniform(.94,1.07)
        o.location=(x+rng.normal()*.05,y+rng.normal()*.05,z); o.scale=(s*rng.choice([-1,1]),s,s); o.rotation_euler=(0,0,(yaw+rng.normal()*9)*RAD); c=cols[rng.integers(len(cols))]; k=rng.uniform(.75,1.15); o.color=(*np.clip(np.array(c)*k,0,1),1)
# ---------- sede 1: el galpón
GR=(.27,.010,.022); PET=(.012,.095,.105); CR=(.50,.43,.31)
def galpon(sun_el=27,sun_az=-78,mist=.0065,haz=.024,people=True,sunp=9.,lamps=True,sky=.8,sign=True):
    world(hdr=hdr('qwantani_sunset_puresky'),st=sky,rot=90)
    if sunp: sun(sun_el,sun_az,sunp,(1,.72,.42),.5)
    court(floormat('in'),floormat('out',PET,.8),floormat('lin',(.86,.80,.66),.75))
    br=pbr('brick_wall_006',2.4,(1,.86,.76),val=1.15,coord='World'); HX,HY=11,17; E_=5.2; RI=8.7
    win=[-13.6,-8.2,-2.75,2.75,8.2,13.6]
    for sx in(-1,1):
        lo=[[[-HY,0],[HY,0],[HY,E_],[-HY,E_]]]+[arch(c,2.7,1.75,4.75) for c in win]; curve2d(lo,br,.42,(sx*(HX+.21),0,0),np.pi/2,np.pi/2)
        fr=mat('hierro',(.03,.06,.055),.5,metal=.3); BL=[]
        for c in win:
            x=sx*(HX+.12)
            for k in range(1,5): BL.append(((x,c-1.35+k*.54,1.75),(x,c-1.35+k*.54,4.7),.03,.03))
            for z in np.arange(2.3,4.7,.55): BL.append(((x,c-1.33,z),(x,c+1.33,z),.03,.03))
            BL.append(((x-sx*.05,c-1.45,1.72),(x-sx*.05,c+1.45,1.72),.30,.07))
        beams(BL,fr)
        g=mat('vidrio',(.9,.85,.75),.6)
        if 'vid' not in MAT:
            m=bpy.data.materials.new('vid');N,K=nodes(m);N.remove(N['Principled BSDF']);t=N.new('ShaderNodeBsdfTransparent');d=N.new('ShaderNodeBsdfTranslucent');d.inputs[0].default_value=(.9,.82,.68,1);n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=1.4;n.inputs['Detail'].default_value=8;r=N.new('ShaderNodeMapRange');r.inputs[1].default_value=.4;r.inputs[2].default_value=.75;r.inputs[3].default_value=.06;r.inputs[4].default_value=.45;gg=N.new('ShaderNodeNewGeometry');K.new(gg.outputs['Position'],n.inputs[0]);K.new(n.outputs[0],r.inputs[0]);x=N.new('ShaderNodeMixShader');K.new(r.outputs[0],x.inputs[0]);K.new(t.outputs[0],x.inputs[1]);K.new(d.outputs[0],x.inputs[2]);K.new(x.outputs[0],N['Material Output'].inputs[0]);MAT['vid']=m
        for c in win: quad([[sx*(HX+.13),c-1.35,1.75],[sx*(HX+.13),c+1.35,1.75],[sx*(HX+.13),c+1.35,4.75],[sx*(HX+.13),c-1.35,4.75]],MAT['vid'])
        # friso pintado
        rect_v=lambda x,y0,y1,z0,z1,m: quad([[x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1]],m)
        rect_v(sx*(HX-.004),-HY,HY,0,1.25,pbr('painted_plaster_wall',3,(.05,.23,.235),val=1.1)); rect_v(sx*(HX-.008),-HY,HY,1.25,1.33,mat('filete',(.72,.60,.40),.7))
    for sy in(-1,1):
        pr=[[-HX-.4,0],[HX+.4,0],[HX+.4,E_],[0,RI+.2],[-HX-.4,E_]]; hs=[pr]
        hs+= [arch(0,3.4,5.35,7.55)] if sy>0 else [arch(0,3.4,5.35,7.55)]
        curve2d(hs,br,.42,(0,sy*(HY+.21),0),np.pi/2,0)
        y=sy*(HY+.1); beams([((-1.7+k*.57,y,5.35),(-1.7+k*.57,y,7.5),.035,.035) for k in range(1,6)]+[((-1.7,y,z),(1.7,y,z),.035,.035) for z in(5.9,6.45,7.0)],fr)
        quad([[-HX,sy*(HY-.004),0],[HX,sy*(HY-.004),0],[HX,sy*(HY-.004),1.25],[-HX,sy*(HY-.004),1.25]],pbr('painted_plaster_wall',3,(.05,.23,.235),val=1.1)); quad([[-HX,sy*(HY-.008),1.25],[HX,sy*(HY-.008),1.25],[HX,sy*(HY-.008),1.33],[-HX,sy*(HY-.008),1.33]],mat('filete',(.72,.60,.40),.7))
    # techo y cabriadas
    ch=pbr('corrugated_iron_02',2.2,(.55,.52,.48),val=.75); wd=pbr('brown_planks_05',2.4,(.75,.6,.45))
    for sx in(-1,1):
        a=np.array([sx*(HX+.5),E_-.05]);b=np.array([0,RI]); L_=lambda t:a+(b-a)*t
        for t0,t1 in((0,.52),(.70,1)):
            p,q=L_(t0),L_(t1); quad([[p[0],-HY-.4,p[1]],[q[0],-HY-.4,q[1]],[q[0],HY+.4,q[1]],[p[0],HY+.4,p[1]]],ch)
        p,q=L_(.52),L_(.70)
        for y0 in np.arange(-HY,HY,2.8): quad([[p[0],y0+.12,p[1]],[q[0],y0+.12,q[1]],[q[0],y0+2.68,q[1]],[p[0],y0+2.68,p[1]]],MAT['vid'])
        beams([((L_(t)[0],-HY-.4,L_(t)[1]-.09),(L_(t)[0],HY+.4,L_(t)[1]-.09),.09,.16) for t in(.04,.2,.36,.52,.70,.86,.985)],wd)
    st=mat('cabriada',(.035,.10,.095),.45,metal=.2,bump=(40,.2,.004)); B=[]
    for y in np.linspace(-14,14,6):
        zb=E_+.15; B+=[((-HX,y,zb),(HX,y,zb),.12,.16),((-HX-.2,y,E_-.1),(0,y,RI-.25),.12,.16),((HX+.2,y,E_-.1),(0,y,RI-.25),.12,.16),((0,y,zb),(0,y,RI-.3),.09,.09)]
        for sx in(-1,1):
            for x0,x1 in((8.2,6.0),(4.2,6.0),(4.2,1.9),(0,1.9)):
                zt=lambda x:RI-.25-(RI-E_-.2)*x/HX; B.append(((sx*x0,y,zb),(sx*x1,y,zt(x1)),.07,.07))
            for x1 in(6.0,1.9): B.append(((sx*x1,y,zb),(sx*x1,y,RI-.25-(RI-E_-.2)*x1/HX),.06,.06))
    beams(B,st)
    if lamps:
        em=mat('foco',(1,.72,.40),emit=38); sh=mat('pantalla',(.03,.10,.095),.3,coat=.6); shi=mat('pantalla_i',(.8,.76,.68),.5)
        for y in(-11.2,-5.6,0,5.6,11.2):
            for x in(-4.2,4.2):
                cyl((x,y,5.35),(x,y,6.8),.008,st); cyl((x,y,5.18),(x,y,5.42),.27,sh,24,.05); cyl((x,y,5.175),(x,y,5.185),.262,shi,24); 
                bpy.ops.mesh.primitive_uv_sphere_add(radius=.062,location=(x,y,5.15),segments=16,ring_count=8); bpy.context.object.data.materials.append(em); l=bpy.data.lights.new('l','POINT'); l.energy=60; l.color=(1,.70,.42); l.shadow_soft_size=.07; o=bpy.data.objects.new('l',l); o.location=(x,y,5.05); bpy.context.scene.collection.objects.link(o)
    # banderines
    rng=np.random.default_rng(3); cs=[mat('b1',GR,.8),mat('b2',(.8,.7,.52),.8),mat('b3',(.02,.16,.17),.8)]
    for y in(-12,-6.2,6.2,12):
        pts=[np.array([x,y+.4*np.sin(x*.2),5.05-1.0*(1-(x/HX)**2)]) for x in np.linspace(-HX,HX,60)]; tubes([np.array(pts)],.004,mat('hilo',(.5,.45,.36),.9))
        for k in range(0,58,2):
            a,b=pts[k],pts[k+1]; c=(a+b)/2-[0,rng.normal()*.09,.40]; mesh('band',[a,b,c,c],np.array([[0,1,2,3]]),cs[(k//2)%3],False)
    # cartel pintado
    if sign:
        S_=lambda t,sz,y,f='Truculenta',c='#f1dfb8',ls=4:f'<text x="1400" y="{y}" text-anchor="middle" font-family="{f}" font-weight="900" font-size="{sz}" letter-spacing="{ls}" fill="{c}">{t}</text>'
        orn='<g fill="none" stroke="#e8b04a" stroke-width="9" stroke-linecap="round"><path d="M230 330c80-120 220-110 230-10 6 70-95 80-100 15M230 330c-60 90 40 160 120 120"/><path d="M2570 330c-80-120-220-110-230-10-6 70 95 80 100 15M2570 330c60 90-40 160-120 120"/></g>'
        f=decal('cartel',f'<svg width="2800" height="640"><rect x="24" y="24" width="2752" height="592" rx="26" fill="#0b3d42" stroke="#e8b04a" stroke-width="12"/><rect x="52" y="52" width="2696" height="536" rx="16" fill="none" stroke="#e8b04a" stroke-width="4"/>{orn}{S_("CLUB SOCIAL Y DEPORTIVO",92,170,ls=22,c="#e8b04a")}<g transform="translate(9 9)">{S_("EL GALPÓN",372,482,c="#5d0f1c",ls=16)}</g>{S_("EL GALPÓN",372,482,ls=16)}<path d="M1010 540h780" stroke="#e8b04a" stroke-width="6"/></svg>',2800,640)
        for sy in(1,-1): quad([[-sy*5.4,sy*(HY-.02),2.65],[sy*5.4,sy*(HY-.02),2.65],[sy*5.4,sy*(HY-.02),5.1],[-sy*5.4,sy*(HY-.02),5.1]][::1],imgmat(f,wear=.36),uv=((0,0),(1,0),(1,1),(0,1)))
    # tribuna de tablones
    pl=pbr('weathered_brown_planks',2.2,(.9,.72,.55)); it=mat('tri',(.03,.09,.09),.5); TB=[];TI=[]
    for r in range(3):
        for sx in(1,-1):
            x=sx*(8.45+r*.78); z=.42+r*.40; TB+=[((x,-9.5,z),(x,9.5,z),.30,.045),((x-sx*.42,-9.5,z-.40+.02),(x-sx*.42,9.5,z-.40+.02),.34,.04)]
            for y in np.arange(-9.3,9.4,2.05): TI+=[((x,y,0),(x,y,z-.02),.05,.05),((x-sx*.5,y,z-.41),(x+sx*.2,y,z-.41),.04,.04)]
    beams(TB,pl); beams(TI,it)
    if people:
        rng=np.random.default_rng(7); sp_=[]
        for r in range(3):
            for sx in(1,-1):
                for y in np.arange(-9.1,9.2,.60):
                    if rng.random()<.70: sp_.append((sx*(8.45+r*.78)-sx*.02,y,-.03+r*.40,sx*90+180+0))
        crowd(sp_,[GR,(.32,.26,.18),(.22,.22,.22),(.06,.07,.09),(.02,.14,.16),(.55,.25,.05),(.30,.33,.38),(.5,.03,.05)],.33,5)
    # tanteador de chapas y mesa
    mesa()
    if mist: fog((0,0,4.4),(2*HX+.2,2*HY+.2,9.0),mist,(.34,.20,.11))
    if haz:
        sg=1 if sun_az>0 else -1; d=np.array([-np.cos(sun_el*RAD)*np.sin(sun_az*RAD),-np.cos(sun_el*RAD)*np.cos(sun_az*RAD),-np.sin(sun_el*RAD)])
        for c in win:
            pl=[[sg*(HX-.02),y,z] for y,z in arch(c,2.6,1.8,4.7,8)]; shaft(pl,d,min(9.5,3.6/np.sin(sun_el*RAD)),haz,(1,.62,.30))
def mesa():
    pl=pbr('brown_planks_05',2.4,(.75,.6,.45)); box((-6.7,0,.74),(.6,2.2,.05),pl); [box((-6.7,y,.36),(.5,.06,.72),pl) for y in(-1,1)]
    st=mat('juez',(.55,.52,.45),.45,metal=.4); beams([((-5.75,-.28,0),(-5.62,-.22,1.7),.04,.04),((-5.75,.28,0),(-5.62,.22,1.7),.04,.04),((-6.25,-.28,0),(-5.7,-.22,1.7),.04,.04),((-6.25,.28,0),(-5.7,.22,1.7),.04,.04)]+[((-5.75+i*.03,-.27,.3+i*.34),(-5.75+i*.03,.27,.3+i*.34),.03,.03) for i in range(5)],st); box((-5.75,0,1.62),(.45,.5,.05),pl)
def tanteador(p,yaw,a,b,sa,sb,ta='GALPÓN',tb='DÁRSENA',w=2.6):
    c=lambda x,n:''.join(f'<g transform="translate({x+i*150} 170)"><rect width="140" height="230" rx="10" fill="#12100e"/><rect y="113" width="140" height="4" fill="#000"/><text x="70" y="196" text-anchor="middle" font-family="Saira Extra Condensed" font-weight="800" font-size="230" fill="#f4e7c6">{d}</text></g>' for i,d in enumerate(f'{n:02d}'))
    f=decal(f'tant_{ta}{tb}{a}_{b}_{sa}{sb}',f'<svg width="1000" height="500"><rect width="1000" height="500" rx="14" fill="#0b3d42"/><rect x="14" y="14" width="972" height="472" rx="8" fill="none" stroke="#e8b04a" stroke-width="6"/><text x="240" y="120" text-anchor="middle" font-family="Truculenta" font-weight="900" font-size="84" fill="#f1dfb8">{ta}</text><text x="760" y="120" text-anchor="middle" font-family="Truculenta" font-weight="900" font-size="84" fill="#f1dfb8">{tb}</text>{c(95,a)}{c(615,b)}<text x="500" y="250" text-anchor="middle" font-family="Truculenta" font-weight="900" font-size="54" fill="#e8b04a">SETS</text><text x="500" y="350" text-anchor="middle" font-family="Saira Extra Condensed" font-weight="800" font-size="110" fill="#f4e7c6">{sa} – {sb}</text></svg>',1000,500)
    r=axang([0,0,1],yaw*RAD); h=w/2; q=np.array([[-w/2,0,0],[w/2,0,0],[w/2,0,h],[-w/2,0,h]])@r.T+np.array(p); quad(q,imgmat(f,rough=.5)); bk=np.array(p)+r@np.array([0,.06,h/2]); o=box(bk,(w+.06,.1,h+.06),mat('cajat',(.03,.02,.015),.6),yaw); return o
