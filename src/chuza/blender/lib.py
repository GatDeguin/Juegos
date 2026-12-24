import bpy,bmesh,math,numpy as np,random,os,sys
from mathutils import Vector,Matrix,Euler
import human,grip,tex
from human import Human
O='/home/claude/chuza/r/'
LW=1.0541; GW=.235; PITCH=1.80; HP=18.288; IN=.0254
CREAM=tex.CREAM;CH=tex.CH;PE=tex.PE;INK=tex.INK;AM=tex.AM
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear(); MESH.clear()
MATS={};MESH={}
GPOW=1.5
# ---------- materiales
class N:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); 
        try: s.m.use_nodes=True
        except Exception: pass
        s.t=s.m.node_tree; s.t.nodes.clear(); s.out=s.n('OutputMaterial')
    def n(s,typ,**k):
        o=s.t.nodes.new('ShaderNode'+typ)
        for a,v in k.items():
            if a.startswith('i_'): 
                key=a[2:]; key=int(key) if key.isdigit() else key.replace('_',' ')
                s.set(o.inputs[key],v)
            else: setattr(o,a,v)
        return o
    def set(s,inp,v):
        if hasattr(v,'bl_idname') and hasattr(v,'is_output'): s.t.links.new(v,inp)
        elif hasattr(v,'outputs'): s.t.links.new(v.outputs[0],inp)
        elif isinstance(v,(tuple,list)) and len(v)==3 and inp.type=='RGBA': inp.default_value=(*v,1)
        elif isinstance(v,(int,float)) and inp.type=='RGBA': inp.default_value=(v,v,v,1)
        else: inp.default_value=v
    def math(s,op,a,b=None,c=None,clamp=False):
        o=s.n('Math',operation=op,use_clamp=clamp); s.set(o.inputs[0],a)
        if b is not None: s.set(o.inputs[1],b)
        if c is not None: s.set(o.inputs[2],c)
        return o.outputs[0]
    def mix(s,f,a,b,bt='MIX'):
        o=s.n('MixRGB',blend_type=bt); s.set(o.inputs[0],f); s.set(o.inputs[1],a); s.set(o.inputs[2],b); return o.outputs[0]
    def ramp(s,f,stops,interp='LINEAR'):
        o=s.n('ValToRGB'); o.color_ramp.interpolation=interp; e=o.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for q,(p,col) in zip(e,stops):
            q.position=p; q.color=(*col,1) if isinstance(col,(tuple,list)) else (col,col,col,1)
        s.set(o.inputs[0],f); return o.outputs[0]
    def noise(s,vec,scale,detail=4,rough=.55,dist=0,dim='3D'):
        o=s.n('TexNoise',noise_dimensions=dim); s.set(o.inputs['Vector'],vec); o.inputs['Scale'].default_value=scale; o.inputs['Detail'].default_value=detail; o.inputs['Roughness'].default_value=rough; o.inputs['Distortion'].default_value=dist; return o.outputs[0]
    def mapv(s,vec,scale=(1,1,1),loc=(0,0,0),rot=(0,0,0)):
        o=s.n('Mapping'); s.set(o.inputs[0],vec); o.inputs['Scale'].default_value=scale; o.inputs['Location'].default_value=loc; o.inputs['Rotation'].default_value=rot; return o.outputs[0]
    def bump(s,h,strength=.2,dist=.001,normal=None):
        o=s.n('Bump'); o.inputs['Strength'].default_value=strength; o.inputs['Distance'].default_value=dist; s.set(o.inputs['Height'],h)
        if normal is not None: s.set(o.inputs['Normal'],normal)
        return o.outputs[0]
    def bsdf(s,**k):
        o=s.n('BsdfPrincipled')
        for a,v in k.items(): s.set(o.inputs[a.replace('_',' ')],v)
        s.t.links.new(o.outputs[0],s.out.inputs[0]); return o
def simple(name,col,rough=.5,metal=0,coat=0,wear=.25,bump=0,bscale=200,**k):
    if name in MATS: return MATS[name]
    m=N(name); p=m.n('TexCoord').outputs['Object']; n=m.noise(p,7,6,.65)
    c=m.mix(wear,col,m.mix(1,col,m.ramp(n,[(.25,.45),(.75,1.35)]),'MULTIPLY'))
    r=m.math('ADD',rough,m.math('MULTIPLY',m.math('SUBTRACT',m.noise(p,23,5,.7),.5),wear*.7),clamp=True)
    a=dict(Base_Color=c,Roughness=r,Metallic=metal,Coat_Weight=coat,Coat_Roughness=.08); a.update(k)
    if bump: a['Normal']=m.bump(m.noise(p,bscale,3),bump,.002)
    m.bsdf(**a); MATS[name]=m.m; return m.m
def emis(name,col,st,cam=None):
    if name in MATS: return MATS[name]
    m=N(name); e=m.n('Emission'); m.set(e.inputs[0],col); e.inputs[1].default_value=st
    m.t.links.new(e.outputs[0],m.out.inputs[0]); MATS[name]=m.m; return m.m
def image(name,file,rough=.4,emit=0,coat=0,bump=0):
    if name in MATS: return MATS[name]
    m=N(name); t=m.n('TexImage'); t.image=bpy.data.images.load(O+file+'.png'); p=m.n('TexCoord').outputs['Object']
    k=dict(Base_Color=t,Roughness=m.math('ADD',rough,m.math('MULTIPLY',m.noise(p,9,6),.15)),Coat_Weight=coat)
    if emit: k.update(Emission_Color=t,Emission_Strength=emit)
    m.bsdf(**k); MATS[name]=m.m; return m.m
