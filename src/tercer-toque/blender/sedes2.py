from sedes import *
W_=(.78,.77,.73)
# ---------- playa La Restinga
def playa(sun_el=9,sun_az=-34,people=True,st=.60,sunp=7.5):
    world(hdr=hdr('belfast_sunset_puresky'),st=st,rot=(143-(90-sun_az)),tint=(1.30,.97,.68),sat=1.35); sun(sun_el,sun_az,sunp,(1,.50,.20),.8)
    rng=np.random.default_rng(2); n=420; g=np.linspace(-1,1,n); ax=np.sign(g)*(abs(g)**1.9)*46; X,Y=np.meshgrid(ax,ax,indexing='ij'); Z=np.zeros_like(X)
    for k in range(26):
        a=rng.random()*6.28; f=rng.uniform(.5,3.2); Z+=np.sin((X*np.cos(a)+Y*np.sin(a))*f+rng.random()*6)*.030/f**.8
    pi=rng.uniform(-1,1,(3600,2))*[7,11]; 
    for (x,y) in pi:
        a=rng.random()*6.28; m=(abs(X-x)<.3)&(abs(Y-y)<.3); dx=(X[m]-x)*np.cos(a)+(Y[m]-y)*np.sin(a);dy=-(X[m]-x)*np.sin(a)+(Y[m]-y)*np.cos(a); r=np.sqrt((dx/.15)**2+(dy/.065)**2); Z[m]+=-.034*np.exp(-r**2)+.018*np.exp(-((r-1.5)/.5)**2)
    Z=np.where((abs(X)<5)&(abs(Y)<9.5),Z*.75,Z); d=np.clip((Y-16)/18,0,1); Z-=d*1.9; dune=np.clip((-X-13)/14,0,1); Z+=dune**1.4*4.2*(1+.35*np.sin(Y*.35)+.2*np.sin(Y*.9+X*.3)); 
    i=np.arange(n*n).reshape(n,n); F=np.stack([i[:-1,:-1],i[1:,:-1],i[1:,1:],i[:-1,1:]],-1).reshape(-1,4)
    sm=arena(); mesh('arena',np.stack([X,Y,Z],-1).reshape(-1,3),F,sm)
    # mar
    m=mat('mar',(.010,.045,.050),.06,spec=.6); N,K=nodes(m); tc=N.new('ShaderNodeNewGeometry'); mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.10,.45,1); K.new(tc.outputs['Position'],mp.inputs[0]); t=N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=1.1; t.inputs['Detail'].default_value=9; K.new(mp.outputs[0],t.inputs[0]); q=N.new('ShaderNodeBump'); q.inputs['Distance'].default_value=.9; q.inputs['Strength'].default_value=.8; K.new(t.outputs[0],q.inputs['Height']); K.new(q.outputs[0],N['Principled BSDF'].inputs['Normal'])
    quad([[-1500,18,-.62],[1500,18,-.62],[1500,3000,-.62],[-1500,3000,-.62]],m)
    # rompiente
    fm=mat('espuma',(.85,.85,.82),.8,bump=(3,1,.05))
    for y0,am,w in((27,.35,.9),(33,.7,.7),(43,1.1,1.2),(60,1.5,1.4)):
        xs=np.linspace(-120,120,500); yy=y0+am*np.sin(xs*.13+y0)+am*.5*np.sin(xs*.41); ww=w*np.clip(.5+.9*np.sin(xs*.21+y0*2)+.5*np.sin(xs*.77),0.02,1); v=np.concatenate([np.c_[xs,yy-ww/2,-.60+0*xs],np.c_[xs,yy,-.40+0*xs+.1*ww],np.c_[xs,yy+ww/2,-.60+0*xs]]); k=len(xs); mesh('espuma',v,np.array([[j,j+1,j+1+k,j+k] for j in range(k-1)]+[[j+k,j+1+k,j+1+2*k,j+2*k] for j in range(k-1)]),fm)
    # morro y faro
    rk=mat('roca',(.055,.045,.040),.9,bump=(1.2,1,.6)); 
    for (x,y,s) in((-58,112,22),(-84,118,30),(-112,124,38),(-38,104,9),(-30,99,4)):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5,radius=1,location=(x,y,-2)); o=bpy.context.object; v=np.empty(len(o.data.vertices)*3); o.data.vertices.foreach_get('co',v); v=v.reshape(-1,3); q=v.copy()
        for f in(1.3,2.7,5.5,11): 
            ph=rng.random(9)*6; v=v+q*(.20/f**.75*(np.sin(q[:,0]*f*2+ph[0])*np.sin(q[:,1]*f*2.3+ph[1])+np.sin(q[:,2]*f*2.1+ph[2])*np.cos(q[:,0]*f+ph[3])))[:,None]
        v=v*[s*1.15,s*.8,s*.42]; o.data.vertices.foreach_set('co',v.ravel()); o.data.materials.append(rk)
    fx,fy,fz=-66,111,7.2; wh=mat('faro',(.80,.76,.68),.7); rd=mat('faro_r',(.42,.02,.03),.6)
    for i in range(6): r0=2.5-.17*i; cyl((fx,fy,fz+i*3.1),(fx,fy,fz+(i+1)*3.1),r0,(wh,rd)[i%2],28,r0-.17)
    cyl((fx,fy,fz+18.6),(fx,fy,fz+19),2.2,rd,28); cyl((fx,fy,fz+19),(fx,fy,fz+21),1.05,mat('linterna',(1,.80,.45),emit=60),20); cyl((fx,fy,fz+21),(fx,fy,fz+22.6),1.5,rd,20,.1)
    cone((fx,fy,fz+20),(.9,-.30,.03),120,.7,9,.010,(1,.75,.42))
    # líneas, red, sillas y sombrillas
    ln=mat('cinta_p',(.10,.28,.42),.6); 
    for a,b in(((-4,-8,.08),(4,-8,.08)),((-4,8,.08),(4,8,.08)),((-4,-8,.08),(-4,8,.08)),((4,-8,.08),(4,8,.08))): beams([(a,b,.06,.03)],ln)
    net(2.36,5.,beach=True,ropec=(.02,.03,.035),band=(.80,.33,.05))
    if people:
        sp_=[(rng.uniform(6.6,9),y,0,90+rng.normal()*15) for y in np.arange(-8,9,1.1)]; crowd(sp_,[(.50,.10,.05),CR,(.04,.20,.24),(.45,.28,.05),(.5,.5,.48)],1.,4)
    for (x,y,c1) in((8.6,10.5,GR),(11.5,3,(.04,.30,.30)),(10.5,-6,(.72,.33,.05)),(-8.5,11.5,(.04,.30,.30))):
        cyl((x,y,-.3),(x,y,2.3),.022,mat('palo',(.6,.55,.45),.5)); A=np.linspace(0,2*np.pi,17); 
        for i in range(16): mesh('som',[[x,y,2.55],[x+1.35*np.cos(A[i]),y+1.35*np.sin(A[i]),2.05],[x+1.35*np.cos(A[i+1]),y+1.35*np.sin(A[i+1]),2.05],[x,y,2.55]],np.array([[0,1,2,3]]),mat('som'+str(c1) if i%2 else 'somb',c1 if i%2 else (.80,.74,.6),.8),False)
    # pasto en los médanos
    pts=np.c_[rng.uniform(-30,-13.5,5200),rng.uniform(-14,40,5200)]; from scipy.interpolate import RegularGridInterpolator as RG_; zf=RG_((ax,ax),Z)(pts); P=np.zeros((len(pts),6,3)); s=np.linspace(0,1,6); h_=rng.uniform(.35,.95,len(pts)); a=rng.random(len(pts))*6.28; P[:,:,0]=pts[:,:1]+(np.cos(a)*.10+.22)[:,None]*s**2; P[:,:,1]=pts[:,1:]+(np.sin(a)*.14)[:,None]*s**2; P[:,:,2]=zf[:,None]+h_[:,None]*s*(1-.2*s)
    P=np.concatenate([P+rng.normal(size=(len(P),1,3))*[.06,.06,0] for _ in range(5)]); cu=bpy.data.hair_curves.new('pasto'); cu.add_curves([6]*len(P)); cu.attributes['position'].data.foreach_set('vector',P.astype(np.float32).ravel()); ra=cu.attributes.new('radius','FLOAT','POINT'); ra.data.foreach_set('value',np.tile(np.linspace(.006,.001,6),len(P)).astype(np.float32)); cu.materials.append(mat('pasto',(.20,.20,.06),.7)); bpy.context.scene.collection.objects.link(bpy.data.objects.new('pasto',cu))
