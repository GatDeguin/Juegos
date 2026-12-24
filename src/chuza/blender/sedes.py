from lib import *
from pov import *
def fondo(X=6.9):
    """Contrafrente del subsuelo: mostrador, zapatero y escalera."""
    nog=wood('nogal','dark'); br=simple('laton',(.55,.33,.11),.25,1); rnd=random.Random(4)
    box(-X,X,-9.2,-9,0,3.05,tile_mat('azulejo',(.018,.16,.155),(.09,.1,.09),bw=.075,bh=.2,off=0),'pf')
    for i in range(12):
        for j in range(5):
            x=-3.1+i*.52; z=.95+j*.36; box(x,x+.5,-8.98,-8.6,z,z+.02,nog); box(x-.01,x+.01,-8.98,-8.6,z,z+.36,nog)
            if rnd.random()<.8:
                c=rnd.choice([CH,CREAM,PE,(.35,.16,.05),(.02,.02,.02)]); m=simple('zap%d'%(int(c[0]*999)),c,.4)
                for s in(0,.17): b=box(x+.08+s,x+.2+s,-8.95,-8.64,z+.02,z+.12,m,'zap',.03)
    box(-3.4,3.4,-7.6,-7.0,0,1.05,nog,'most',.02); box(-3.5,3.5,-7.7,-6.9,1.05,1.1,br,'tapa',.01)
    for x in(-2.4,-.8,.8,2.4): globe(x,-7.6,2.35,9)
    box(-X,X,-9.2,-4.9,-.06,0,simple('granito',(.24,.22,.19),.2,coat=.4,wear=.7,bump=.1,bscale=500),'piso')
def silla(x,y,a,col=CH):
    m=simple('sky%d'%int(col[0]*99),col,.35,coat=.3); cr=simple('cromo',(.7,.7,.7),.08,1)
    b=box(-.25,.25,-.24,.24,.42,.5,m,'as',.035); r=box(-.25,.25,-.27,-.20,.5,.92,m,'re',.035)
    for o in(b,r): 
        l=Vector(o.location); l.rotate(Euler((0,0,a))); o.location=l+Vector((x,y,0)); o.rotation_euler=(0,0,a)
    c=lathe('pie',[(.22,0),(.2,.02),(.025,.04),(.025,.42)],cr,32); c.location=(x,y,0)