def wood(name,mode='lane',oil=True,wear=1.0):
    """Listones reales: 39 tablas en 1,0541 m. Aceite: brillo y rugosidad según el patrón."""
    if name in MATS: return MATS[name]
    m=N(name); p=m.n('TexCoord').outputs['Object']; sp=m.n('SeparateXYZ'); m.set(sp.inputs[0],p); x,y=sp.outputs[0],sp.outputs[1]
    bw=LW/39; bi=m.math('FLOOR',m.math('DIVIDE',m.math('ADD',x,LW/2+50*bw),bw))
    # empalmes escalonados
    seg=m.math('FLOOR',m.math('ADD',m.math('DIVIDE',y,2.4),m.math('MULTIPLY',bi,.37)))
    wn=m.n('TexWhiteNoise',noise_dimensions='2D'); cv=m.n('CombineXYZ'); m.set(cv.inputs[0],bi); m.set(cv.inputs[1],seg); m.set(wn.inputs['Vector'],cv)
    rnd=wn.outputs[0]
    off=m.n('CombineXYZ'); m.set(off.inputs[0],m.math('MULTIPLY',rnd,40)); m.set(off.inputs[1],m.math('MULTIPLY',rnd,17)); 
    add=m.n('VectorMath',operation='ADD'); m.set(add.inputs[0],p); m.set(add.inputs[1],off)
    g1=m.noise(m.mapv(add,(55,1.6,1)),1,8,.62,.6); g2=m.noise(m.mapv(add,(420,7,1)),1,3,.6); g3=m.noise(m.mapv(add,(9,.35,1)),1,3,.5,1.2)
    pal={'lane':[(.0,(.60,.33,.13)),(.45,(.76,.46,.205)),(1,(.86,.58,.30))],'app':[(.0,(.46,.215,.075)),(.5,(.60,.31,.12)),(1,(.70,.41,.18))],'dark':[(.0,(.055,.022,.010)),(.5,(.095,.04,.018)),(1,(.14,.062,.028))]}[mode]
    col=m.ramp(rnd,pal); grain=m.math('ADD',m.math('MULTIPLY',g1,.62),m.math('MULTIPLY',g2,.38))
    col=m.mix(.85,col,m.ramp(grain,[(.28,.42),(.5,.92),(.72,1.22)]),'MULTIPLY'); col=m.mix(.5,col,m.ramp(g3,[(.3,.7),(.7,1.2)]),'MULTIPLY')
    fx=m.math('FRACT',m.math('DIVIDE',m.math('ADD',x,LW/2+50*bw),bw)); edge=m.math('MINIMUM',fx,m.math('SUBTRACT',1,fx)); gap=m.ramp(edge,[(0,0),(.035,1)])
    fy=m.math('FRACT',m.math('ADD',m.math('DIVIDE',y,2.4),m.math('MULTIPLY',bi,.37))); ey=m.math('MINIMUM',fy,m.math('SUBTRACT',1,fy)); gy=m.ramp(ey,[(0,.15),(.0006,1)])
    gp=m.math('MULTIPLY',gap,gy); col=m.mix(m.math('MULTIPLY',m.math('SUBTRACT',1,gp),.72),col,(.05,.022,.01))
    # microarañazos a lo largo
    scr=m.noise(m.mapv(p,(900,3.5,1)),1,2,.5); scr2=m.noise(m.mapv(p,(160,.8,1)),1,6,.75)
    sm=m.noise(p,1.7,5,.6)
    if mode=='lane' and oil:
        ax=m.math('ABSOLUTE',x); ed=m.ramp(m.math('ADD',ax,m.math('MULTIPLY',sm,.03)),[(.30,0.),(.42,1.)])   # exterior seco
        en=m.ramp(m.math('DIVIDE',m.math('ADD',y,m.math('MULTIPLY',sm,.5)),20),[(.57,0.),(.63,1.)])          # 40 pies de aceite
        dry=m.math('MAXIMUM',m.math('MULTIPLY',ed,.75),en)
        # huella de tiro gastada
        tx=m.math('ABSOLUTE',m.math('SUBTRACT',x,m.math('SUBTRACT',.27,m.math('MULTIPLY',y,-.004)))); trk=m.math('MULTIPLY',m.ramp(tx,[(.0,1.),(.055,0.)]),.35)
        dry=m.math('MAXIMUM',dry,trk)
        rough=m.math('ADD',m.math('ADD',.035,m.math('MULTIPLY',dry,.13)),m.math('MULTIPLY',m.math('SUBTRACT',scr2,.4),.07))
    else: rough=m.math('ADD',.13 if mode!='dark' else .3,m.math('MULTIPLY',m.math('SUBTRACT',m.math('ADD',scr2,sm),.7),.16))
    h=m.math('ADD',m.math('MULTIPLY',gp,1.),m.math('MULTIPLY',scr,.05*wear)); wave=m.noise(m.mapv(p,(5,.7,1)),1,2)
    nb=m.bump(h,.12,.0006,m.bump(wave,.06,.004))
    m.bsdf(Base_Color=col,Roughness=m.math('MAXIMUM',rough,.02),Specular_IOR_Level=.5,Coat_Weight=.6,Coat_Roughness=m.math('MAXIMUM',m.math('MULTIPLY',rough,.6),.015),Normal=nb)
    MATS[name]=m.m; return m.m