def arena():
    m=bpy.data.materials.new('arena');N,K=nodes(m);b=N['Principled BSDF'];g=N.new('ShaderNodeNewGeometry');b.inputs['Roughness'].default_value=.95;b.inputs['Specular IOR Level'].default_value=.2
    n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=1.3;n.inputs['Detail'].default_value=12;n.inputs['Roughness'].default_value=.7;K.new(g.outputs['Position'],n.inputs[0]);r=N.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.3;r.color_ramp.elements[1].position=.72;r.color_ramp.elements[0].color=(.40,.255,.155,1);r.color_ramp.elements[1].color=(.66,.46,.30,1);K.new(n.outputs[0],r.inputs[0]);K.new(r.outputs[0],b.inputs['Base Color']);p=None
    for sc,st,d in((9,.7,.05),(60,.6,.008),(700,.5,.0012)):
        t=N.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=sc;t.inputs['Detail'].default_value=5;K.new(g.outputs['Position'],t.inputs[0]);q=N.new('ShaderNodeBump');q.inputs['Strength'].default_value=st;q.inputs['Distance'].default_value=d;K.new(t.outputs[0],q.inputs['Height'])
        if p: K.new(p.outputs[0],q.inputs['Normal'])
        p=q
    K.new(p.outputs[0],b.inputs['Normal']);return m