def estacion(score=None,own=0,pins=True,duck=False):
    tex.mural('mural2',W=2400,H=1000,lanes=3,pal=((.86,.88,.84),(.02,.22,.12),(.93,.58,.05),(.70,.045,.03)))
    A,Z0,ZR=5.4,1.5,3.7   # semieje, arranque, flecha
    pts=[(-A,0),(-A,Z0)]+[(-A*math.cos(t),Z0+ZR*math.sin(t)) for t in np.linspace(.06,math.pi-.06,48)]+[(A,Z0),(A,0)]
    s=[0]; 
    for a,b in zip(pts,pts[1:]): s.append(s[-1]+math.dist(a,b))
    w=tile_mat('blanco',(.80,.80,.74),(.30,.30,.28),bw=.20,bh=.10,rough=.07,var=.12); g=tile_mat('verde',(.012,.14,.075),(.1,.12,.1),bw=.20,bh=.10,rough=.07,var=.4)
    v=[];f=[]
    for x,z in pts: v+=[(x,-10,z),(x,21,z)]
    n=len(pts)
    for i in range(n-1): f.append((2*i,2*i+1,2*i+3,2*i+2))
    o=obj('bov',v,f,w,True); l=o.data.uv_layers.new()
    for p in o.data.polygons:
        i=p.index
        for li,q in zip(p.loop_indices,[(-10,s[i]),(21,s[i]),(21,s[i+1]),(-10,s[i+1])]): l.data[li].uv=q
    # costillas verdes
    for y in np.arange(-8,20,4.):
        v=[];f=[]
        for x,z in pts: 
            c=np.array([0,1.5]); d=human.nz(c-np.array([x,z])); q=np.array([x,z])+d*.07; v+=[(q[0],y-.21,q[1]),(q[0],y+.21,q[1]),(x,y-.21,z),(x,y+.21,z)]
        for i in range(n-1): a=4*i;b=a+4; f+=[(a,a+1,b+1,b),(a+2,a,b,b+2),(a+1,a+3,b+3,b+1)]
        o=obj('cos',v,f,g); l=o.data.uv_layers.new()
        for p in o.data.polygons:
            i=p.index//3
            for li,q in zip(p.loop_indices,[(0,s[i]),(.42,s[i]),(.42,s[i+1]),(0,s[i+1])] if p.index%3==0 else [(0,s[i]),(.07,s[i]),(.07,s[i+1]),(0,s[i+1])]): l.data[li].uv=q
    co=simple('hormigon',(.30,.29,.27),.8,bump=.4,bscale=60,wear=.7); am=simple('linea',(.85,.50,.03),.5,wear=.6)
    for q in(-1,1):
        x0,x1=sorted((q*2.78,q*5.4)); b=box(x0,x1,0,17.4,-.1,.62,co,'and',.015); box(q*2.80-.0,q*2.80+q*.10 if q>0 else q*2.80-.0,0,17.4,.62,.624,am) if q>0 else box(q*2.80-.10,q*2.80,0,17.4,.62,.624,am)
        for y in(3.2,8.6,14): box(q*4.35-.25,q*4.35+.25,y-.9,y+.9,1.02,1.07,wood('nogal','dark'),'banco',.01); [box(q*4.35-.2,q*4.35+.2,y+k-.03,y+k+.03,.62,1.02,simple('hierro',(.03,.04,.04),.4,.6)) for k in(-.7,.7)]
        for y in(2.,10.):
            t=math.radians(16); tex.sign('pleno','PLENO',bg=(.012,.14,.075)); m=image('pleno','pleno',.2,.35)
            o=obj('cart',[(q*(A-.13),y+q*1.,1.75),(q*(A-.13),y-q*1.,1.75),(q*(A-.13),y-q*1.,2.1),(q*(A-.13),y+q*1.,2.1)],[(0,1,2,3)],m); l=o.data.uv_layers.new()
            for i,u in enumerate([(0,0),(1,0),(1,1),(0,1)]): l.data[i].uv=u
        # tubos fluorescentes
        e=emis('tubo',(.86,1.,.93),14); e.cycles.emission_sampling='NONE'
        for y in np.arange(-6,17,2.):
            t=box(q*3.25-.03,q*3.25+.03,y-.75,y+.75,4.02,4.07,e,'tubo',.02); t.visible_diffuse=False; box(q*3.25-.08,q*3.25+.08,y-.8,y+.8,4.08,4.13,simple('hierro',(.03,.04,.04),.4,.6)); area((q*3.25,y,4.0),.1,42,(.86,1.,.93),(0,math.radians(q*12),0),1.5).visible_glossy=False
    approach(-5.4,5.4); box(-5.4,5.4,-10,-4.9,-.06,0,co)
    for i in(-1,0,1):
        lane(i*PITCH)
        if pins: [pin(i*PITCH+x,y) for x,y in pinspots()]
    dv=simple('divisorE',(.012,.14,.075),.2,coat=1.); br=simple('laton',(.55,.33,.11),.25,1)
    for i in range(-1,3):
        x=(i-.5)*PITCH; w2=(PITCH-LW-2*GW)/2; box(x-w2,x+w2,0,17.35,-.1,.035,dv,'div',.012); box(x-w2,x+w2,17.35,20.2,-.1,.75,simple('kick',(.05,.05,.052),.45))
    box(-5.4,5.4,19.95,20.2,-.3,1.,simple('telon',(.012,.012,.014),.95)); box(-5.4,5.4,19.25,20.2,-.32,-.12,simple('telon',(.012,.012,.014),.95))
    m=image('mural2','mural2',.35,.35,.3); m.cycles.emission_sampling='NONE'; plane(-2.7,2.7,.66,2.91,17.42,m); box(-2.75,2.75,17.38,17.44,.6,.665,br,'z',.01)
    # muro de cierre con boca de túnel
    box(-5.4,5.4,17.5,17.7,.62,5.3,tile_mat('verde2',(.012,.14,.075),(.1,.12,.1),bw=.20,bh=.10,rough=.07,var=.4,off=.5),'cierre'); 
    for q in(-1,1): box(min(q*2.8,q*5.4),max(q*2.8,q*5.4),17.42,17.5,.62,5.3,simple('negro',(.004,.004,.004),.9))
    for i in(-1,0,1): area((i*PITCH,17.75,.74),LW*.95,30,(.95,1,.95),(math.radians(28),0,0),.18)
    # reloj
    r=lathe('reloj',[(.3,0),(.32,.03),(.32,.15),(.3,.18)],simple('hierro',(.03,.04,.04),.4,.6),48); r.rotation_euler=(math.pi/2,0,0); r.location=(0,7.1,3.55); d=lathe('esf',[(.28,0),(.28,.004)],emis('esfera',(1,.93,.78),2.2),48); d.rotation_euler=(math.pi/2,0,0); d.location=(0,6.918,3.55)
    for a,L,wd in((math.radians(-55),.15,.018),(math.radians(150),.23,.011)): h=box(-wd/2,wd/2,-.002,.002,-.03,L,simple('negro',(.004,.004,.004),.9)); h.location=(math.sin(a)*(L-.03)/2,6.91,3.55+math.cos(a)*(L-.03)/2); h.rotation_euler=(0,a,0)
    box(-.012,.012,6.99,7.01,3.86,5.2,br)
    if score:
        asp=tex.score('score2',score); w=1.5; h=w/asp; plane(-w/2,w/2,2.05,2.05+h,5.2,image('score2','score2',.35,.9)); box(-w/2-.03,w/2+.03,5.204,5.36,2.02,2.08+h,simple('hierro',(.03,.04,.04),.4,.6),'t',.02); [box(q*w*.4-.008,q*w*.4+.008,5.25,5.27,2.05+h,5.15,br) for q in(-1,1)]
    ballreturn(.9+1.8,y=-1.75,seed=5); ballreturn(-.9,y=-1.75,seed=8)
    world((.5,.6,.55),.05)