def pinmat():
    if 'pin' in MATS: return MATS['pin']
    m=N('pin'); p=m.n('TexCoord').outputs['Object']; sp=m.n('SeparateXYZ'); m.set(sp.inputs[0],p); z=sp.outputs[2]
    oi=m.n('ObjectInfo').outputs['Random']; ad=m.n('VectorMath',operation='ADD'); m.set(ad.inputs[0],p); m.set(ad.inputs[1],m.math('MULTIPLY',oi,9))
    n=m.noise(ad,14,6,.7); sc=m.noise(m.mapv(ad,(30,30,140)),1,4,.75)
    band=lambda a,b:m.math('MULTIPLY',m.math('GREATER_THAN',z,a),m.math('LESS_THAN',z,b))
    st=m.math('MAXIMUM',band(.2585,.2665),band(.2715,.2795))
    c=m.mix(st,(.86,.84,.78),(.56,.018,.014)); belly=m.math('MULTIPLY',band(.07,.17),m.ramp(sc,[(.56,0.),(.70,1.)])); c=m.mix(m.math('MULTIPLY',belly,.55),c,(.22,.2,.19))
    c=m.mix(m.ramp(n,[(.45,0.),(.8,.35)]),c,(.62,.56,.45)); base=m.math('LESS_THAN',z,.012); c=m.mix(base,c,(.10,.09,.08))
    m.bsdf(Base_Color=c,Roughness=m.math('ADD',.13,m.math('MULTIPLY',belly,.3)),Subsurface_Weight=.12,Subsurface_Radius=(.01,.008,.005),Subsurface_Scale=.4,Coat_Weight=.7,Coat_Roughness=.05,Normal=m.bump(sc,.08,.0006)); MATS['pin']=m.m; return m.m
BALLS={'corrientes':((.004,.045,.052),(.62,.03,.018),(.92,.60,.24)),'caucho':((.012,.012,.013),(.02,.02,.021),(.03,.03,.03)),'marea':((.01,.05,.22),(.02,.30,.42),(.75,.85,.88)),'granate':((.16,.004,.012),(.42,.01,.02),(.8,.35,.12)),'hueso':((.72,.62,.45),(.85,.78,.62),(.5,.12,.05)),'mandarina':((.75,.16,.01),(.9,.38,.03),(.95,.75,.4)),'jade':((.01,.16,.08),(.05,.38,.2),(.7,.85,.5))}
def ballmat(k):
    if 'ball'+k in MATS: return MATS['ball'+k]
    a,b,c=BALLS[k]; m=N('ball'+k); p=m.n('TexCoord').outputs['Object']
    n=m.noise(m.mapv(p,(1,1.3,1)),8,8,.55,2.6); n2=m.noise(p,15,6,.6,3.5)
    if k=='caucho':
        m.bsdf(Base_Color=m.mix(.5,a,m.ramp(n,[(.3,.01),(.7,.05)])),Roughness=m.math('ADD',.27,m.math('MULTIPLY',n2,.15)),Coat_Weight=.15)
    else:
        col=m.ramp(n,[(.30,a),(.46,a),(.55,b),(.66,b),(.74,a)]); vein=m.ramp(n2,[(.485,0.),(.5,1.),(.515,0.)]); col=m.mix(m.math('MULTIPLY',vein,.8),col,c)
        ring=m.noise(m.mapv(p,(3,3,260)),1,3,.7)
        m.bsdf(Base_Color=col,Metallic=m.ramp(n,[(.5,0.),(.62,.45)]),Roughness=m.math('ADD',.10,m.math('MULTIPLY',ring,.13)),Coat_Weight=1.,Coat_Roughness=.03,Coat_IOR=1.55,Normal=m.bump(ring,.03,.0004))
    MATS['ball'+k]=m.m; return m.m
def skinmat(tone='claro'):
    if 'skin'+tone in MATS: return MATS['skin'+tone]
    A={'claro':((.47,.245,.155),(.40,.155,.10)),'medio':((.38,.19,.105),(.30,.115,.065)),'oscuro':((.13,.058,.032),(.10,.035,.02))}[tone]
    m=N('skin'+tone); p=m.n('TexCoord').outputs['Object']; n=m.noise(p,34,6,.6); n2=m.noise(p,9,3)
    c=m.mix(m.ramp(n,[(.35,0.),(.7,1.)]),*A); c=m.mix(m.ramp(n2,[(.4,0.),(.75,.35)]),c,A[1])
    at=m.n('Attribute',attribute_name='nail').outputs[2]; at2=m.n('Attribute',attribute_name='red').outputs[2]
    c=m.mix(m.math('MULTIPLY',at2,.55),c,(A[1][0]*1.05,A[1][1]*.62,A[1][2]*.62)); c=m.mix(m.math('MULTIPLY',at,.55),c,(A[0][0]*1.15,A[0][1]*1.05,A[0][2]*1.05))
    v=m.n('TexVoronoi',feature='DISTANCE_TO_EDGE'); m.set(v.inputs['Vector'],p); v.inputs['Scale'].default_value=720
    w=m.noise(m.mapv(p,(1,1,1)),160,4,.6); h=m.math('ADD',m.math('MULTIPLY',m.ramp(v.outputs[0],[(0,0.),(.2,1.)]),.5),w)
    r=m.math('SUBTRACT',m.math('ADD',.40,m.math('MULTIPLY',n,.16)),m.math('MULTIPLY',at,.24))
    m.bsdf(Base_Color=c,Roughness=r,Subsurface_Weight=.22,Subsurface_Radius=(.012,.0045,.0022),Subsurface_Scale=.7,Specular_IOR_Level=.45,Normal=m.bump(h,.28,.0006)); MATS['skin'+tone]=m.m; return m.m
