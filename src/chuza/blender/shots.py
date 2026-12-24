from sedes import *
SC=[('GASTON',['X','9 /','8 1','X','X','','','','',''],'47',True),('LA ZURDA',['9 /','X','7 2','9 /','8','','','','',''],'66',False)]
FILL=3.6
def fill(eye,p=5.,col=(1,.80,.62)):
    a=area((eye[0]-.35,eye[1]-.05,eye[2]+.45),.7,p,col); a.rotation_euler=(Vector((eye[0]+.2,eye[1]+.55,eye[2]-.2))-a.location).to_track_quat('-Z','Y').to_euler(); a.visible_glossy=True; a.data.shape='DISK'; a.data.size=.5; a.data.spread=1.6; return a
def pov_hold(C=(.10,-3.16,1.30),eye=(0,-3.7,1.66),bk='corrientes',left=True,fd=(-.15,.75,.35),nd=(-.25,.30,1.),col=PE,stripe=(CH,CREAM)):
    H=Human(height=1.78); g=grips(H); povbody(H,eye); C=np.array(C); fill(eye,FILL)
    hs=grip_pose(H,'Right',g['R'],C,fd,nd,(1,-.6,-1),.94); keep=ARM('Right')
    if left: hand_on_ball(H,'Left',g['L'],C,orient(H,'Left',(.10,.72,.66),(.95,.05,.12)),(-1,-.6,-1)); keep+=ARM('Left')
    body(H,skinmat('claro'),keep=keep,sub=2); sleeve(H,'Right',col,stripe); left and sleeve(H,'Left',col,stripe)
    return ball(bk,C,holes=hs),H,g
def from_sim(name,f,own=0,blur=2.,bk='corrientes',z0=0,duck=False):
    A=np.load(O+name+'.npy'); f=int(f); s=bpy.context.scene; s.frame_set(10)
    obs=[]
    for k in range(A.shape[1]):
        if not A[f,k].any(): continue
        o=ball(bk,(0,0,0),Vector((0,0,0)).to_track_quat('Z','Y')) if k==0 else pin(0,0,0,duck=duck); o.rotation_mode='QUATERNION'; obs.append(o); pq=None
        for d in(-1,0,1):
            v=A[max(0,min(len(A)-1,f+d))][k]; q=Vector(v[3:]); 
            from mathutils import Quaternion
            q=Quaternion(v[3:]); 
            if pq is not None and pq.dot(q)<0: q=-q
            pq=q; o.location=(v[0]+own*PITCH,v[1],v[2]); o.rotation_quaternion=q; o.keyframe_insert('location',frame=10+d*blur); o.keyframe_insert('rotation_quaternion',frame=10+d*blur)
        act=o.animation_data.action
        try: fc=act.fcurves
        except Exception: fc=act.layers[0].strips[0].channelbags[0].fcurves
        for c in fc:
            for kk in c.keyframe_points: kk.interpolation='LINEAR'
    s.frame_set(10); return obs
def s01():
    subsuelo(3,returns=False); ball('corrientes',(.27,-.50,.10795),Euler((-.62,.18,.3)).to_quaternion()); area((1.5,-1.5,1.7),.7,20,(1,.75,.5),(math.radians(38),math.radians(38),0)); area((-1.2,.6,1.3),.5,12,(.5,.95,1),(math.radians(-60),math.radians(-30),0))
    cam((-.12,-1.55,.33),(-.12,6,.66),27,4.5,1.02); return dict(exp=.25)
