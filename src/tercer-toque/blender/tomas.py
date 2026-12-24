from sedes2 import *; from poses import *
import sys,json
A={}
def reg(n):
    def d(f): A[n]=f; return f
    return d
def shot(r_,off=(0,0),fov=92,dy=.0,up=.0,roll=0,dof=None,fst=2.8,yaw=0):
    e=r_['eye']; a=(yaw+0)*RAD; p=off[1]*RAD; d=np.array([np.sin(a)*np.cos(p),np.cos(a)*np.cos(p),np.sin(p)])
    return cam(e+np.array([0,dy,up]),e+np.array([0,dy,up])+d,fov,roll,dof,fst)
def glow(pts,c,r=.012,st=6): return tubes([np.array(p) for p in pts],r,mat('traz'+str(c)+str(st),c,emit=st))
def arc(a,b,h,n=40): a=np.array(a,float);b=np.array(b,float); t=np.linspace(0,1,n)[:,None]; return a+(b-a)*t+np.array([0,0,1])*4*h*t*(1-t)
def dash(p,k=2): return [p[i:i+k+1] for i in range(0,len(p)-k,2*k)]
def drops(c,d,n,spread,r=(.0015,.006),m=None,seed=0,v=.5):
    rng=np.random.default_rng(seed); V=[];F=[]; ico=np.array([[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],float); fc=[[0,2,4],[2,1,4],[1,3,4],[3,0,4],[2,0,5],[1,2,5],[3,1,5],[0,3,5]]
    me=bpy.data.meshes.new('g'); 
    for i in range(n):
        q=nz(np.array(d,float)+rng.normal(size=3)*spread); p=np.array(c)+q*rng.random()**.7*v; s=rng.uniform(*r); e=ico*s; e=e+np.outer(e@q,q)*rng.uniform(0,1.2); o=len(V); V+=(e+p).tolist(); F+=[[x+o for x in f] for f in fc]
    me.from_pydata(V,[],F); me.polygons.foreach_set('use_smooth',[True]*len(F)); me.materials.append(m or mat('gota',(.9,.95,1),.02,spec=1)); o=bpy.data.objects.new('g',me); bpy.context.scene.collection.objects.link(o); o.modifiers.new('s','SUBSURF').render_levels=1; return o
VOS=ELENCO['vos']
def POV(p,x,y,z,yaw=0,vista=(0,0),fov=92,Lh=None,Rh=None,spec=None,air=0,dof=None,fst=5,roll=0,up=0.,sim=True):
    """POV jugable: las manos se ubican en espacio de cámara (derecha, arriba, profundidad) y el cuerpo las resuelve por IK"""
    s_={**dict(sex='male',weight=.45,race=(.8,.1,.1)),**VOS,**(spec or {})}; ck=body(s_['sex'],s_['muscle'],s_['weight'] if 'weight' in s_ else .45,s_.get('race',(.8,.1,.1)),s_['height'],[],s_['seed'])
    a,b=vista[0]*RAD,vista[1]*RAD; f_=np.array([np.sin(a)*np.cos(b),np.cos(a)*np.cos(b),np.sin(b)]); r_=np.array([np.cos(a),-np.sin(a),0]); u_=np.cross(r_,f_)
    p=copy.deepcopy(p); p['look']=tuple(np.array([0,0,1.6])+f_*6+np.array([0,0,p.get('pelvis',(0,0,.95))[2]-.95])); 
    Rg,H,h=solve(ck,p); e=(H[IX['eye.L']]+H[IX['eye.R']])/2+Rg[IX['head']]@np.array([0,-.02,0]); e=np.array([-e[0],-e[1],e[2]])+r_*0; C=lambda q:r_*q[0]+u_*q[1]+f_*q[2]
    e=e+u_*up
    for S,hd in(('L',Lh),('R',Rh)):
        if hd is None: continue
        sg=-1 if S=='L' else 1; q=dict(curl=(10,14,14,16,18),spread=6); q.update({k:v for k,v in hd.items() if k not in('pos','fing','palm','pole')}); q['pos']=tuple(e+C(hd['pos'])); q['fing']=tuple(C(hd['fing'])); q['palm']=tuple(C(hd['palm'])); q['pole']=tuple(C(hd.get('pole',(sg*.8,-.8,-.1)))); p['hand'+S]=q
    r=player(s_,p,(x,y,z),yaw,pov=True,tape=True,air=air,sim=sim); W=lambda q:r['R']@np.array([-q[0],-q[1],q[2]])
    E=np.array([x,y,z])+W(e)+[0,0,SOLE]; cam(E,E+W(f_),fov,roll,dof,fst); r['E']=E; r['C']=lambda q:E+W(C(q)); r['D']=lambda q:W(C(q)); return r
def P_(k,p,x,y,z=0,yaw=0,**kw): return player(ELENCO[k] if isinstance(k,str) else k,p,(x,y,z),yaw,**kw)
def rivs(sp_,kit='darsena',sh=(.004,.022,.028),**k):
    for (i,p,x,y,z,yw,sim) in sp_: player(rival(i,kit,sh),p,(x,y,z),yw,sim=sim,air=.4 if z>.1 else 0,**k)
AND=dict(kit='andina',sh=(.010,.014,.060))
def mod(p,**k): 
    q=copy.deepcopy(p)
    for a,b in k.items():
        if isinstance(b,dict) and a in q: q[a]={**q[a],**b}
        else: q[a]=b
    return q
@reg(1)
def s1():
    galpon(people=False,lamps=True); net()
    p=mod(parado,look=(-.6,8,2.0),chest_rot=(0,0,6),handR=dict(pos=(.36,.10,1.02),fing=(-.55,.35,-.75),palm=(-.75,-.1,.35),pole=(.9,-.8,0),curl=(16,22,22,24,28),spread=8))
    r=P_('vos',p,1.15,-9.9,0,4); h=r['J']['finger3-1.R']; ball(h+np.array([-.02,.055,.085]),rot=(25,40,10)); cam((-.35,-13.4,.95),(.10,-5,1.62),58,dof=3.8,fst=4)
    return r
@reg(2)
def s2():
    world((.35,.42,.55),.5); wl=mat('pared',(.42,.50,.47),.9,bump=(30,.2,.002)); quad([[-4,2.6,0],[4,2.6,0],[4,2.6,3],[-4,2.6,3]],wl); quad([[-3.0,-5,0],[-3.0,2.6,0],[-3.0,2.6,3],[-3.0,-5,3]],wl); rect(-6,-6,6,2.6,0,floormat('casa')); quad([[-4,2.58,0],[4,2.58,0],[4,2.58,.10],[-4,2.58,.10]],mat('zoc',(.8,.78,.72),.6))
    sf=mat('sofa',(.32,.10,.05),.9,sheen=.4,bump=(200,.4,.002)); box((1.75,2.0,.24),(1.9,.9,.42),sf,bev=.06); box((1.75,2.36,.62),(1.9,.24,.62),sf,bev=.08); box((.80,2.0,.45),(.22,.9,.62),sf,bev=.07); box((2.7,2.0,.45),(.22,.9,.62),sf,bev=.07); box((1.35,2.12,.62),(.46,.16,.42),mat('alm',(.65,.55,.38),.9,sheen=.4),12,bev=.07)
    wd=pbr('brown_planks_05',2.4,(.75,.6,.45)); box((-1.75,2.32,.42),(1.3,.42,.06),wd); box((-1.75,2.32,.80),(1.3,.42,.05),wd); [box((-1.75+s*.63,2.32,.42),(.05,.42,.84),wd) for s in(-1,1)]; rng=np.random.default_rng(1)
    x=-2.3
    while x<-1.3: w=rng.uniform(.025,.05); hh=rng.uniform(.2,.3); box((x,2.3,.45+hh/2),(w*.94,.2,hh),mat('lib'+str(int(rng.integers(5))),[(.35,.05,.04),(.05,.15,.18),(.6,.5,.3),(.1,.1,.12),(.5,.25,.05)][int(rng.integers(5))],.7)); x+=w
    cyl((-1.3,2.3,.83),(-1.3,2.3,.86),.08,wd,20); cyl((-1.3,2.3,.86),(-1.3,2.3,1.10),.012,wd,10); cyl((-1.3,2.3,1.08),(-1.3,2.3,1.32),.17,mat('pant',(1,.72,.42),emit=5),28,.11); o=bpy.data.objects.new('l',bpy.data.lights.new('l','POINT')); o.data.energy=28; o.data.color=(1,.66,.35); o.data.shadow_soft_size=.1; o.location=(-1.3,2.15,1.2); bpy.context.scene.collection.objects.link(o)
    fr=decal('cuadro','<svg width="600" height="800"><rect width="600" height="800" fill="#e9dfc8"/><circle cx="300" cy="330" r="170" fill="#c8402a"/><path d="M0 560h600v240H0z" fill="#0f4a50"/><path d="M80 560l220-330 220 330z" fill="#e2952a" opacity=".9"/></svg>',600,800); quad([[.35,2.57,1.35],[1.0,2.57,1.35],[1.0,2.57,2.22],[.35,2.57,2.22]],imgmat(fr)); beams([((.33,2.56,1.33),(1.02,2.56,1.33),.03,.03),((.33,2.56,2.24),(1.02,2.56,2.24),.03,.03),((.33,2.56,1.33),(.33,2.56,2.24),.03,.03),((1.02,2.56,1.33),(1.02,2.56,2.24),.03,.03)],mat('marco',(.02,.015,.01),.5))
    # planta
    pot=mat('maceta',(.40,.14,.07),.8); cyl((-2.55,1.7,0),(-2.55,1.7,.34),.13,pot,24,.18); lf=mat('hoja',(.035,.12,.03),.45); 
    for i in range(26):
        a=i*2.4; e=rng.uniform(.5,1.2); L_=rng.uniform(.5,1.0); q=np.array([[np.cos(a)*L_*t*np.cos(e*(1-.6*t)),np.sin(a)*L_*t*np.cos(e*(1-.6*t))*.8,.32+L_*np.sin(e)*t*(1.25-.45*t)] for t in np.linspace(0,1,8)]); w=.05*np.sin(np.linspace(.2,np.pi,8)); s=np.array([-np.sin(a),np.cos(a),0]); v=np.concatenate([q+s*w[:,None],q-s*w[:,None]])+[-2.55,1.7,0]; mesh('hoja',v,np.array([[j,j+1,j+9,j+8] for j in range(7)]),lf)
    area((-2.6,-2.0,2.1),(0,0,1.2),1.4,120,(.80,.90,1)); area((.8,-2.6,1.2),(0,0,1.2),.6,16,(.7,.85,1))
    sp_=dict(VOS); sp_.update(num='c',kit='civil',shorts=(.045,.05,.06),height=1.78,seed=1,tone='media',hair='corto',sweat=.05,muscle=.5,hcol=(.03,.018,.01),knee=None,shoe=((.75,.74,.70),(.75,.74,.70)))
    p=mod(armado,look=(0,3,1.35),chest_rot=(0,0,0),footL=dict(pos=(-.17,0,0),pitch=0),footR=dict(pos=(.17,0,0),pitch=0)); r=player(sp_,esc(p,.93),(0,0,0),180,eff=-.35); cam((0,-3.05,1.22),(0,0,1.14),58); return r
@reg(4)
def s4():
    world((.10,.09,.09),1.); br=pbr('brick_wall_006',2.4,(1,.86,.76),val=.9,coord='World'); quad([[-6,1.9,0],[6,1.9,0],[6,1.9,4],[-6,1.9,4]],br); quad([[-6,1.89,0],[6,1.89,0],[6,1.89,1.25],[-6,1.89,1.25]],pbr('painted_plaster_wall',3,(.05,.23,.235),val=1.1)); rect(-6,-6,6,1.9,0,floormat('vest',PET,.8))
    lk=mat('locker',(.02,.10,.105),.35,metal=.3,coat=.3,bump=(18,.15,.004)); lk2=mat('locker2',(.16,.008,.016),.35,metal=.3,coat=.3,bump=(18,.15,.004)); dk=mat('ranura',(.004,.006,.006),.6)
    for i in range(9):
        x=-4.0+i*.62; o=box((x,1.6,1.02),(.59,.5,1.95),lk2 if i in(2,6) else lk,bev=.012); [box((x,1.345,1.62+j*.05),(.30,.01,.014),dk) for j in range(4)]; box((x+.21,1.335,1.05),(.03,.03,.12),mat('manija',(.6,.6,.58),.25,metal=1))
        f=decal(f'nl{i}',f'<svg width="200" height="200"><text x="100" y="170" text-anchor="middle" font-family="Saira Extra Condensed" font-weight="800" font-size="200" fill="#f1dfb8">{(4,9,1,7,11,14,2,10,5)[i]}</text></svg>',200,200); quad([[x-.12,1.343,1.22],[x+.12,1.343,1.22],[x+.12,1.343,1.46],[x-.12,1.343,1.46]],imgmat(f))
    wd=pbr('weathered_brown_planks',2.2,(.9,.72,.55)); beams([((-4,.72,.46),(1.6,.72,.46),.34,.05)],wd); [box((x,.72,.22),(.05,.3,.44),lk) for x in(-3.4,-1.2,1.0)]; ball((-2.0,.72,.59),rot=(10,60,20)); 
    area((-2.6,-1.6,3.2),(.1,0,1.2),1.0,150,(1,.78,.52)); area((3.0,.8,2.6),(.2,0,1.4),.7,120,(.55,.80,1)); area((0,-3,1.2),(0,0,1.2),1.5,14,(1,.9,.8))
    for x in(-2.4,.6): cyl((x,.9,3.0),(x,.9,3.22),.27,mat('pantalla',(.03,.10,.095),.3,coat=.6),24,.05); cyl((x,.9,2.99),(x,.9,3.0),.24,mat('foco4',(1,.72,.40),emit=9),24)
    p=mod(parado,look=(-.55,4,1.75),chest_rot=(-2,0,-8),pelvis_rot=(0,3,-4),handR=dict(pos=(.30,.12,1.02),fing=(-.6,.45,-.5),palm=(-.65,-.2,.55),pole=(1,-.6,0),curl=(16,22,22,24,28),spread=8),handL=dict(pos=(-.30,.02,1.08),fing=(.75,.35,-.55),palm=(.4,.25,.9),pole=(-1,-.35,-.1),curl=(30,60,70,75,75)))
    r=P_('vos',p,.35,0,0,192,eff=-.25,tape=True); h=r['J']['finger3-1.R']; ball(h+np.array([.02,-.06,.09]),rot=(25,40,10)); cam((.0,-3.25,1.42),(-.45,0,1.20),50,dof=3.2,fst=2.2); return r
def recep_scene(ghost=False):
    galpon(); net()
@reg(5)
def s5():
    galpon(sun_el=33); net(); pl=mod(recep,pelvis=(0,-.12,.80),pelvis_rot=(14,0,0),chest_rot=(24,0,0)); V=dict(vista=(0,-15),fov=88)
    r=POV(pl,.4,-5.6,0,Lh=dict(pos=(-.21,-.20,.44),fing=(.18,-.05,.98),palm=(.55,.80,.05),curl=(6,20,24,28,30)),Rh=dict(pos=(.21,-.20,.44),fing=(-.18,-.05,.98),palm=(-.55,.80,.05),curl=(6,20,24,28,30)),**V)
    g=POV(pl,.4,-5.6,0,Lh=dict(pos=(-.026,-.215,.50),fing=(.06,-.12,.98),palm=(1,.05,.1),curl=(4,28,34,38,40)),Rh=dict(pos=(.026,-.205,.50),fing=(-.06,-.12,.98),palm=(-1,.05,.1),curl=(4,26,32,36,38)),sim=False,**V)
    gm=bpy.data.materials.new('fant');N,K=nodes(gm);N.remove(N['Principled BSDF']);t=N.new('ShaderNodeBsdfTransparent');e=N.new('ShaderNodeEmission');e.inputs[0].default_value=(.45,1,.80,1);e.inputs[1].default_value=1.5;f=N.new('ShaderNodeLayerWeight');f.inputs[0].default_value=.40;x=N.new('ShaderNodeMixShader');K.new(f.outputs['Facing'],x.inputs[0]);K.new(t.outputs[0],x.inputs[1]);K.new(e.outputs[0],x.inputs[2]);K.new(x.outputs[0],N['Material Output'].inputs[0])
    for o in g['O']:
        if o.name.startswith('piel'): o.data.materials.clear(); o.data.materials.append(gm); o.visible_shadow=False; o.visible_diffuse=False
        else: o.hide_render=True
    v=mod(parado,look=(0,4,2.6),chest_rot=(6,0,0),pelvis=(0,-.02,.93),handL=dict(pos=(-.16,.52,1.42),fing=(.1,.55,.8),palm=(.2,-.5,.8),pole=(-.7,-.3,-.7),curl=(8,14,14,16,18)),handR=dict(pos=(.16,.52,1.42),fing=(-.1,.55,.8),palm=(-.2,-.5,.8),pole=(.7,-.3,-.7),curl=(8,14,14,16,18))); P_('vera',esc(v,.92),-.05,-1.7,0,180,eff=-.4); P_('toro',parado,-2.6,-1.2,0,160,sim=False)
    b0=np.array([.0,-2.1,1.75]); b1=r['C']((0,-.12,.45)); tr=arc(b0,b1,.62); ball(tr[13],rot=(40,10,70)); glow(dash(tr[16:34],1),(.45,1,.80),.006,4); return r
@reg(6)
def s6():
    galpon(); net(); r=POV(mod(recep,pelvis=(0,-.18,.74)),-.7,-6.2,0,vista=(0,-14),fov=92,Lh=dict(pos=(-.036,-.20,.53),fing=(.06,-.20,.97),palm=(1,.05,.1),curl=(4,28,34,38,40)),Rh=dict(pos=(.036,-.19,.53),fing=(-.06,-.20,.97),palm=(-1,.05,.1),curl=(4,26,32,36,38)),dof=1.6,fst=11)
    w=(r['J']['wrist.L']+r['J']['wrist.R'])/2; b_=r['C']((.02,.03,.70)); ball(b_,rot=(70,30,20),squash=(nz(b_-w),.10)); drops(w+[0,.03,.06],(0,.35,.8),150,.6,(.0010,.0036),seed=3,v=.34)
    P_('vera',mod(armado,look=(-.6,-4,1.6),handL=dict(pos=(-.25,.33,1.35)),handR=dict(pos=(.25,.33,1.35))),1.3,-1.6,0,205,sim=False); P_('toro',base,-3.2,-2.6,0,-70); P_('ibarra',listo,2.3,-4.2,0,60)
    rivs([(0,base,-1.6,1.2,0,180,False),(1,base,1.2,1.4,0,180,False),(3,corre,.6,7.6,0,180,False),(4,base,3,5.5,0,180,False),(2,listo,-2.6,5.2,0,175,False)]); return r
@reg(7)
def s7():
    galpon(sun_el=33); net(); r=POV(mod(armado,handL=None,handR=None) if 0 else armado,1.2,-1.05,0,86,vista=(0,21),fov=94,Lh=dict(pos=(-.135,-.03,.46),fing=(.22,.86,.42),palm=(.45,.0,.85),curl=(16,20,18,18,22),spread=12,thumb=(-10,0)),Rh=dict(pos=(.135,-.03,.46),fing=(-.22,.86,.42),palm=(-.45,.0,.85),curl=(16,20,18,18,22),spread=12,thumb=(-10,0)))
    ball(r['C']((0,.155,.60)),rot=(20,70,10)); P_('toro',rem_carga,-1.95,-1.18,.48,-18,air=.5,eff=.7); rivs([(0,bloqueo,-2.4,.45,.35,180,True),(1,base,-1.2,.8,0,180,False)]); return r
@reg(8)
def s8():
    galpon(); net(); r=POV(mod(rem_golpe,chest_rot=(8,-10,14)),.05,-1.38,.74,vista=(0,7),fov=98,Lh=dict(pos=(-.36,-.23,.34),fing=(.45,.45,.62),palm=(.6,-.55,-.4),curl=(16,26,30,34,38)),Rh=dict(pos=(.21,.11,.50),fing=(-.10,.88,.46),palm=(-.12,-.45,.88),curl=(8,10,9,9,12),spread=11,thumb=(-14,0)),air=.5)
    m=(r['J']['finger3-2.R']+r['J']['finger3-1.R'])/2; n=nz(-r['D']((-.16,-.30,.9))); ball(m-n*(.105*.80+.014),rot=(35,20,10),squash=(n,.22)); drops(m-n*.05,(-.1,.9,.3),90,.7,(.0010,.0034),seed=5,v=.35)
    rivs([(0,esc(bloqueo,1.04),-.70,.40,.50,180,True),(1,esc(bloqueo,1.03),.78,.42,.30,180,True)],eff=.7); rivs([(2,listo,-2.9,5.6,0,165,False),(4,listo,3.0,5.2,0,195,False),(5,listo,.0,7.2,0,180,False)]); return r
@reg(9)
def s9():
    galpon(sun_az=78); net(); r=POV(bloqueo,0,-.52,.80,vista=(0,1),fov=96,Lh=dict(pos=(-.21,.02,.46),fing=(-.06,.93,.35),palm=(.12,-.30,.95),curl=(4,6,6,6,8),spread=13,thumb=(-16,0)),Rh=dict(pos=(.21,.02,.46),fing=(.06,.93,.35),palm=(-.12,-.30,.95),curl=(4,6,6,6,8),spread=13,thumb=(-16,0)),air=.4)
    s=player(rival(3),mod(rem_golpe,look=(0,3,2.0)),(-.12,1.45,.68),181,air=.5,eff=.9); h=(s['J']['finger3-1.R']+s['J']['finger3-2.R'])/2; ball(h*.62+r['C']((-.01,.08,.55))*.38,rot=(50,10,30)); rivs([(2,base,-2.6,2.4,0,170,False),(4,base,2.4,3.2,0,190,False),(5,base,1.4,6.4,0,180,False),(1,mod(base),1.5,1.4,0,150,False)]); return r
@reg(10)
def s10():
    terraza(); r=POV(mod(saque,pelvis_rot=(0,0,-6),chest_rot=(-4,-2,-10)),1.2,-9.5,0,vista=(-6,15),fov=92,Lh=dict(pos=(-.20,-.03,.54),fing=(.10,.62,.78),palm=(.15,.78,-.60),curl=(6,14,12,14,18),spread=9),Rh=dict(pos=(.42,.09,.36),fing=(-.15,.97,.15),palm=(-.35,-.05,.93),curl=(12,14,14,16,20),spread=8))
    ball(r['C']((-.055,.30,.92)),rot=(20,40,60)); rivs([(0,listo,-2.6,5.2,0,170,False),(1,base,.6,1.1,0,180,False),(2,listo,2.8,5.6,0,190,False),(4,listo,.2,7.2,0,180,False),(3,base,-1.8,1.2,0,180,False)]); P_('vera',base,1.6,-1.2,0,10,sim=False); P_('toro',base,-1.7,-1.4,0,0,sim=False); P_('ibarra',listo,-2.8,-5.2,0,0); return r
@reg(11)
def s11():
    galpon(sun_el=20); net(); r=player(VOS,planch,(-.6,-3.7,0),10,pov=True,tape=True); h=r['J']['finger3-1.R']; b=np.array([h[0]-.02,h[1]+.05,.05+.105+.05]); ball(b,rot=(20,50,30)); P_('vera',mod(corre,look=(0,3,.3)),3.1,-.9,0,130); P_('soler',mod(listo,look=(0,3,.2)),-2.9,-1.9,0,-120)
    rivs([(0,base,-1.0,1.0,0,180,False),(1,base,1.1,1.2,0,180,False),(3,base,.3,5.4,0,180,False)]); e=r['eye']; c=np.array([-.72,-3.72,.40]); cam(c,b+np.array([.05,1.2,.26]),92,-7,dof=.95,fst=5); return r
def remate_estadio(z=.66):
    g=mod(rem_golpe,handR=dict(pos=(.24,.42,2.18),fing=(-.05,.40,.92),palm=(-.05,.92,-.38)),footL=dict(pos=(-.10,-.55,.20),pitch=52),footR=dict(pos=(.16,-.62,.30),pitch=55),look=(.1,2.4,2.5)); r=P_('vos',g,0,-1.15,z,0,air=.55,eff=.9,tape=True); m=(r['J']['finger3-2.R']+r['J']['finger3-1.R'])/2; n=nz(np.array([.05,-1,-.32])); ball(m-n*(.105*.80+.012),rot=(35,20,10),squash=(n,.24)); return r,m,n
@reg(12)
def s12():
    estadio(); r,m,n=remate_estadio(); rivs([(0,esc(bloqueo,1.04),-.55,.40,.46,180,True),(1,esc(bloqueo,1.03),.72,.42,.36,180,True)],**AND,eff=.7); rivs([(4,listo,-2.6,6.0,0,170,False),(5,listo,2.8,5.8,0,190,False)],**AND)
    drops(m,(0,-.1,.5),420,1.1,(.0012,.0058),seed=7,v=.55); drops(r['J']['head'],(0,-.8,.3),160,.8,(.001,.004),seed=8,v=.5)
    c=m-n*.1; glow([arc(c,(1.7,6.8,.1),.15)],(1,.62,.16),.014,9); glow(dash(arc(c,(-3.9,5.2,.1),.12),1),(.92,.88,.76),.007,3); glow(dash(arc(c,(3.9,2.6,.1),.10),1),(.92,.88,.76),.007,3)
    cam((-1.95,-2.75,1.62),(.28,-.35,2.48),66,-4); return r
@reg(13)
def s13():
    galpon(); net(); P_('vera',armado,-.9,-.9,0,-95); P_('toro',rem_carga,2.4,-1.9,.45,5,air=.5); P_('soler',corre,-2.4,-3.2,0,20); P_('ibarra',base,2.6,-5.9,0,10); P_({**ELENCO['paz'],'kit':'andina'},listo,-1.3,-7.0,0,0); P_('vos',mod(corre),.6,-4.0,0,0)
    ball((1.5,-1.35,3.55),rot=(20,30,50)); rivs([(0,bloqueo,1.7,.45,.30,180,True),(1,mod(corre),.4,1.0,0,-90+180-180,True),(2,listo,-3.0,4.4,0,175,False),(3,listo,2.8,6.6,0,185,False),(4,listo,-.6,7.4,0,180,False),(5,base,-2.6,1.0,0,180,False)]); cam((-6.6,-7.6,3.5),(.65,-.2,1.75),66); return r0()
def r0(): return None
@reg(14)
def s14():
    playa(sun_el=16,sun_az=-62,people=True,st=.8); B1=dict(barefoot=True,knee=None,kit='playa',shorts=(.10,.02,.012)); B2=dict(barefoot=True,knee=None,kit='playa2',shorts=(.008,.06,.06))
    P_({**VOS,**B1},base,1.7,-4.9,0,0); P_({**ELENCO['ibarra'],**B1},armado,-.8,-1.7,0,30); player({**rival(2),**B2},listo,(-1.7,4.4,0),180); player({**rival(3),**B2},bloqueo,(1.2,.5,.3),180); ball((.6,-1.9,3.2),rot=(40,20,30)); 
    glow([[(np.cos(a)*.55+1.25,np.sin(a)*.55-2.6,.07) for a in np.linspace(0,6.283,40)]],(1,.80,.30),.022,5); glow(dash(arc((.6,-1.9,.08),(1.25,-2.6,.08),0,14),1),(1,.80,.30),.018,5); cam((-.3,.01,11.6),(-.3,0,0),76,90); return None
@reg(15)
def s15():
    playa(); B1=dict(barefoot=True,knee=None,kit='playa',shorts=(.10,.02,.012)); B2=dict(barefoot=True,knee=None,kit='playa2',shorts=(.008,.06,.06))
    r=POV(mod(rem_carga,chest_rot=(-4,-3,-10),pelvis_rot=(0,0,-6)),1.3,-2.2,.36,18,vista=(0,14),fov=94,Lh=dict(pos=(-.22,-.02,.56),fing=(.16,.72,.66),palm=(.25,-.62,.74),curl=(14,8,22,28,34),spread=6),Rh=dict(pos=(.40,.12,.34),fing=(-.08,.98,.10),palm=(-.30,-.05,.95),curl=(10,10,12,14,18),spread=8),spec=B1,air=.5)
    ball(r['C']((.02,.42,1.05)),rot=(30,70,20)); P_({**ELENCO['ibarra'],**B1},mod(armado,look=(1.4,.6,3.0)),-1.55,-1.0,0,-60); player({**rival(3),**B2},esc(bloqueo,1.02),(.30,.45,.22),180,air=.4); player({**rival(2),**B2},listo,(-2.6,5.2,0),180); return r
@reg(16)
def s16():
    playa(sun_el=7,sun_az=2); B1=dict(barefoot=True,knee=None,kit='playa',shorts=(.10,.02,.012)); g=mod(planch,pelvis=(0,-.70,.36),pelvis_rot=(80,0,0),chest_rot=(66,10,6),footL=dict(pos=(-.20,-1.55,.42)),footR=dict(pos=(.24,-1.48,.62)),handL=dict(pos=(-.34,.34,.20),fing=(0,1,-.1)),handR=dict(pos=(.24,.62,.30),fing=(.02,1,.12),palm=(0,-.12,1)))
    r=P_({**ELENCO['ibarra'],**B1,'pierna':.86,'shorts':(.012,.05,.06)},g,.7,-4.6,.05,62,air=.5,eff=.7); h=r['J']['finger3-1.R']; ball(h+np.array([-.10,.05,.26]),rot=(40,30,10)); sm=mat('granos',(.95,.62,.34),.8); c=np.array(r['J']['wrist.L']); drops(c*[1,1,0]+[-.1,.1,.03],(-.35,.35,.75),3200,.5,(.0025,.010),sm,3,.95); drops(c*[1,1,0]+[.5,-.2,.03],(-.2,.3,.6),2200,.7,(.002,.009),sm,4,.8); drops(np.array(r['J']['foot.L'])*[1,1,0]+[0,0,.05],(.2,-.2,.8),1300,.6,(.002,.009),sm,5,.6)
    P_({**VOS,**B1},mod(corre,look=(0,3,.3)),-2.6,-2.6,0,150); player({**rival(3),'barefoot':True,'knee':None,'kit':'playa2','shorts':(.008,.06,.06)},base,(-.8,1.4,0),180,sim=False); cam((-1.0,-8.3,.50),(.05,-4.0,.98),58,-3,dof=3.9,fst=4); return r
@reg(17)
def s17():
    terraza(); P_('ibarra',mod(rem_golpe,footL=dict(pos=(-.10,-.55,.20),pitch=52),footR=dict(pos=(.16,-.62,.30),pitch=55),look=(.1,2.4,2.2)),.25,-1.1,.62,0,air=.5,eff=.8,sway=(0,-.7,.5)); ball((.52,-.52,3.06),rot=(30,20,50)); rivs([(3,bloqueo,.05,.42,.42,180,True),(1,mod(bloqueo),.95,.45,.30,180,True),(2,listo,-2.6,5,0,175,False)]); P_('vera',mod(base,look=(1.5,1.2,2.6)),-1.9,-1.2,0,-50); P_('soler',listo,2.3,-4.6,0,10); cam((-2.7,-5.4,.62),(.35,.6,2.42),70,-3); return None
@reg(18)
def s18():
    estadio(conf=False,side='tunel',screen=decal('pantalla18','<svg width="1280" height="720"><rect width="640" height="720" fill="#7d0f20"/><rect x="640" width="640" height="720" fill="#16225c"/><text x="320" y="330" text-anchor="middle" font-family="Truculenta" font-weight="900" font-size="150" fill="#fff2d6">GALPÓN</text><text x="960" y="330" text-anchor="middle" font-family="Truculenta" font-weight="900" font-size="150" fill="#fff">ANDINA</text><rect y="440" width="1280" height="190" fill="#ffb627"/><text x="640" y="585" text-anchor="middle" font-family="Truculenta" font-weight="900" font-size="150" letter-spacing="14" fill="#1a0a06">LA FINAL</text></svg>',1280,720)); dk=mat('tunel',(.018,.018,.022),.55,bump=(4,.3,.02)); 
    for s in(-1,1): box((s*1.75,-19.6,1.6),(.25,9,3.2),dk)
    box((0,-19.6,3.05),(3.7,9,.25),dk); rect(-1.7,-24,1.7,-15.2,.004,mat('goma',(.02,.02,.024),.22)); em=mat('tubo_l',(1,.33,.20),emit=30); [cyl((s*1.6,-23,.10),(s*1.6,-15.3,.10),.018,em) for s in(-1,1)]
    w=lambda k:mod(parado,pelvis_rot=(3,0,4*k),chest_rot=(4,0,-5*k),footL=dict(pos=(-.12,.26*k,0 if k>0 else .04),pitch=0 if k>0 else 30),footR=dict(pos=(.12,-.26*k,.04 if k>0 else 0),pitch=30 if k>0 else 0),pelvis=(0,0,.90),look=(0,6,2.1),handL=dict(pos=(-.32,-.12*k+.03,.94)),handR=dict(pos=(.32,.16*k+.03,.94)))
    P_('toro',w(1),.72,-17.2,0,0); P_('vera',esc(w(-1),.92),-.62,-15.9,0,0,sway=(.4,0,0)); P_('ibarra',esc(w(1),.95),.30,-13.4,0,0,sim=True); P_('soler',w(-1),-1.3,-12.0,0,0,sim=False); cam((-.10,-20.4,1.66),(.05,-10,2.15),76); return None
@reg(19)
def s19():
    estadio(key=.75); r,m,n=remate_estadio(.70); rivs([(0,esc(bloqueo,1.04),-1.05,.40,.46,180,True)],**AND,eff=.7); drops(m,(0,-.1,.5),260,1.1,(.0012,.005),seed=7,v=.5); cam((2.05,1.35,1.72),(.05,-.95,2.38),56,5,dof=3.1,fst=2.4); return r
@reg(20)
def s20():
    estadio(conf=True,key=.62,led='CAMPEONES',screen=decal('pantallaF','<svg width="1280" height="720"><rect width="1280" height="720" fill="#7d0f20"/><text x="640" y="250" text-anchor="middle" font-family="Truculenta" font-weight="900" font-size="190" letter-spacing="8" fill="#ffcf7a">CAMPEONES</text><text x="640" y="600" text-anchor="middle" font-family="Saira Extra Condensed" font-weight="800" font-size="360" fill="#fff2d6">15 – 13</text></svg>',1280,720)); fe=mod(festejo); a=mod(festejo,handL=dict(pos=(-.46,.42,1.62),fing=(-.2,.8,.4),palm=(.6,.5,.4),curl=(12,20,24,26,30)),handR=dict(pos=(.44,.44,1.66),fing=(.2,.8,.4),palm=(-.6,.5,.4),curl=(12,20,24,26,30)),look=(0,3,1.8))
    P_('toro',mod(fe,look=(0,3,1.8)),-1.15,-3.0,.10,172,eff=-1.); P_('vera',esc(a,.92),.05,-3.15,0,182,eff=-1.); P_('ibarra',esc(mod(fe,look=(0,3,1.8)),.95),1.15,-2.9,.05,196,eff=-1.,sway=(.5,0,.3)); P_('soler',fe,2.1,-1.6,0,205,eff=-.8); P_({**ELENCO['paz'],'kit':'casa'},esc(fe,.9),-2.35,-1.7,0,160,eff=-.8)
    r=POV(festejo,0,-5.05,0,vista=(0,5),fov=86,Lh=dict(pos=(-.34,-.03,.46),fing=(-.05,.93,.32),palm=(.25,-.3,.92),curl=(8,12,12,14,16),spread=12,thumb=(-10,0)),Rh=dict(pos=(.34,.0,.46),fing=(.05,.93,.32),palm=(-.25,-.3,.92),curl=(8,12,12,14,16),spread=12,thumb=(-10,0))); return r
EXP={1:.35,2:.2,4:.35,5:.45,6:.45,7:.5,8:.5,9:.5,10:.7,11:.5,12:.1,13:.5,14:.1,15:.1,16:.15,17:.65,18:.2,19:.1,20:.0}
if __name__=='__main__':
    mode=sys.argv[1]
    for n in map(int,sys.argv[2:]):
        try:
            reset(); r=A[n](); bpy.context.view_layer.update()
            if r:
                J={k:[float(x) for x in (r['R'].T@(np.array(p)))] for k,p in r['J'].items() if k.split('.')[0] in('head','neck01','upperarm01','lowerarm01','wrist','upperleg01','lowerleg01','foot','finger3-1','root')}; json.dump(J,open(f'out/j{n:02d}.json','w'))
            if mode=='p': render(f'out/p{n:02d}.png',640,360,10,exp=EXP[n])
            elif mode=='f': render(f'out/f{n:02d}.png',1440,810,18,exp=EXP[n],bounces=5)
        except Exception as e:
            import traceback; traceback.print_exc(); print('FALLO',n,flush=True)