def cloth(name,col,sheen=.4,rough=.75,scale=1400,satin=False,stripes=None,band=None):
    if name in MATS: return MATS[name]
    m=N(name); p=m.n('TexCoord').outputs['Object']; n=m.noise(p,11,5)
    w=m.n('TexWave',wave_type='BANDS',bands_direction='DIAGONAL'); m.set(w.inputs['Vector'],p); w.inputs['Scale'].default_value=scale/4; w.inputs['Distortion'].default_value=1.
    c=m.mix(.5,col,m.ramp(n,[(.3,.6),(.75,1.2)]),'MULTIPLY')
    if band:
        q=m.n('Attribute',attribute_name='banda').outputs[2]; f=m.math('LESS_THAN',m.math('ABSOLUTE',q),.055); rb=m.math('LESS_THAN',m.math('ABSOLUTE',m.math('SUBTRACT',m.math('ABSOLUTE',q),.063)),.0035); c=m.mix(m.math('MAXIMUM',f,rb),c,band)
    k=dict(Base_Color=c,Roughness=rough,Sheen_Weight=sheen,Sheen_Roughness=.4,Normal=m.bump(w.outputs[1],.12 if satin else .3,.0004))
    if satin: k.update(Roughness=.34,Anisotropic=.6,Specular_IOR_Level=.6,Sheen_Weight=.15)
    m.bsdf(**k); MATS[name]=m.m; return m.m
# ---------- geometría
def obj(name,v,f,mat=None,smooth=False,parent=None):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(map(float,q)) for q in v],[],f); me.update()
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    if mat: me.materials.append(mat)
    if smooth: me.shade_smooth()
    return o
def box(x0,x1,y0,y1,z0,z1,mat,name='b',bev=0):
    c=((x0+x1)/2,(y0+y1)/2,(z0+z1)/2); a,b,d=(x1-x0)/2,(y1-y0)/2,(z1-z0)/2
    v=[(sx*a,sy*b,sz*d) for sx in(-1,1) for sy in(-1,1) for sz in(-1,1)]
    f=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]; o=obj(name,v,f,mat); o.location=c
    if bev: m=o.modifiers.new('b','BEVEL'); m.width=bev; m.segments=3; o.data.shade_smooth(); 
    return o
def plane(x0,x1,z0,z1,y,mat,name='p',uv=True,flip=False):
    o=obj(name,[(x0,y,z0),(x1,y,z0),(x1,y,z1),(x0,y,z1)],[(0,1,2,3)],mat); l=o.data.uv_layers.new()
    for i,q in enumerate([(0,0),(1,0),(1,1),(0,1)]): l.data[i].uv=(1-q[0],q[1]) if flip else q
    return o
def lathe(name,prof,mat,seg=48,smooth=True):
    v=[];f=[]
    for r,z in prof:
        for i in range(seg): a=2*math.pi*i/seg; v.append((r*math.cos(a),r*math.sin(a),z))
    for j in range(len(prof)-1):
        for i in range(seg): k=(i+1)%seg; f.append((j*seg+i,j*seg+k,(j+1)*seg+k,(j+1)*seg+i))
    f.append(tuple(reversed(range(seg)))); f.append(tuple((len(prof)-1)*seg+i for i in range(seg)))
    return obj(name,v,f,mat,smooth)
def sphere(r,loc,mat,name='s',seg=64):
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=seg,v_segments=seg//2,radius=r); me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.shade_smooth()
    if mat: me.materials.append(mat)
    o=bpy.data.objects.new(name,me); o.location=loc; bpy.context.scene.collection.objects.link(o); return o
from scipy.interpolate import PchipInterpolator
def pinprof(duck=False):
    h=[0,.4,.75,2.25,3.375,4.5,5.875,7.25,8.625,9.375,10,10.875,11.75,12.625,13.5]; d=[2.0,2.25,2.828,3.906,4.51,4.766,4.563,3.703,2.472,1.965,1.797,1.87,2.094,2.406,2.547]
    f=PchipInterpolator(h,d); z=np.linspace(0,13.5,56); p=[(f(q)/2*IN,q*IN) for q in z]
    r=1.273; p+=[(r*math.cos(a)*IN,(13.5+1.5*math.sin(a))*IN) for a in np.linspace(.06,math.pi/2-.03,14)]
    if duck: p=[(a*1.0*.868,b*.63) for a,b in p]
    return p
def pinmesh(duck=False):
    k='pin'+str(duck)
    if k not in MESH:
        o=lathe(k,pinprof(duck),pinmat(),56); MESH[k]=o.data; bpy.data.objects.remove(o)
    return MESH[k]
def pinspots():
    s=12*IN; q=s*math.sqrt(3)/2; return [(( j-i/2)*s,HP+i*q) for i in range(4) for j in range(i+1)]
def pin(x,y,z=0,rot=None,duck=False):
    o=bpy.data.objects.new('Pin',pinmesh(duck)); o.location=(x,y,z); bpy.context.scene.collection.objects.link(o)
    if rot is not None: o.rotation_mode='QUATERNION'; o.rotation_quaternion=rot
    else: o.rotation_euler=(0,0,random.random()*6)
    return o