def salina(pins=True,hdr='/home/claude/repo/docs/tenis/belfast_sunset_puresky_2k.hdr',rotz=-124,st=.17,posts=True):
    sl=bpy.data.lights.new('S','SUN'); sl.energy=1.5; sl.angle=.02; sl.color=(1,.52,.24); so=bpy.data.objects.new('S',sl); so.rotation_euler=Vector((.16,-1,-.085)).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(so)
    w=world((0,0,0),1); t=w.node_tree; b=t.nodes['Background']; e=t.nodes.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(hdr); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(0,0,math.radians(rotz)); tc=t.nodes.new('ShaderNodeTexCoord'); t.links.new(tc.outputs['Generated'],mp.inputs[0]); t.links.new(mp.outputs[0],e.inputs[0]); t.links.new(e.outputs[0],b.inputs[0]); b.inputs[1].default_value=st
    m=N('sal'); p=m.n('TexCoord').outputs['Object']; ds=m.noise(p,.9,3,.5); q=m.n('VectorMath',operation='ADD'); m.set(q.inputs[0],p); m.set(q.inputs[1],m.math('MULTIPLY',ds,.45))
    v=m.n('TexVoronoi',feature='DISTANCE_TO_EDGE'); m.set(v.inputs['Vector'],q); v.inputs['Scale'].default_value=.62
    rid=m.ramp(v.outputs[0],[(0,1.),(.035,.55),(.09,0.)]); gr=m.noise(p,38,6,.7); big=m.noise(p,.07,4,.55)
    wet=m.ramp(m.math('SUBTRACT',big,m.math('MULTIPLY',rid,.22)),[(.36,0.),(.42,1.)]); 
    c=m.mix(rid,(.60,.57,.53),(.86,.84,.80)); c=m.mix(m.math('MULTIPLY',wet,.55),c,(.30,.29,.29)); 
    r=m.mix(wet,.55,.012); h=m.math('ADD',m.math('MULTIPLY',rid,1.),m.math('MULTIPLY',gr,.22)); h=m.mix(wet,h,.35)
    m.bsdf(Base_Color=c,Roughness=r,Specular_IOR_Level=.6,Coat_Weight=m.math('MULTIPLY',wet,1.),Coat_Roughness=.008,Normal=m.bump(h,.7,.03))
    obj('sal',[(-3000,-3000,-.14),(3000,-3000,-.14),(3000,3000,-.14),(-3000,3000,-.14)],[(0,1,2,3)],m.m)
    # cordones lejanos
    rnd=np.random.default_rng(3)
    for D,hh,c in((2600,150,(.16,.085,.10)),(2100,80,(.07,.035,.045))):
        n=260; xs=np.linspace(-2900,2900,n); z=np.zeros(n)
        for k in range(1,9): z+=np.interp(xs,np.linspace(-2900,2900,6*2**(k//1)+2),rnd.random(6*2**(k//1)+2))/1.75**k
        z=(z-z.min())/(z.max()-z.min())*hh+8; obj('cerro',[(x,D,-1) for x in xs]+[(x,D,q) for x,q in zip(xs,z)],[(i,i+1,n+i+1,n+i) for i in range(n-1)],simple('cerro%d'%D,c,1,wear=0))
    nog=wood('nogal','dark'); br=simple('laton',(.55,.33,.11),.25,1); lane(0); approach(-.78,.78,-4.7)
    for q in(-1,1): box(q*.78-.035,q*.78+.035,-4.7,20,-.14,.03,nog,'can',.008)
    box(-.78,.78,-4.74,-4.7,-.14,0,nog); box(-.78,.78,19.25,20.0,-.13,-.11,nog)
    for y in np.arange(-4,20,1.2): box(-.95,.95,y-.05,y+.05,-.14,-.09,nog)
    # respaldo: lona con anillos
    tex.mural('lona',W=1000,H=1000,lanes=1,pal=(CREAM,CH,PE,AM)); L=image('lona','lona',.8,.12); plane(-.95,.95,.62,2.52,20.05,L); box(-.95,.95,20.04,20.06,-.12,.60,simple('faldon',(.006,.035,.037),.9),'faldon'); [box(q*1.0-.03,q*1.0+.03,20.0,20.1,-.14,2.65,nog) for q in(-1,1)]; box(-1.05,1.05,20,20.1,2.54,2.61,nog)
    if pins: [pin(x,y) for x,y in pinspots()]
    if posts:
        for y in np.arange(.6,20,3.1):
            for q in(-1,1): box(q*1.25-.018,q*1.25+.018,y-.018,y+.018,-.14,1.10,nog); globe(q*1.25,y,1.2,16,r=.12,cord=False)
    area((0,17.3,1.6),1.,26,(1,.82,.6),(math.radians(35),0,0),.2)
# ---------- personas
def persona(H,top=CH,top2=CREAM,pant=(.02,.022,.03),shoes=(.30,.02,.015),tone='claro',haircol=(.02,.011,.006),hairlen=.035,long_sleeve=False,hairn=2600,seed=1,hidehair=False):
    arms=('LeftArm','RightArm'); fa=('LeftForeArm','RightForeArm'); tor=('Hips','Spine','Spine1','Spine2','LeftShoulder','RightShoulder','Neck')
    hz=H.V[:13380,2].max(); hip=H.head['Hips'][2]; nk=H.head['Neck']
    def t(c,s): a=H.head[s+'Arm'];b=H.head[s+'ForeArm'];d=b-a; return (c-a)@d/(d@d)
    def shirt(c,b):
        if b in arms: return t(c,'Left' if b[0]=='L' else 'Right')<(1.3 if long_sleeve else .62)
        if b in fa: return long_sleeve and np.linalg.norm(c-H.head[b.replace('Fore','')+''])<.0+.46
        return (b in tor+('LeftUpLeg','RightUpLeg') and c[2]>hip-.09 and c[2]<nk[2]+.045) 
    def pants(c,b): return b in('LeftUpLeg','RightUpLeg','LeftLeg','RightLeg') or (b in('Hips','Spine') and c[2]<hip-.035)
    def pz(c,b): return pants(c,b) and c[2]>.075
    def snap(c,b):
        c=c.copy()
        if b in arms:
            s=b[:-3]; a=H.head[s+'Arm'];d=H.head[s+'ForeArm']-a; q=(c-a)@d/(d@d); return c+d*((.60)-q) if abs(q-.6)<.25 and not long_sleeve else c
        if c[2]>nk[2]-.05 and b in tor: c[2]=nk[2]+.018-.42*(c[1]-nk[1]); return c  # cuello
        if c[2]<hip+.03 and b in tor+('LeftUpLeg','RightUpLeg'): c[2]=hip-.095
        return c
    b=body(H,skinmat(tone),sub=2,hide=None); 

    garment(H,cloth('cam%d'%seed,top,rough=.7,band=top2),shirt,off=.026,wr=.013,wscale=8,seed=seed*3,smooth=6,sub=3,snap=snap,paint=lambda c:c[0]); garment(H,cloth('pan%d'%seed,pant,rough=.85),pz,off=.012,wr=.013,wscale=8,seed=seed*3+1,smooth=6,sub=3)
    for s in('Left','Right'): shoe(H,s,simple('zapa%d'%seed,shoes,.35,coat=.4),None)
    if not hidehair: hair(b,H,haircol,hairlen,hairn,seed=seed)
    return b
def pose_release(H,at,side='Left',ang=0,trunk=42,swing=(.02,.72,-.45),prog=0):
    """Final del tiro. side: mano que lanza. Pie contrario adelante, deslizando."""
    o='Right' if side=='Left' else 'Left'; k=1 if side=='Right' else -1; H.reset(); x,y=at
    leg=np.linalg.norm(H.head['RightLeg']-H.head['RightUpLeg'])+np.linalg.norm(H.head['RightFoot']-H.head['RightLeg'])
    H.R['Hips']=Rt.from_euler('x',-14,degrees=True).as_matrix(); H.root=np.array([x,y-.38,-leg*.30]); H.solve()
    for b,q in(('Spine',-trunk*.35),('Spine1',-trunk*.35),('Spine2',-trunk*.3)): H.rot(b,(1,0,0),q)
    H.rot('Spine1',(0,0,1),k*10); H.rot('Neck',(1,0,0),trunk*.5); H.rot('Head',(1,0,0),trunk*.42)
    H.ik(o+'UpLeg',o+'Leg',o+'Foot',(x-k*.02,y,.075),(-k*.1,1,.1)); H.setg(o+'Foot',np.eye(3)); H.setg(o+'ToeBase',np.eye(3))
    H.ik(side+'UpLeg',side+'Leg',side+'Foot',(x-k*.42,y-1.0,.14),(k*.2,1,-.35)); H.setg(side+'Foot',Rt.from_euler('xz',[-48,k*-28],degrees=True).as_matrix())
    H.aim(side+'Arm',(swing[0]+k*.05,swing[1],swing[2]),side+'ForeArm'); H.aim(side+'ForeArm',(swing[0]-k*.02,swing[1],swing[2]+.28),side+'Hand')
    H.aim(o+'Arm',(-k*.93,-.28,.12),o+'ForeArm'); H.aim(o+'ForeArm',(-k*.95,-.05,.30),o+'Hand')
    relax(H)
    return H
def relax(H,k=.35):
    for s in('Left','Right'):
        n=H.finger_axes(s); hn=s+'Hand'
        for i,f in enumerate(('Index','Middle','Ring','Pinky')):
            d=human.nz(H.head[hn+f+'3']-H.head[hn+f+'1']); ax=human.nz(np.cross(d,n))
            for j in(1,2,3): H.R[hn+f+str(j)]=Rt.from_rotvec(ax*(k*(1+.18*i))).as_matrix()
    H.solve()
def pose_stand(H,at,yaw=0,ball=None):
    H.reset(); H.R['Hips']=Rt.from_euler('z',yaw,degrees=True).as_matrix(); h=H.head['Hips']; H.root=np.array([at[0]-h[0],at[1]-h[1],0.]); H.solve()
    Y=Rt.from_euler('z',yaw,degrees=True).as_matrix()
    for s,k in(('Left',-1),('Right',1)):
        H.aim(s+'Arm',Y@np.array([k*.16,.03,-1]),s+'ForeArm'); H.aim(s+'ForeArm',Y@np.array([k*.05,.22,-1]),s+'Hand')
    relax(H); return H
def grip_pose(H,side,g,C,fd,nd,pole,reach=.985): hand_on_ball(H,side,g,np.array(C),orient(H,side,fd,nd),pole,reach=reach); return ballholes(H,g,np.array(C),H.g[side+'Hand'])