def s03():
    subsuelo(3,returns=False,mural_e=.34); br=simple('laton',(.55,.33,.11),.25,1); nog=wood('nogal','dark'); box(-1.4,1.4,-1.17,-.83,.70,.76,nog,'est',.012); box(-1.42,1.42,-1.19,-1.165,.69,.775,br,'canto',.006)
    for i,k in enumerate(['caucho','granate','corrientes','marea','jade']): x=-.74+.37*i; q=1. if i!=2 else 1; lathe_ring(x,-1.0,.762,br); ball(k,(x,-1.0,.762+.112+(.05 if i==2 else 0)),Euler((.95,.0,-.3+.2*i)).to_quaternion())
    area((-.6,-2.0,2.3),.8,40,(1,.86,.7),(math.radians(35),math.radians(-10),0)); area((1.5,-.4,1.8),.4,18,(.55,.95,1),(math.radians(-30),math.radians(45),0))
    cam((0,-3.0,1.16),(0,-1.0,.92),36,4,1.95); return dict(exp=.25)
def lathe_ring(x,y,z,m): o=lathe('ar',[(.052,0),(.062,0),(.062,.012),(.052,.012),(.052,0)],m,48); o.location=(x,y,z); return o
def s04():
    subsuelo(3,returns=False,mural_e=.3); b,H,g=pov_hold(C=(.12,-2.9,1.28),eye=(0,-3.45,1.66),left=False,fd=(-.30,.70,.62),nd=(-.55,.55,-.60))
    C=np.array([.12,-2.9,1.28]); M=H.tip('RightHandMiddle3'); K=H.p['RightHandMiddle1']; n=-H.g['RightHand']@H.finger_axes('Right'); d=human.nz(human.nz(M-C)*.75+n*.55+np.array([-.25,-.35,.25])); e=C+d*.62; print('cam',e)
    area(tuple(e+np.array([-.5,-.2,.8])),.6,16,(1,.88,.76)).rotation_euler=(Vector(C)-Vector(e+np.array([-.5,-.2,.8]))).to_track_quat('-Z','Y').to_euler()
    cam(tuple(e),tuple(C+np.array([.06,0,-.0])),30,5.6,.52); return dict(exp=.25)
def s05():
    subsuelo(3,returns=False,mural_e=.30,dim=.8); cam((0,11.4,1.62),(0,17.4,1.62),30); return dict(exp=.1)
def s06():
    subsuelo(3,score=[('PRÁCTICA',['','','','','','','','','',''],'·',True)],returns=True); pov_hold(C=(.17,-3.12,1.42),eye=(0,-3.7,1.66),left=False,fd=(-.05,.80,.35),nd=(-.45,.30,.85))
    cam((0,-3.7,1.66),(0,3,.62),25); return dict(exp=.4)
def s07():
    subsuelo(3,score=SC); pov_hold(C=(.185,-3.20,1.455)); e=emis('flecha',(1,.36,.03),5)
    x=2*5*LW/39; w=.034; obj('fl',[(x-w,4.5-.30,.002),(x+w,4.5-.30,.002),(x,4.5+.06,.002)],[(0,1,2)],e); x0=.20
    for k in range(9): y=.25+k*.43; X=x0+(x-x0)*y/4.3; q=.0055; obj('g',[(X-q,y,.002),(X+q,y,.002),(X+q,y+.22,.002),(X-q,y+.22,.002)],[(0,1,2,3)],emis('guia',(1,.36,.03),2.2))
    cam((0,-3.7,1.66),(0,4,.60),25); return dict(exp=.4)
def s08():
    subsuelo(3,score=SC,returns=False); fill((0,-1.75,1.34),6); H=Human(height=1.78); g=grips(H); eye=(.0,-1.75,1.34); povbody(H,eye); s=bpy.context.scene; s.frame_set(10)
    H.solve(); C=np.array([.30,-1.03,.74]); hs=grip_pose(H,'Right',g['R'],C,(.02,.72,-.68),(-.25,.62,.74),(1,-.5,-.2),.99); body(H,skinmat('claro'),keep=ARM('Right'),sub=2); sleeve(H,'Right'); b=ball('corrientes',C,holes=hs)
    grp=[o for o in bpy.context.scene.objects if o.name.split('.')[0] in('Body','manga','puno','Ball') and (o.location-Vector(C)).length<2 or o.name.split('.')[0] in('Body','manga','puno')]; piv=bpy.data.objects.new('piv',None); bpy.context.scene.collection.objects.link(piv); piv.location=(.24,-1.75,1.2); bpy.context.view_layer.update()
    for o in grp: o.parent=piv; o.matrix_parent_inverse=piv.matrix_world.inverted()
    for f,a in((9,-6),(11,6)): piv.rotation_euler=(math.radians(a),0,0); piv.keyframe_insert('rotation_euler',frame=f)
    s.frame_set(10); cam(eye,(.13,.72,.44),18.5); return dict(exp=.35,blur=.5)