def ball(k,loc,rot=None,holes=None,r=.10795,name='Ball'):
    o=sphere(r,(0,0,0),ballmat(k),name,128)
    if holes is None: holes=[(Vector((.012,-.03,1)).normalized()*r,.0125),(Vector((-.13,-.03,1)).normalized()*r,.0122),(Vector((-.05,-.78,.72)).normalized()*r,.0145)]; holes=[(Vector(p)*1.1,Vector(p)*.45,q) for p,q in holes]
    if holes:
        dark=simple('hoyo',(.006,.006,.007),.6)
        for a,b,q in holes:
            a,b=Vector(a),Vector(b); d=(b-a).normalized(); a2=a-d*.05; b2=b+d*.012
            bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=40,radius1=q,radius2=q,depth=(b2-a2).length); me=bpy.data.meshes.new('h'); bm.to_mesh(me); bm.free(); me.materials.append(dark); me.shade_smooth()
            h=bpy.data.objects.new('h',me); h.location=(a2+b2)/2; h.rotation_mode='QUATERNION'; h.rotation_quaternion=d.to_track_quat('Z','Y'); bpy.context.scene.collection.objects.link(h)
            md=o.modifiers.new('x','BOOLEAN'); md.object=h; md.operation='DIFFERENCE'; md.solver='EXACT'; md.material_mode='TRANSFER'; h.hide_render=True; h.hide_viewport=False
        bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me
        for h in [q for q in bpy.context.scene.objects if q.name.startswith('h') and q.type=='MESH' and q.hide_render]: bpy.data.objects.remove(h)
        md=o.modifiers.new('b','BEVEL'); md.width=.0012; md.segments=2; md.limit_method='ANGLE'; md.angle_limit=.7
    o.location=loc
    if rot is not None: o.rotation_mode='QUATERNION'; o.rotation_quaternion=rot
    return o
# ---------- pista
def lane(cx,oil=True,arrows=True,deck=True,mat='lane',approach=True,y1=19.25,gutter=True):
    o=obj('Lane',[(-LW/2,0,0),(LW/2,0,0),(LW/2,y1,0),(-LW/2,y1,0)],[(0,1,2,3)],wood('lane')); o.location.x=cx
    d=simple('inlay',(.05,.018,.008),.12,coat=.6)
    if arrows:
        for i in range(-3,4):
            x=cx+i*5*LW/39; y=4.86-abs(i)*.18; w=.016; obj('ar',[(x-w,y-.15,.0004),(x+w,y-.15,.0004),(x,y,.0004)],[(0,1,2)],d)
        for i in(3,5,8,11,14): 
            for s in(-1,1): disc(cx+s*(LW/2-(i-.5)*LW/39),2.1,.0095,d)
    box(cx-LW/2,cx+LW/2,-.012,.012,-.01,.0006,simple('foul',(.012,.012,.012),.3),'foul')
    if gutter:
        g=simple('canaleta',(.035,.038,.04),.28,coat=.3)
        for s in(-1,1):
            v=[];f=[];n=14
            for k in range(n+1):
                a=math.pi*k/n; X=cx+s*(LW/2+GW/2)-math.cos(a)*GW/2; Z=-.004-math.sin(a)*.085; v+=[(X,0,Z),(X,19.9,Z)]
            for k in range(n): f.append((2*k,2*k+2,2*k+3,2*k+1))
            obj('gut',v,f,g,True)
def disc(x,y,r,mat,z=.0004,n=20): return obj('d',[(x+r*math.cos(2*math.pi*i/n),y+r*math.sin(2*math.pi*i/n),z) for i in range(n)],[tuple(range(n))],mat)
def approach(x0,x1,y0=-4.9):
    o=obj('App',[(x0,y0,0),(x1,y0,0),(x1,0,0),(x0,0,0)],[(0,1,2,3)],wood('app','app'))
def area(loc,size,power,col=(1,.8,.6),rot=(0,0,0),sy=None,cam=False,spread=None):
    l=bpy.data.lights.new('A','AREA'); l.energy=power; l.color=col; l.size=size
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    if spread: l.spread=spread
    o=bpy.data.objects.new('A',l); o.location=loc; o.rotation_euler=rot; o.visible_camera=cam; bpy.context.scene.collection.objects.link(o); return o
def globe(x,y,z,st=9,r=.135,col=(1,.72,.43),ceil=3.05,cord=True):
    m=emis('globo%g'%st,col,st); m.cycles.emission_sampling='NONE'; s=sphere(r,(x,y,z),m,'Globe',40); s.visible_shadow=False; s.visible_diffuse=False
    l=bpy.data.lights.new('L','POINT'); l.energy=st*4*math.pi*r*r*math.pi*GPOW; l.color=col; l.shadow_soft_size=r; lo=bpy.data.objects.new('L',l); lo.location=(x,y,z); lo.visible_glossy=False; bpy.context.scene.collection.objects.link(lo)
    br=simple('laton',(.55,.33,.11),.25,1)
    c=lathe('cap',[(.05,0),(.055,.02),(.03,.05),(.012,.07)],br,24); c.location=(x,y,z+r-.012)
    if cord: box(x-.004,x+.004,y-.004,y+.004,z+r,ceil,br)
    return s