# ---------- terraza 21
def ventanas():
    f=T+'ventanas.png'
    if os.path.exists(f): return f
    import cv2; rng=np.random.default_rng(9); im=np.zeros((1024,1024,3),np.uint8); 
    for r in range(32):
        for c in range(24):
            x=int(c*1024/24)+8; y=r*32+7
            if rng.random()<.40: col=np.array([(255,196,120),(255,220,165),(255,176,92),(200,220,255),(255,240,215)][rng.choice(5,p=[.35,.25,.2,.08,.12])])*rng.uniform(.25,1); cv2.rectangle(im,(x,y),(x+26,y+17),[int(q) for q in col[::-1]],-1); 
    cv2.imwrite(f,im); return f
def terraza(people=True,st=.13):
    world(hdr=hdr('qwantani_dusk_2_puresky'),st=st,rot=53,tint=(.62,.72,1.15),sat=1.5); rng=np.random.default_rng(6)
    wet=(.03,.30); ci=floormat('t_in',(.40,.085,.050),rough=wet,wood=False); co=floormat('t_out',(.022,.060,.075),rough=wet,wood=False); ln=floormat('t_ln',(.75,.72,.62),rough=(.2,.5),wood=False)
    for m in(ci,co):
        N,K=nodes(m); g=N.new('ShaderNodeNewGeometry'); t=N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=38; t.inputs['Detail'].default_value=8; K.new(g.outputs['Position'],t.inputs[0]); q=N.new('ShaderNodeBump'); q.inputs['Strength'].default_value=.12; q.inputs['Distance'].default_value=.004; K.new(t.outputs[0],q.inputs['Height']); K.new(q.outputs[0],N['Principled BSDF'].inputs['Normal'])
        n2=N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=1.1; n2.inputs['Detail'].default_value=10; K.new(g.outputs['Position'],n2.inputs[0]); r=N.new('ShaderNodeMapRange'); r.inputs[3].default_value=.55; r.inputs[4].default_value=1.35; K.new(n2.outputs[0],r.inputs[0]); x=N.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1; x.inputs[6].default_value=N['Principled BSDF'].inputs['Base Color'].default_value; K.new(r.outputs[0],x.inputs[7]); K.new(x.outputs[2],N['Principled BSDF'].inputs['Base Color'])
    court(ci,co,ln,9.5,14.5); net(ropec=(.03,.03,.03))
    pr=pbr('concrete_floor_worn_001',3,(.6,.58,.56)); mt=mat('tubo',(.10,.12,.13),.4,metal=.8)
    for a,b in(((-9.5,-14.5),(9.5,-14.5)),((-9.5,14.5),(9.5,14.5)),((-9.5,-14.5),(-9.5,14.5)),((9.5,-14.5),(9.5,14.5))): beams([((a[0],a[1],.45),(b[0],b[1],.45),.28,.9)],pr)
    # alambrado romboidal
    WR=[]; hf=4.2
    def fence(a,b):
        a=np.array(a,float);b=np.array(b,float);L_=np.linalg.norm(b-a);d=(b-a)/L_; s=.17; n=int((L_+hf)/s)
        for i in range(n):
            t=i*s; 
            for sg in(1,-1):
                p0=max(0,t-hf);p1=min(L_,t); 
                if p1<=p0: continue
                A=a+d*p0;B=a+d*p1; z0=.9+(t-p0);z1=.9+(t-p1)
                if sg<0: z0=.9+hf-(t-p0); z1=.9+hf-(t-p1)
                WR.append(np.array([[A[0],A[1],z0],[B[0],B[1],z1]]))
        for t in np.arange(0,L_+.1,L_/8): q=a+d*t; cyl((q[0],q[1],.8),(q[0],q[1],5.15),.035,mt,10)
        beams([((a[0],a[1],5.12),(b[0],b[1],5.12),.05,.05)],mt)
    fence((-9.4,14.4),(9.4,14.4)); fence((-9.4,-14.4),(-9.4,14.4)); fence((9.4,-14.4),(9.4,14.4)); tubes(WR,.0035,mat('alambre',(.25,.27,.28),.4,metal=.8))
    # ciudad
    wn=bpy.data.materials.new('ciudad');N,K=nodes(wn);b=N['Principled BSDF'];g=N.new('ShaderNodeNewGeometry');oi=N.new('ShaderNodeObjectInfo');ad=N.new('ShaderNodeVectorMath');ad.operation='ADD';mu=N.new('ShaderNodeVectorMath');mu.operation='SCALE';mu.inputs[0].default_value=(173,91,64);K.new(oi.outputs['Random'],mu.inputs['Scale']);K.new(g.outputs['Position'],ad.inputs[0]);K.new(mu.outputs[0],ad.inputs[1]);mp=N.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1/38,)*2+(1/62,);K.new(ad.outputs[0],mp.inputs[0]);t=N.new('ShaderNodeTexImage');t.image=bpy.data.images.load(ventanas());t.projection='BOX';K.new(mp.outputs[0],t.inputs[0]);K.new(t.outputs[0],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=2.0;b.inputs['Base Color'].default_value=(.030,.034,.045,1);b.inputs['Roughness'].default_value=.8
    for i in range(760):
        a=rng.random()*2*np.pi; r=30+520*rng.random()**1.25; x,y=r*np.cos(a),r*np.sin(a); hh=rng.uniform(-24,2)*(r<90)+rng.uniform(-14,12)*(r>=90)+ (rng.random()<.13)*rng.uniform(10,48)*(r>85)+r*.02; w=rng.uniform(11,26); box((x,y,-60+(hh+60)/2),(w,rng.uniform(11,26),hh+60),wn,rng.choice([0,0,8]))
        if rng.random()<.35 and r<240: tk(x,y,hh,rng)
    box((0,0,-30.3),(26,34,60),wn)
    # tanque, cartel y guirnaldas
    tm=pbr('painted_concrete',3,(.75,.72,.68)); cyl((-14,22,6.0),(-14,22,10),2.4,tm,32); cyl((-14,22,10),(-14,22,10.7),2.5,tm,32,.4); beams([((-14+a,22+b_,-2),(-14+a,22+b_,6),.3,.3) for a in(-1.5,1.5) for b_ in(-1.5,1.5)],tm); beams([((-14+a,22,2),(-14+a,22,6),.1,.1) for a in(-1.5,1.5)],mt)
    f=decal('neon21','<svg width="1400" height="520"><g fill="none" stroke-linecap="round" stroke-linejoin="round" font-family="Truculenta" font-weight="900"><text x="700" y="300" text-anchor="middle" font-size="300" letter-spacing="10" fill="#ffcf8a">TERRAZA</text><text x="700" y="490" text-anchor="middle" font-size="210" letter-spacing="60" fill="#ff5a3c">21</text></g></svg>',1400,520); quad([[-4.6,14.9,5.5],[4.6,14.9,5.5],[4.6,14.9,8.9],[-4.6,14.9,8.9]],imgmat(f,emit=9)); beams([((-4.4+i*2.2,15.1,.8),(-4.4+i*2.2,15.1,8.6),.06,.06) for i in range(5)]+[((-4.6,15.1,z),(4.6,15.1,z),.05,.05) for z in(5.6,7.1,8.6)],mt)
    em=mat('foquito',(1,.66,.30),emit=70); C_=[]
    for y0,y1 in((-13.5,-6),(-6,1),(1,8),(8,14)):
        for sg in(1,-1):
            p=np.array([[-9.4*sg+18.8*sg*t,y0+(y1-y0)*t,5.1-1.15*4*t*(1-t)*.62] for t in np.linspace(0,1,34)]); C_.append(p)
            for q in p[1:-1:2]: bpy.ops.mesh.primitive_uv_sphere_add(radius=.045,location=q-[0,0,.07],segments=10,ring_count=6); bpy.context.object.data.materials.append(em)
    tubes(C_,.006,mat('cable',(.01,.01,.01),.6))
    for sx in(-1,1):
        for sy in(-1,1):
            x,y=sx*9.3,sy*9; cyl((x,y,.8),(x,y,7.6),.05,mt); o=area((x-sx*.2,y,7.6),(sx*1.5,sy*3,0),.7,520,(1,.83,.62) if sx<0 else (.72,.86,1.)); box((x,y,7.75),(.8,.5,.12),mt); quad([[x-.45,y-.3,7.55],[x+.45,y-.3,7.55],[x+.45,y+.3,7.55],[x-.45,y+.3,7.55]],mat('refl'+str(sx),(1,.86,.68) if sx<0 else (.78,.89,1.),emit=25))
    if people:
        sp_=[(sx*rng.uniform(7.2,8.6),y,0,-sx*-90) for sx in(-1,1) for y in np.arange(-10,11,1.0) if rng.random()<.72]+[(x,rng.uniform(12.2,13.6),0,180) for x in np.arange(-7,7.1,.9) if rng.random()<.7]; crowd(sp_,[(.30,.03,.04),(.05,.06,.08),CR,(.03,.12,.15),(.10,.10,.11),(.42,.20,.03)],1.,8)
    fog((0,0,20),(1100,1100,130),.0011,(.030,.036,.075))
def tk(x,y,h,rng):
    m=mat('tanq',(.10,.09,.09),.9); cyl((x,y,h),(x,y,h+rng.uniform(2.5,5)),rng.uniform(1.2,2.2),m,16)
# ---------- estadio, la final
def estadio(people=True,screen=None,key=1.,conf=False,led='TERCER TOQUE',side=None):
    world((.010,.012,.022),1.); rng=np.random.default_rng(12)
    r=(.10,.26); ci=floormat('e_in',(.008,.070,.135),rough=r,wood=False); co=floormat('e_out',(.115,.006,.015),rough=r,wood=False); ln=floormat('e_ln',(.85,.84,.80),rough=(.2,.35),wood=False); dk=mat('oscuro',(.010,.011,.016),.35)
    court(ci,co,ln,8.5,14); net(padc=(.012,.012,.02),ropec=(.02,.02,.02)); rect(-34,-40,34,40,-.01,dk)
    def ledm(t,k):
        f=decal('led_'+t.replace(' ','_')+str(k),'<svg width="2048" height="128"><rect width="2048" height="128" fill="%s"/>'%('#7d0f20','#0b3d42','#e2952a')[k%3]+''.join(f'<text x="{x}" y="100" font-family="Truculenta" font-weight="900" font-size="104" letter-spacing="8" fill="{("#fff2d6","#ffcf7a","#220408")[k%3]}">{w}</text>' for x,w in((40,t),(1060,'/// '+t[::1])))+'</svg>',2048,128); return imgmat(f,emit=3.0)
    def board(a,b,k,t):
        a=np.array(a,float);b=np.array(b,float); q=[[*a,.0],[*b,.0],[*b,.95],[*a,.95]]; quad(q,ledm(t,k)); n=np.array([-(b-a)[1],(b-a)[0]]); n/=np.linalg.norm(n); c=(a+b)/2-n*.12; box((c[0],c[1],.48),(abs(b-a)[0]+.15,abs(b-a)[1]+.15,.98),dk)
    T3=[led,'EL GALPÓN','ANDINA']
    for i,x in enumerate((-6,0,6)): board((x-2.9,14.4),(x+2.9,14.4),i,T3[i]); board((x+2.9,-14.4),(x-2.9,-14.4),i,T3[i]) if not (side=='tunel' and i==1) else None
    for i,y in enumerate((-9,0,9)):
        for sx in(1,-1): board((sx*9,sx*(y+3.6)),(sx*9,sx*(y-3.6)),i+1,T3[(i+1)%3]) if not(side==sx and i==1) else None
    # gradas
    sp_=[]; st=mat('grada',(.030,.032,.042),.7); GB=[]
    for r_ in range(22):
        z=.9+r_*.46+(r_>10)*1.6; d=11.2+r_*.82+(r_>10)*.8
        for s in(1,-1):
            GB+=[((s*d,-17-r_*.4,z-.42),(s*d,17+r_*.4,z-.42),.86,.09),((s*(d-.42),-17-r_*.4,z-.62),(s*(d-.42),17+r_*.4,z-.62),.04,.46)]; e=d+5.4
            for a_,b_ in (((-10.8-r_*.4,-2.0),(2.0,10.8+r_*.4)) if r_<7 else ((-10.8-r_*.4,10.8+r_*.4),)): GB+=[((a_,s*e,z-.42),(b_,s*e,z-.42),.86,.09),((a_,s*(e-.42),z-.62),(b_,s*(e-.42),z-.62),.04,.46)]
            for y in np.arange(-16.8-r_*.4,17+r_*.4,.62):
                if abs(abs(y)-8.5)<.7 : continue
                if rng.random()<.93: sp_.append((s*d,y,z-.40,90*s))
            for x in np.arange(-10.6-r_*.4,10.8+r_*.4,.62):
                if abs(x)<2.1 and r_<7: continue
                if rng.random()<.93: sp_.append((x,s*e,z-.40,180 if s>0 else 0))
    beams(GB,st)
    if people: crowd(sp_,[(.26,.012,.025)]*4+[(.55,.48,.38)]*3+[(.02,.035,.13)]*3+[(.05,.05,.06),(.30,.32,.36),(.35,.16,.03)],.55,3)
    # anillo LED
    for s in(1,-1):
        d=11.2+11*.82-.1; z=6.35; quad([[s*d,s*22,z],[s*d,-s*22,z],[s*d,-s*22,z+.75],[s*d,s*22,z+.75]],ledm(led,0),uv=((0,0),(4,0),(4,1),(0,1))); e=d+5.4; quad([[-s*17,s*e,z],[s*17,s*e,z],[s*17,s*e,z+.75],[-s*17,s*e,z+.75]],ledm(led,1),uv=((0,0),(3,0),(3,1),(0,1)))
    # puente de luces
    tr=mat('truss',(.06,.06,.07),.4,metal=.8); TB=[]; H=11.5
    for x in(-6.5,6.5): TB+=[((x,-13,H),(x,13,H),.09,.09),((x+.5,-13,H),(x+.5,13,H),.09,.09),((x+.25,-13,H+.5),(x+.25,13,H+.5),.09,.09)]
    for y in(-12.5,-4.2,4.2,12.5): TB+=[((-7,y,H),(7,y,H),.09,.09),((-7,y+.5,H),(7,y+.5,H),.09,.09)]
    for x in(-6.5,6.5):
        for k in range(26): TB+=[((x,-13+k,H),(x+.25,-12.5+k,H+.5),.04,.04),((x+.25,-12.5+k,H+.5),(x+.5,-12+k,H),.04,.04)]
    beams(TB,tr); em=mat('par',(1,.95,.86),emit=140)
    for x in(-6.5,6.5):
        for y in np.linspace(-12,12,9):
            cyl((x,y,H-.45),(x-np.sign(x)*.06,y,H-.1),.16,tr,16,.10); cyl((x+np.sign(x)*.02,y,H-.47),(x+np.sign(x)*.02,y,H-.455),.14,em,16)
            cone((x,y,H-.47),(-np.sign(x)*(.18+.12*np.sin(y)),-.02*y,-1),10.8,.14,1.25,.012,(1,.90,.76))
    for x in(-4,4):
        for y in(-8.5,0,8.5): area((x,y,10.8),(x*.4,y*.7,0),2.0,900*key,(1,.93,.84),spread=125)
    for a in range(0,360,30):
        p=np.array([19*np.cos(a*RAD),27*np.sin(a*RAD),15]); em2=mat('seguidor',(.75,.85,1),emit=220); cyl(p,p+[0,0,.05],.22,em2,14); q=np.array([rng.uniform(-3,3),rng.uniform(-6,6),0]); cone(p,q-p,np.linalg.norm(q-p),.16,1.5,.006,(.62,.76,1.))
    # pantallas
    f=screen or decal('pantalla0','<svg width="1280" height="720"><rect width="1280" height="720" fill="#0a1120"/><rect y="0" width="640" height="720" fill="#7d0f20"/><rect x="640" width="640" height="720" fill="#16225c"/><text x="320" y="190" text-anchor="middle" font-family="Truculenta" font-weight="900" font-size="120" fill="#fff2d6">EL GALPÓN</text><text x="960" y="190" text-anchor="middle" font-family="Truculenta" font-weight="900" font-size="120" fill="#fff">ANDINA</text><text x="320" y="590" text-anchor="middle" font-family="Saira Extra Condensed" font-weight="800" font-size="430" fill="#fff2d6">14</text><text x="960" y="590" text-anchor="middle" font-family="Saira Extra Condensed" font-weight="800" font-size="430" fill="#fff">13</text><rect x="470" y="620" width="340" height="80" rx="10" fill="#ffb627"/><text x="640" y="682" text-anchor="middle" font-family="Truculenta" font-weight="900" font-size="62" fill="#1a0a06">PUNTO DE PARTIDO</text></svg>',1280,720)
    sm=imgmat(f,emit=2.6,alpha=False)
    for s in(1,-1):
        quad([[-s*3.6,s*20.4,8.6],[s*3.6,s*20.4,8.6],[s*3.6,s*20.6,12.6],[-s*3.6,s*20.6,12.6]],sm); 
    if conf: confeti(rng)
def confeti(rng,n=2600,c=(0,0,3),s=(7,9,6)):
    cs=[mat('cf0',(.30,.012,.025),.5),mat('cf1',(.80,.72,.52),.5),mat('cf2',(.95,.52,.06),.35,metal=.3),mat('cf3',(.05,.35,.42),.5)]; V=[[] for _ in cs];Fc=[[] for _ in cs]
    for i in range(n):
        k=rng.integers(4);p=np.array(c)+(rng.random(3)-.5)*np.array(s)*[2,2,1]; R=rv(rng.normal(size=3)*2); a,b=.009+.008*rng.random(),.02+.012*rng.random(); q=np.array([[-a,-b,0],[a,-b,0],[a,b,.006],[-a,b,.006]])@R.T+p
        if q[:,2].min()<.004: q[:,2]=.006+rng.random()*.004
        o=len(V[k]);V[k]+=q.tolist();Fc[k].append([o,o+1,o+2,o+3])
    for k,m in enumerate(cs): mesh('papel',V[k],np.array(Fc[k]),m,False)