def legs_pov(H,x,y):
    """pierna que desliza, vista desde arriba"""
    pass
def s09():
    subsuelo(3,score=SC,returns=False); H=Human(height=1.78); g=grips(H); pose_release(H,(-.05,-.22),'Right',swing=(.02,.93,-.30)); s=bpy.context.scene; s.frame_set(10)
    n=H.finger_axes('Right'); H.setg('RightHand',orient(H,'Right',(-.05,.93,.12),(-.72,-.05,.66))); 
    for k,R in g['R']['fing'].items(): H.R[k]=Rt.from_rotvec(Rt.from_matrix(R).as_rotvec()*.55).as_matrix()
    H.solve(); e=H.verts()[14598:14741].mean(0)+np.array([0,.06,.05]); print('ojo',e)
    body(H,skinmat('claro'),keep=ARM('Right'),sub=2); sleeve(H,'Right')
    garment(H,cloth('panP',(.022,.024,.034),rough=.85),lambda c,b:b in('LeftUpLeg','LeftLeg') and c[2]>.075,off=.012,wr=.012,sub=3,smooth=5,seed=9); shoe(H,'Left',simple('zapP',CREAM,.35,coat=.4),None)
    b=ball('corrientes',(.20,.98,.122),Euler((-1.2,.5,.3)).to_quaternion()); b.rotation_mode='XYZ'
    for f,d in((9,-1),(11,1)): b.location=(.20-.002*d,1.32+.10*d,.115-.003*d); b.rotation_euler=(-1.2-.55*d,.5+.2*d,.3); b.keyframe_insert('location',frame=f); b.keyframe_insert('rotation_euler',frame=f)
    s.frame_set(10); area((-.2,.1,1.9),.5,10,(1,.85,.7)); cam(tuple(e),(.10,2.6,.16),19); return dict(exp=.35,blur=.5)
def s10():
    subsuelo(3,returns=False,mural_e=.6); s=bpy.context.scene; b=ball('corrientes',(.33,12.0,.10795)); b.rotation_mode='XYZ'
    for f,d in((9,-1),(11,1)): b.location=(.33-.004*d,12+.05*d,.10795); b.rotation_euler=(-.9-.40*d,.75+.1*d,.35); b.keyframe_insert('location',frame=f); b.keyframe_insert('rotation_euler',frame=f)
    s.frame_set(10); area((.1,11.6,1.6),.4,7,(1,.8,.6)); c=cam((.40,11.22,.235),(-.02,16,.27),25,4,.78); 
    for f,d in((9,-1),(11,1)): c.location=(.40,11.22+.05*d,.235); c.keyframe_insert('location',frame=f)
    s.frame_set(10); return dict(exp=.45,blur=.6)
def burst(f,**k):
    subsuelo(3,returns=False,pins=True,skip_pins=range(1,11),**k); from_sim('strike',f)
def s11():
    burst(47,mural_e=.34); area((-.45,17.3,.55),.3,3,(1,.95,.85),(math.radians(75),0,math.radians(-20))); cam((-.16,16.85,.15),(.05,18.5,.225),40,8,1.6); return dict(exp=.1,blur=.8)
def s12():
    burst(56,mural_e=.6); fondo(); H=Human(sex='male',height=1.78); pose_release(H,(-.05,-.15),'Right',swing=(.0,.86,.1)); persona(H,top=PE,seed=4)
    area((0,19.4,.62),.9,9,(1,.95,.85),(math.radians(-70),0,0),.12); cam((.10,19.62,.30),(-.02,12,.42),22,8,1.4); return dict(exp=.35,blur=.8)