def ballreturn(cx,y=-2.3,seed=1,keys=None):
    pe=simple('esmalte',PE,.16,coat=1.); cr=simple('cromo',(.7,.7,.7),.08,1); rnd=random.Random(seed)
    b=box(cx-.24,cx+.24,y-.75,y+.75,.0,.52,pe,'ret',.09); box(cx-.27,cx+.27,y-.8,y+.8,.50,.56,cr,'ret',.025); 
    for s in(-1,1): box(cx+s*.255-.012,cx+s*.255+.012,y-.78,y+.78,.60,.625,cr,'r',.01)
    ks=keys or ['caucho','granate','marea','mandarina','jade','hueso','corrientes']; rnd.shuffle(ks) if not keys else None
    for i in range(6): 
        q=Euler((rnd.uniform(-1,1),rnd.uniform(-1,1),rnd.uniform(0,6))).to_quaternion()
        ball(ks[i%len(ks)],(cx+(.112 if i%2 else -.112),y-.55+(i//2)*.24+(.06 if i%2 else 0),.56+.108),q)
def tile_mat(name,col,grout=(.25,.24,.22),scale=1.,bw=.15,bh=.075,rough=.08,var=.35,off=.5):
    if name in MATS: return MATS[name]
    m=N(name); u=m.n('UVMap'); b=m.n('TexBrick',offset=off); m.set(b.inputs['Vector'],u); b.inputs['Scale'].default_value=1; b.inputs['Brick Width'].default_value=bw; b.inputs['Row Height'].default_value=bh; b.inputs['Mortar Size'].default_value=.0028; b.inputs['Mortar Smooth'].default_value=.6
    m.set(b.inputs['Color1'],col); m.set(b.inputs['Color2'],tuple(c*(1-var) for c in col)); m.set(b.inputs['Mortar'],grout); b.inputs['Bias'].default_value=-.2
    p=m.n('TexCoord').outputs['Object']; n=m.noise(p,1.6,7,.7); c=m.mix(m.ramp(n,[(.45,0.),(.85,.5)]),b.outputs[0],tuple(q*.35 for q in col))
    inv=m.math('SUBTRACT',1,b.outputs[1]); w=m.noise(p,9,2)
    m.bsdf(Base_Color=c,Roughness=m.math('ADD',rough,m.math('MULTIPLY',b.outputs[1],.6)),Coat_Weight=m.math('MULTIPLY',inv,.6),Normal=m.bump(inv,.5,.002,m.bump(w,.12,.01))); MATS[name]=m.m; return m.m
def wallx(x,y0,y1,z0,z1,mat):
    o=obj('w',[(x,y0,z0),(x,y1,z0),(x,y1,z1),(x,y0,z1)],[(0,1,2,3)],mat); l=o.data.uv_layers.new()
    for i,q in enumerate([(y0,z0),(y1,z0),(y1,z1),(y0,z1)]): l.data[i].uv=q
    return o
def uvbox(o,s=1):
    l=o.data.uv_layers.new()
    for p in o.data.polygons:
        n=p.normal; a=max(range(3),key=lambda i:abs(n[i]))
        for li in p.loop_indices:
            v=o.data.vertices[o.data.loops[li].vertex_index].co+o.location; l.data[li].uv={0:(v.y,v.z),1:(v.x,v.z),2:(v.x,v.y)}[a]
# ---------- sedes
def subsuelo(n=3,pins=True,score=None,skip_pins=(),returns=True,globes=9,mural_e=.40,own=0,dim=1.):
    X=(n+.5)*PITCH; H=3.05
    tex.mural(lanes=2*n+1,W=800*(2*n+1)); 
    approach(-X-.6,X+.6); 
    for i in range(-n,n+1):
        lane(i*PITCH); 
        if pins and i!=own: 
            for x,y in pinspots(): pin(i*PITCH+x,y)
    if pins:
        for k,(x,y) in enumerate(pinspots()):
            if k+1 not in skip_pins: pin(own*PITCH+x,y)
    dv=simple('divisor',PE,.2,coat=1.); br=simple('laton',(.55,.33,.11),.25,1); dw=wood('nogal','dark')
    for i in range(-n,n+2):
        x=(i-.5)*PITCH; w=(PITCH-LW-2*GW)/2; box(x-w,x+w,0,17.35,-.1,.035,dv,'div',.012); box(x-.004,x+.004,.02,17.35,.034,.0385,br)
        box(x-w,x+w,17.35,20.2,-.1,.75,simple('kick',(.008,.038,.041),.55,wear=.35),'kick')
    # pozo
    box(-X,X,19.95,20.2,-.3,1.,simple('telon',(.012,.012,.014),.95),'pit'); box(-X,X,19.25,20.2,-.32,-.12,simple('telon',(.012,.012,.014),.95))
    # enmascarador con mural
    m=image('mural','mural',.35,mural_e*dim,.3); m.cycles.emission_sampling='NONE'; plane(-X,X,.66,.66+2*X/(2*n+1)*1.25,17.42,m); fr=simple('marco',(.03,.03,.032),.3,.6)
    box(-X,X,17.38,17.45,.60,.665,br,'zoc',.01); box(-X,X,17.43,17.6,.62,H,fr)
    for i in range(-n,n+1): area((i*PITCH,17.75,.74),LW*.95,26*dim,(1,.93,.82),(math.radians(28),0,0),.18)
    area((0,16.6,2.95),2*X,90*dim,(1,.78,.55),(math.radians(28),0,0),.15)
    # cielorraso: casetonado de hormigón
    co=simple('hormigon',(.30,.27,.235),.85,bump=.4,bscale=60,wear=.6); box(-X-.6,X+.6,-9,20,H,H+.1,co)
    for k in range(-3,7): y=k*2.9+.6; box(-X-.6,X+.6,y-.14,y+.14,H-.34,H,co,'viga',.012)
    for i in range(-n,n+2): x=(i-.5)*PITCH; box(x-.09,x+.09,-9,17.4,H-.2,H,co,'viga',.012)
    # paredes
    t=tile_mat('azulejo',(.018,.16,.155),(.09,.1,.09),bw=.075,bh=.2,off=0)
    for s in(-1,1):
        wallx(s*(X+.55),-9,20,0,1.9,t); wallx(s*(X+.549),-9,20,1.9,H,wood('nogal','dark')); box(s*(X+.54)-.02,s*(X+.54)+.02,-9,20,1.88,1.93,br,'mold',.006)
        box(min(s*X,s*(X+.55)),max(s*X,s*(X+.55)),0,20,-.05,.12,co)
        for k in range(-3,7):
            y=k*2.9+.6; c=lathe('col',[(.17,0),(.17,H)],tile_mat('azulejo2',(.55,.47,.34),(.2,.19,.16),bw=.05,bh=.05,off=0),32); c.location=(s*(X+.35),y,0); uvcyl(c,.17)
    for i in range(-n,n+2):
        for k in range(6): globe((i-.5)*PITCH,1.1+k*2.75,2.42,globes*dim)
    if returns:
        for i in range(-n,n+2):
            if (i+n)%2==0: ballreturn((i-.5)*PITCH,y=-1.75,seed=i+7)
    if score:
        asp=tex.score('score',score); w=1.5; h=w/asp; y=5.2; z=2.02
        o=plane(own*PITCH-w/2,own*PITCH+w/2,z,z+h,y,image('score','score',.35,.9)); box(own*PITCH-w/2-.03,own*PITCH+w/2+.03,y+.004,y+.16,z-.03,z+h+.03,fr,'tab',.02)
        for s in(-1,1): box(own*PITCH+s*w*.4-.008,own*PITCH+s*w*.4+.008,y+.05,y+.07,z+h,H,br)
    area((0,-6,2.9),8,70*dim,(1,.74,.5),(0,0,0),2.); world((.03,.022,.016),.5*dim)
def uvcyl(o,r):
    l=o.data.uv_layers.new()
    for p in o.data.polygons:
        a0=None
        for li in p.loop_indices:
            v=o.data.vertices[o.data.loops[li].vertex_index].co; a=math.atan2(v.y,v.x)
            if a0 is None:a0=a
            if a-a0>3:a-=2*math.pi
            if a-a0<-3:a+=2*math.pi
            l.data[li].uv=(a*r,v.z)
def world(col,st):
    w=bpy.data.worlds.new('W'); bpy.context.scene.world=w
    try: w.use_nodes=True
    except Exception: pass
    t=w.node_tree; b=t.nodes.get('Background') or t.nodes.new('ShaderNodeBackground'); b.inputs[0].default_value=(*col,1); b.inputs[1].default_value=st
    if not t.nodes.get('World Output'): o=t.nodes.new('ShaderNodeOutputWorld'); t.links.new(b.outputs[0],o.inputs[0])
    return w
# ---------- cuerpo a Blender
def body(H,mats,name='Body',keep=None,sub=1,hide=None):
    X=H.verts(); b=human.base(); F=[f for f,g in zip(b['F'],b['G']) if g=='body']; dom=H.W.argmax(1)
    if keep: ks={H.ix[k] for k in keep}; F=[f for f in F if all(dom[i] in ks for i in f)]
    if hide is not None: F=[f for f in F if not hide(f)]
    u=sorted({i for f in F for i in f}); mp={i:k for k,i in enumerate(u)}
    o=obj(name,X[u],[tuple(mp[i] for i in f) for f in F],mats,True); 
    nail=np.zeros(len(H.V)); red=np.zeros(len(H.V))
    for s in('Right','Left'):
        n=H.finger_axes(s)
        for f in('Index','Middle','Ring','Pinky','Thumb'):
            k=f'{s}Hand{f}3'; a=H.head[k]; d=H.tail[k]-a; L=np.linalg.norm(d); d=d/L; m=H.W[:,H.ix[k]]>.5
            up=-n if f!='Thumb' else -human.nz(np.cross(np.cross(d,n),d))*.4+human.nz(np.cross(d,n))*(0)
            q=H.V-a; t=q@d/L; h=(q-np.outer(q@d,d))@human.nz(-n if f!='Thumb' else -n); r=np.linalg.norm(q-np.outer(q@d,d),axis=1)+1e-9
            nail[m&(t>.42)&(t<1.05)&(h/r>.72)]=1; red[m&(t>.3)]=.8
            for j in(1,2,3): q=np.linalg.norm(H.V-H.head[f'{s}Hand{f}{j}'],axis=1); red=np.maximum(red,np.clip(1-q/.013,0,1)*.7)
    for nm,a in(('nail',nail),('red',red)):
        at=o.data.attributes.new(nm,'FLOAT','POINT'); at.data.foreach_set('value',a[u].astype('f'))
    if sub: m=o.modifiers.new('s','SUBSURF'); m.levels=m.render_levels=sub
    return o
def garment(H,mat,sel,off=.012,name='Cloth',thick=.0025,wr=.008,wscale=9,sub=2,seed=0,smooth=2,snap=None,paint=None,mat2=None):
    """Prenda desde la malla auxiliar de MakeHuman, con holgura, arrugas y espesor. sel(centro_reposo,hueso)->bool"""
    b=human.base(); dom=H.W.argmax(1); nm=H.order
    F=[f for f,g in zip(b['F'],b['G']) if g=='helper-tights' and sel(H.V[f].mean(0),nm[np.bincount(dom[f]).argmax()])]
    V0=H.V
    if snap:
        from collections import Counter
        E=Counter(tuple(sorted((f[i],f[(i+1)%len(f)]))) for f in F for i in range(len(f))); H.V=V0.copy()
        for i in {i for e,c in E.items() if c==1 for i in e}: H.V[i]=snap(V0[i],nm[dom[i]])
    X=H.verts(); H.V=V0
    u=sorted({i for f in F for i in f}); mp={i:k for k,i in enumerate(u)}
    o=obj(name,X[u],[tuple(mp[i] for i in f) for f in F],mat,True)
    if paint:
        at=o.data.attributes.new('banda','FLOAT','POINT'); at.data.foreach_set('value',np.array([paint(V0[i]) for i in u],'f'))
    if smooth: m=o.modifiers.new('sm','SMOOTH'); m.factor=.5; m.iterations=smooth
    m=o.modifiers.new('d','DISPLACE'); m.strength=off; m.mid_level=0
    m=o.modifiers.new('s','SUBSURF'); m.levels=m.render_levels=sub
    if wr:
        t=bpy.data.textures.new('w%d'%seed,'CLOUDS'); t.noise_scale=1/wscale; t.noise_depth=3; t.noise_type='SOFT_NOISE'
        m=o.modifiers.new('w','DISPLACE'); m.texture=t; m.strength=wr*2; m.mid_level=.5; m.texture_coords='GLOBAL'
    m=o.modifiers.new('t','SOLIDIFY'); m.thickness=thick; m.offset=1
    return o
def shoe(H,side,mat,sole):
    from scipy.spatial import ConvexHull
    b=human.base(); X=H.verts(); k=[H.ix[side+'Foot'],H.ix[side+'ToeBase']]; dom=H.W.argmax(1); I=[i for i in range(13380) if dom[i] in k and H.V[i,2]<.105*H.k/1.]
    P=X[I]; c=P.mean(0); P=c+(P-c)*np.array([1.13,1.07,1.12]); h=ConvexHull(P)
    u=sorted({i for f in h.simplices for i in f}); mp={i:j for j,i in enumerate(u)}
    o=obj('shoe',P[u],[tuple(mp[i] for i in f) for f in h.simplices],mat,True); bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free(); o.data.shade_smooth()
    m=o.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=.006; m.use_smooth_shade=True; m=o.modifiers.new('s','SMOOTH'); m.iterations=8
    return o
def hair(o,H,col=(.018,.010,.006),length=.035,count=2600,top=None,kids=22,seed=1,rough=.02):
    g=o.vertex_groups.new(name='h'); X=H.verts(); b=human.base(); hd=H.head['Head']; topz=H.V[:13380,2].max(); u=o.data.vertices
    F=[f for f,gg in zip(b['F'],b['G']) if gg=='body']; ids=sorted({i for f in F for i in f})
    # recuperar índice original por posición
    from scipy.spatial import cKDTree
    tr=cKDTree(X[:13380]); P=np.array([v.co[:] for v in u]); _,ix=tr.query(P)
    hh=topz-hd[2]
    for k,i in enumerate(ix):
        q=H.V[i]; z=(q[2]-hd[2])/hh; y=(q[1]-hd[1]); 
        line=.80-(.0 if y>.03 else .62*min(1,(.03-y)/.055))
        side=abs(q[0]); 
        if z>line and z>.12 and not(side>.068 and z<.55 and y>-.04): g.add([k],1,'REPLACE')
    m=o.modifiers.new('hair','PARTICLE_SYSTEM'); ps=m.particle_system; s=ps.settings; s.type='HAIR'; s.count=count; s.hair_length=length; s.hair_step=5; ps.vertex_group_density='h'
    s.child_type='INTERPOLATED'; s.rendered_child_count=kids; s.child_percent=2; s.root_radius=.35; s.tip_radius=.1; s.radius_scale=.0011 if hasattr(s,'radius_scale') else 1; s.roughness_1=rough; s.roughness_2=rough*.6; s.clump_factor=.35; s.normal_factor=.012; s.tangent_factor=0; ps.seed=seed; s.effector_weights.gravity=.4
    mt=N('pelo%d'%seed); hb=mt.n('BsdfHairPrincipled'); 
    try: hb.parametrization='COLOR'; mt.set(hb.inputs['Color'],col); hb.inputs['Roughness'].default_value=.35
    except Exception as e: print(e)
    mt.t.links.new(hb.outputs[0],mt.out.inputs[0]); o.data.materials.append(mt.m); s.material=len(o.data.materials)
# ---------- cámara y render
def cam(loc,look,lens=24,fstop=None,focus=None,roll=0,shift=(0,0)):
    c=bpy.data.cameras.new('C'); c.lens=lens; c.sensor_width=36; c.clip_start=.01; c.clip_end=5000; o=bpy.data.objects.new('C',c); o.location=loc
    d=Vector(look)-Vector(loc); q=d.to_track_quat('-Z','Y'); o.rotation_euler=(q@Euler((0,0,math.radians(roll))).to_quaternion()).to_euler()
    c.shift_x,c.shift_y=shift
    if fstop: c.dof.use_dof=True; c.dof.aperture_fstop=fstop; c.dof.focus_distance=focus if isinstance(focus,(int,float)) else (Vector(focus)-Vector(loc)).length
    bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera=o; return o
def render(name,spp=96,exp=0.,scale=100,look='AgX - Medium High Contrast',blur=None,w=1600,h=900,bounce=4):
    s=bpy.context.scene; s.render.engine='CYCLES'; s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=scale
    c=s.cycles; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.06; c.use_denoising=True
    try: c.denoiser='OPENIMAGEDENOISE'
    except Exception as e: print('sin OIDN',e)
    c.max_bounces=bounce; c.diffuse_bounces=2; c.glossy_bounces=3; c.transmission_bounces=4; c.sample_clamp_indirect=4; c.caustics_reflective=False; c.caustics_refractive=False; c.use_light_tree=True
    s.render.use_motion_blur=bool(blur); 
    if blur: s.render.motion_blur_shutter=blur
    s.view_settings.view_transform='AgX'
    try: s.view_settings.look=look
    except Exception: pass
    s.view_settings.exposure=exp; s.render.image_settings.file_format='PNG'; s.render.filepath=O+name+'.png'; s.render.use_persistent_data=False
    import time; t=time.time(); bpy.ops.render.render(write_still=True); print('RENDER',name,round(time.time()-t),'s',flush=True)