def s13():
    subsuelo(3,mural_e=.4,skip_pins=[1,2,3,4,5,6,8,9],returns=False,dim=.8); b,H,g=pov_hold(C=(.215,-1.02,1.40),eye=(0,-1.6,1.60),left=False); cam((0,-1.6,1.60),(0,18.2,.62),46,4,19.8,shift=(0,-.05)); return dict(exp=.3)
def s14():
    subsuelo(3,skip_pins=range(1,11),returns=False,pins=True); [pin(x,y,duck=True) for x,y in pinspots()]
    H=Human(height=1.78); g=grips(H); eye=(0,-1.3,1.60); povbody(H,eye); C=np.array([.150,-.80,1.475]); 
    hand_on_ball(H,'Right',g['D'],C,orient(H,'Right',(-.28,.62,.70),(-.80,.42,.10)),(1,-.6,-1)); body(H,skinmat('claro'),keep=ARM('Right'),sub=2); sleeve(H,'Right'); sphere(.0635,C,ballmat('granate'),'duck',96)
    area((-.5,-1.3,2.2),.5,9,(1,.86,.72),(math.radians(20),math.radians(-20),0)); cam(eye,(.0,18.4,.50),40,8,2.0,shift=(0,-.03)); return dict(exp=.3)
def s15():
    estacion(score=SC); pov_hold(C=(.185,-3.20,1.455),bk='jade'); cam((0,-3.7,1.66),(0,4,1.05),21); return dict(exp=-.05)
def s16():
    subsuelo(3,returns=False,mural_e=.6); H=Human(sex='female',height=1.70); pose_release(H,(-1.8,-.35),'Left',trunk=40,swing=(.05,.9,-.12)); persona(H,top=CH,seed=2,tone='medio',haircol=(.012,.007,.005),hairlen=.16,hairn=3200)
    s=bpy.context.scene; s.frame_set(10); b=ball('mandarina',(-1.95,1.25,.10795)); b.rotation_mode='XYZ'
    for f,d in((9,-1),(11,1)): b.location=(-1.95+.002*d,1.25+.07*d,.108); b.rotation_euler=(-1-.35*d,.3,.2); b.keyframe_insert('location',frame=f); b.keyframe_insert('rotation_euler',frame=f)
    s.frame_set(10); area((.6,-2.2,2.2),.8,34,(1,.82,.62),(math.radians(25),math.radians(50),0)); cam((.35,-2.55,1.02),(-1.55,.9,.74),30,3.2,2.75); return dict(exp=.4,blur=.5)
def s17():
    # tablero de paletas en primer plano, a mitad de giro
    world((.05,.045,.04),.4); import cairocffi
    word=['MALENA  ','TIRADA 6']; fr=simple('marco',(.02,.022,.022),.35,.5); pal=simple('paleta',(.018,.019,.02),.42,wear=.15,coat=.1); rnd=random.Random(3)
    cw,ch=.30,.44
    def let(ch_,nm,am=False):
        s,x=tex.surf(300,440); x.set_source_rgb(.10,.105,.11); x.paint(); x.select_font_face('Familjen Grotesk',0,1); x.set_font_size(400); e=x.text_extents(ch_); x.move_to(150-e[2]/2-e[0],220+140); x.set_source_rgb(*((1,.70,.2) if am else (.95,.9,.8))); x.show_text(ch_); s.write_to_png(O+nm+'.png'); return image(nm,nm,.45)
    def half(m,X,Y,Z,top,ang=0,back=None):
        # bisagra en Z; v según mitad
        hh=ch/2-.006; w=cw/2-.008; g=.004; o=obj('p',[(-w,0,g),(w,0,g),(w,0,hh),(-w,0,hh)],[(0,1,2,3)],m); l=o.data.uv_layers.new()
        q=[(0,.5),(1,.5),(1,1),(0,1)] if top else [(0,.5),(1,.5),(1,0),(0,0)]
        for i,u in enumerate(q): l.data[i].uv=u
        o.location=(X,Y,Z); o.rotation_euler=(ang if top else math.pi-ang*0,0,0) if top else (math.pi,0,0); 
        if not top and ang: o.rotation_euler=(ang,0,0)
        md=o.modifiers.new('t','SOLIDIFY'); md.thickness=.004; md.offset=0; return o
    for r,wd in enumerate(word):
        for i,cc in enumerate(wd):
            X=(i-3.5)*(cw+.012); Z=.26-r*(ch+.05); m=let(cc,'l%d%d'%(r,i),r==1)
            half(m,X,0,Z,True); half(m,X,0,Z,False); 
            if (r,i) in((0,3),(0,4),(0,5),(1,0)):
                m2=let(rnd.choice('GASTONEKR'),'k%d%d'%(r,i)); a={3:28,4:58,5:84,0:46}[i]; half(m2,X,-.006,Z,True,math.radians(a))
            box(X-cw/2-.004,X-cw/2,-.03,.05,Z-ch/2,Z+ch/2,fr); 
    box(-1.5,1.5,.03,.1,-.8,.8,fr); [box(-1.5,1.5,-.05,.05,z-.024,z+.024,fr,'t',.006) for z in(.505,.015,-.475)]; [box(q*1.36-.1,q*1.36+.1,-.05,.05,-.6,.6,fr,'t',.006) for q in(-1,1)]
    area((-1.3,-1.6,1.4),.5,46,(1,.78,.5),(math.radians(48),math.radians(-35),0)); area((1.6,-1.2,-.4),.4,14,(.4,.95,1),(math.radians(85),math.radians(50),0))
    for x in(-2.2,2.3): globe(x,2.5,.9,8,cord=False)
    cam((-.75,-3.05,-.22),(.0,0,.02),36,5.6,3.05); return dict(exp=.55)
def s18():
    salina(); pov_hold(C=(.185,-3.20,1.455),bk='granate'); cam((0,-3.7,1.66),(0,5,1.30),22); return dict(exp=0.)
def s18b():
    salina(); H=Human(sex='male',age='old',height=1.72); pose_stand(H,(1.9,17.6),200); persona(H,top=CREAM,seed=6,haircol=(.35,.33,.3)); cam((-3.4,-6.0,.75),(.2,9,1.5),24); return dict(exp=0.)
def hook(x0,ang,spin,bite,n=200):
    """Bola con rozamiento de Coulomb: la fricción apunta contra la velocidad del punto de contacto."""
    x,y=x0,0.; vx,vy=8.4*math.sin(math.radians(ang)),8.4*math.cos(math.radians(ang)); R=.10795; k=2.5; wx,wy=-spin,2.5   # velocidad de superficie (rodadura parcial)
    P=[]; dt=.002
    while y<18.2 and abs(x)<LW/2:
        dry=y>12.2 or abs(x)>.40; mu=.20*bite if dry else .035; sx,sy=vx-wx,vy-wy; L=math.hypot(sx,sy); 
        if L>.03: ax,ay=-mu*9.81*sx/L,-mu*9.81*sy/L; vx+=ax*dt; vy+=ay*dt; wx-=k*ax*dt; wy-=k*ay*dt
        x+=vx*dt; y+=vy*dt; P.append((x,y))
    return P,math.degrees(math.atan2(-vx,vy))
TIRO=(.14,2.0,3.2,1.,(1,.62,.10))
def s19():
    subsuelo(3,returns=False,mural_e=.45,dim=.85)
    m=N('aceite'); u=m.n('UVMap'); sp=m.n('SeparateXYZ'); m.set(sp.inputs[0],u); X=m.math('ABSOLUTE',m.math('SUBTRACT',sp.outputs[0],.5)); a=m.math('MULTIPLY',m.ramp(X,[(.24,1.),(.44,.10)]),m.ramp(sp.outputs[1],[(.0,1.),(.72,.62),(1.,0.)])); e=m.n('Emission'); m.set(e.inputs[0],m.ramp(a,[(0,(.95,.35,.05)),(.35,(.02,.35,.30)),(1,(.02,.55,.75))])); e.inputs[1].default_value=1.1; tr=m.n('BsdfTransparent'); mx=m.n('MixShader'); m.set(mx.inputs[0],m.math('MULTIPLY',a,.30)); m.t.links.new(tr.outputs[0],mx.inputs[1]); m.t.links.new(e.outputs[0],mx.inputs[2]); m.t.links.new(mx.outputs[0],m.out.inputs[0])
    o=obj('ac',[(-LW/2,0,.001),(LW/2,0,.001),(LW/2,12.19,.001),(-LW/2,12.19,.001)],[(0,1,2,3)],m.m); l=o.data.uv_layers.new(); [setattr(l.data[i],'uv',q) for i,q in enumerate([(0,0),(1,0),(1,1),(0,1)])]
    for k,(x0,v,ax,b,c) in enumerate([(.18,.9,2.2,.8,(1,.93,.80)),(.15,1.5,2.0,.8,(.95,.10,.05)),(.10,1.0,3.1,1.,(1,.93,.80)),TIRO]):
        P,an=hook(x0,v,ax,b); P=[(-p[0],p[1]) for p in P] if k==1 else P; print('hook',k,P[-1],'entrada',round(an,2)); cu=bpy.data.curves.new('t','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.016 if k==3 else .009; s=cu.splines.new('POLY'); s.points.add(len(P)-1); [setattr(s.points[i],'co',(p[0],p[1],.012,1)) for i,p in enumerate(P)]; cu.materials.append(emis('tr%d'%k,c,2.4 if k==3 else 1.1)); co=bpy.data.objects.new('t',cu); bpy.context.scene.collection.objects.link(co)
    cam((0,-.9,2.15),(0,6.4,0),28); return dict(exp=.35)
def s20():
    subsuelo(3,score=None,mural_e=.40,skip_pins=range(1,11),returns=False,dim=.45)
    asp=tex.score('scoreF',[('GASTON',['X','9 /','8 1','X','X','X','9 /','X','X','X X 9'],'235',True),('LA ZURDA',['9 /','X','7 2','9 /','8 /','X','X','9 0','X','9 / 8'],'181',False)]); w=3.1; h=w/asp
    plane(-w/2+.3,w/2+.3,1.95,1.95+h,2.6,image('scoreF','scoreF',.35,1.1)); box(-w/2+.26,w/2+.34,2.604,2.8,1.91,1.99+h,simple('marco',(.03,.03,.032),.3,.6),'t',.02); [box(.3+q*w*.4-.01,.3+q*w*.4+.01,2.65,2.67,1.9+h,3.05,simple('laton',(.55,.33,.11),.25,1)) for q in(-1,1)]
    H=Human(height=1.78); pose_stand(H,(-1.35,-1.5),-14); H.rot('Head',(1,0,0),14); persona(H,top=PE,seed=4)
    ball('corrientes',(.95,-1.5,.10795),Euler((-.6,.2,.3)).to_quaternion()); area((-1.6,-3.6,2.9),1.0,60,(1,.8,.58),(math.radians(25),0,0)); area((.8,-2.2,2.9),.6,22,(1,.8,.58)); cam((.55,-5.3,1.05),(.0,2.0,1.45),27,8,5.0); return dict(exp=.4)
if __name__=='__main__':
    mode=sys.argv[1]
    for n in sys.argv[2:]:
        reset(); random.seed(int(''.join(c for c in n if c.isdigit()))); 
        try:
            k=globals()['s'+n](); 
            if mode=='p': render('p'+n,10,scale=40,**k)
            else: render('f'+n,int(mode),scale=100,**k)
        except Exception as e:
            import traceback; traceback.print_exc()
