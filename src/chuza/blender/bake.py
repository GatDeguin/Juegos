# Hornea una sede: malla estática unida, atlas de color por luz, piso, mural, sondas y panoramas.
import sys,json,struct
import lib
from sedes import *
import sedes,shots,cv2
P='/home/claude/work/pack/'
V=sys.argv[1]; Q=int(sys.argv[2]) if len(sys.argv)>2 else 48
rec=dict(globes=[],balls=[],pins=[])
def f_ball(k,loc,rot=None,**kw): rec['balls'].append([k,*map(float,loc),*(rot if rot else (1,0,0,0))])
def f_pin(x,y,z=0,rot=None,duck=False): rec['pins'].append([float(x),float(y)])
og=lib.globe
def f_globe(x,y,z,st=9,r=.135,col=(1,.72,.43),ceil=3.05,cord=True):
    s=og(x,y,z,st,r,col,ceil,cord); bpy.data.objects.remove(s); rec['globes'].append([float(x),float(y),float(z),float(r),float(st)])
for m in(lib,sedes): m.ball=f_ball; m.pin=f_pin; m.globe=f_globe
reset(); random.seed(5)
if V=='subsuelo': subsuelo(3,pins=True,score=None,returns=True); fondo(); [silla(x,-4.3+.0*k,math.pi*.0,CH if k%2 else PE) for k,x in enumerate((-5.2,-4.55,-3.2,3.4,4.05,5.3))]
elif V=='estacion': estacion(score=None,pins=True)
else: salina(pins=True)
sc=bpy.context.scene; bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
SKIP={'mural','mural2','lona','sal','inlay','foul'}; FLOOR={'lane','app'}
groups={'sala':[],'mural':[]}; kill=[]
CLS={'nogal':1,'laton':2,'cromo':3,'azulejo':4,'azulejo2':5,'blanco':6,'verde':7,'verde2':7,'divisor':8,'divisorE':8,'canaleta':9,'esmalte':8,'hormigon':10,'linea':11,'negro':12,'telon':12,'kick':13,'marco':12,'hierro':12,'tubo':20,'esfera':21,'granito':14,'pleno':15,'faldon':12}
def cls(n): return CLS.get(n.split('.')[0],16)
ob=[o for o in sc.objects if o.type=='MESH']
data=dict(pos=[],nor=[],cl=[],faces=[]); mur=[]
big=bmesh.new(); mats=[]; lay=big.faces.layers.int.new('cl')
for o in ob:
    e=o.evaluated_get(dg); me=e.to_mesh(); mn=o.data.materials[0].name if o.data.materials else ''
    base=mn.split('.')[0]
    if base in('mural','mural2','lona'): mur.append([tuple(o.matrix_world@v.co) for v in o.data.vertices]); kill.append(o); o['mur']=1; continue
    if base=='sal' or base.startswith('cerro'): kill.append(o); continue
    if base in FLOOR or base in('inlay','foul'): o['piso']=1; continue
    t=bpy.data.meshes.new_from_object(e); t.transform(o.matrix_world); o['sala']=1; o['cl']=cls(mn); groups['sala'].append((o,t,cls(mn),o.data.materials[0]))
# unir sala
J=[]
for o,t,c,mt in groups['sala']:
    n=bpy.data.objects.new('S',t); sc.collection.objects.link(n); t.materials.clear(); t.materials.append(mt); a=t.attributes.new('cl','FLOAT','FACE'); a.data.foreach_set('value',[float(c)]*len(t.polygons)); J.append(n)
for o,_,_,_ in groups['sala']: bpy.data.objects.remove(o)
bpy.ops.object.select_all(action='DESELECT')
for n in J: n.select_set(True)
bpy.context.view_layer.objects.active=J[0]; bpy.ops.object.join(); S=bpy.context.view_layer.objects.active; S.name='sala'
S.data.uv_layers.new(name='lm'); S.data.uv_layers.active=S.data.uv_layers['lm']; S.data.uv_layers['lm'].active_render=False
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(50),island_margin=.0008,area_weight=0,scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
print('sala',len(S.data.polygons),'caras',flush=True)
def bake(o,size,typ,filt,spp,uv='lm'):
    im=bpy.data.images.new('b',size[0],size[1],float_buffer=True,alpha=False); im.colorspace_settings.name='Non-Color'
    for m in o.data.materials:
        t=m.node_tree; n=t.nodes.get('BK') or t.nodes.new('ShaderNodeTexImage'); n.name='BK'; n.image=im; t.nodes.active=n
        for q in t.nodes: q.select=False
        n.select=True
    o.data.uv_layers.active=o.data.uv_layers[uv]; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
    sc.render.engine='CYCLES'; c=sc.cycles; c.samples=spp; c.use_adaptive_sampling=False; c.max_bounces=5; c.diffuse_bounces=4; c.sample_clamp_indirect=6; c.use_light_tree=True
    sc.render.bake.margin=6; import time; t0=time.time(); bpy.ops.object.bake(type=typ,pass_filter=filt); print('BAKE',o.name,typ,size,round(time.time()-t0),'s',flush=True)
    a=np.empty(size[0]*size[1]*4,'f'); im.pixels.foreach_get(a); return a.reshape(size[1],size[0],4)[::-1,:,:3].copy()
def deno(a,s=3): 
    b=np.log1p(np.clip(a,0,50)*8).astype('f'); b=cv2.bilateralFilter(b,7,.35,s); return np.expm1(b)/8
R=3.
def enc(a,name,q=90,R=3.): 
    np.save(O+name.replace('.webp','.npy'),a.astype('f2')); e=np.cbrt(np.clip(a/R,0,1)); cv2.imwrite(P+name,(e[...,::-1]*255+.5).astype('uint8'),[cv2.IMWRITE_WEBP_QUALITY,q])
white=N('blanco'); white.bsdf(Base_Color=(1.,1.,1.),Roughness=1.,Specular_IOR_Level=0.)
AT=4096 if V!='salina' else 1024
alb=bake(S,(AT,AT),'DIFFUSE',{'COLOR'},4); np.save(O+V+'-alb.npy',alb.astype('f2'))
if 'alb' in sys.argv:
    me=S.data; u=np.empty(len(me.loops)*2,'f'); me.uv_layers['lm'].data.foreach_get('uv',u); np.save(O+V+'-uvt.npy',u); print('SOLO ALBEDO',flush=True); sys.exit()
irr=deno(bake(S,(AT//2,AT//2),'DIFFUSE',{'DIRECT','INDIRECT'},Q)); irr=cv2.resize(irr,(AT,AT),interpolation=cv2.INTER_CUBIC)
print('alb',alb.mean(),'irr',irr.mean(),irr.max()); enc(np.clip(irr,0,99)*alb,V+'-sala.webp',90)
# piso
x0,x1,y0,y1={'subsuelo':(-7.2,7.2,-9.2,20.),'estacion':(-5.4,5.4,-10,20.),'salina':(-1.,1.,-4.8,20.2)}[V]
for o in sc.objects:
    if 'piso' in o: o.location.z-=.0008
F=obj('piso',[(x0,y0,.0002),(x1,y0,.0002),(x1,y1,.0002),(x0,y1,.0002)],[(0,1,2,3)],white.m); l=F.data.uv_layers.new(name='lm'); [setattr(l.data[i],'uv',q) for i,q in enumerate([(0,0),(1,0),(1,1),(0,1)])]
# recortar el piso a las zonas reales: se hornea entero, tapado por divisores
fl=deno(bake(F,(512,1024) if V!='salina' else (128,1024),'DIFFUSE',{'DIRECT','INDIRECT'},Q*3)); enc(fl,V+'-piso.webp',90); bpy.data.objects.remove(F)
# mural
if mur:
    M=mur[0]; mo=[o for o in kill if 'mur' in o][0]; mo.data.materials.clear(); mo.data.materials.append(white.m); mo.data.uv_layers[0].name='lm'; im=deno(bake(mo,(256,64),'DIFFUSE',{'DIRECT','INDIRECT'},Q*4)); enc(im,V+'-mural.webp',90)
# sondas: cubitos blancos, seis caras
ys=[-8,-5,-3,-1,1,4,7,10,13,16,17.6,18.4,19.4]; zs=[.12,.55,1.4]; cell=8; W=len(ys)*6*cell; Hh=len(zs)*cell; v=[];f=[];uv=[]
dirs=[(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)]; h=.012
for k,z in enumerate(zs):
    for i,y in enumerate(ys):
        c=np.array([0.02 if V!='salina' else 0,y,z])
        for d,n in enumerate(dirs):
            n=np.array(n,float); a=np.cross(n,[0,0,1.]) if abs(n[2])<.5 else np.array([1.,0,0]); b=np.cross(n,a); s=len(v)
            for (p,q) in((-1,-1),(1,-1),(1,1),(-1,1)): v.append(c+n*h+a*p*h*.6+b*q*h*.6); uv.append(((i*6+d+.5+p*.5)*cell/W,(k+.5+q*.5)*cell/Hh))
            nn=np.cross(np.array(v[s+1])-v[s],np.array(v[s+2])-v[s]); f.append((s,s+1,s+2,s+3) if nn@n>0 else (s+3,s+2,s+1,s))
o=obj('sondas',v,f,white.m); l=o.data.uv_layers.new(name='lm')
for p in o.data.polygons:
    for li in p.loop_indices: l.data[li].uv=uv[o.data.loops[li].vertex_index]
pb=bake(o,(W,Hh),'DIFFUSE',{'DIRECT','INDIRECT'},Q*8); pb=pb[::-1]; pr=np.array([[[pb[k*cell+2:(k+1)*cell-2,(i*6+d)*cell+2:(i*6+d+1)*cell-2].mean((0,1)) for d in range(6)] for i in range(len(ys))] for k in range(len(zs))]); bpy.data.objects.remove(o)
print('sondas piso y=-3',pr[1,2].round(2).tolist())
# malla
me=S.data; me.calc_loop_triangles(); nl=len(me.loops); co=np.empty(len(me.vertices)*3,'f'); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); li=np.empty(nl,'i'); me.loops.foreach_get('vertex_index',li)
nn=np.empty(nl*3,'f'); me.corner_normals.foreach_get('vector',nn); nn=nn.reshape(-1,3); u=np.empty(nl*2,'f'); me.uv_layers['lm'].data.foreach_get('uv',u); u=u.reshape(-1,2); cl=np.empty(len(me.polygons),'f'); me.attributes['cl'].data.foreach_get('value',cl); pl=np.empty(nl,'i')
for p in me.polygons: pl[p.loop_start:p.loop_start+p.loop_total]=p.index
T=np.empty(len(me.loop_triangles)*3,'i'); me.loop_triangles.foreach_get('loops',T)
key=np.concatenate([np.round(co[li],4),np.round(nn,2),np.round(u,5),cl[pl][:,None]],1); uq,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); I=inv.reshape(-1)[T]
np.savez(P+V+'.npz',pos=co[li][ix],nor=nn[ix],uv=u[ix],cl=cl[pl][ix],idx=I)
json.dump(dict(R=R,globes=rec['globes'],balls=rec['balls'],pins=[p for p in rec['pins'] if abs(p[0])>.9],mural=mur,piso=[x0,x1,y0,y1],ys=ys,zs=zs,probes=np.round(pr,4).tolist()),open(P+V+'.json','w'))
print('malla',len(ix),'vértices',len(I)//3,'triángulos',flush=True)
# panoramas
def pano(name,loc,w,spp):
    c=bpy.data.cameras.new('p'); c.type='PANO'
    try: c.panorama_type='EQUIRECTANGULAR'
    except Exception: c.cycles.panorama_type='EQUIRECTANGULAR'
    o=bpy.data.objects.new('p',c); o.location=loc; o.rotation_euler=(math.pi/2,0,0); sc.collection.objects.link(o); sc.camera=o; sc.render.resolution_x=w; sc.render.resolution_y=w//2; sc.render.resolution_percentage=100
    c2=sc.cycles; c2.samples=spp; c2.use_denoising=True; sc.view_settings.view_transform='Raw'; sc.render.image_settings.file_format='OPEN_EXR'; sc.render.filepath=O+name+'.exr'; bpy.ops.render.render(write_still=True)
    im=bpy.data.images.load(O+name+'.exr'); a=np.empty(w*(w//2)*4,'f'); im.pixels.foreach_get(a); a=a.reshape(w//2,w,4)[::-1,:,:3]; enc(a,name+'.webp',92,8.); print('PANO',name,a.mean(),a.max(),flush=True)
for g in rec['globes']: s=og(*g[:3],st=g[4],r=g[3],cord=False)
for o in list(sc.objects):
    if o.type=='LIGHT' and o.data.type=='POINT' and False: pass
if mur: mo.data.materials.clear(); nm={'subsuelo':'mural','estacion':'mural2','salina':'lona'}[V]; MATS.pop(nm,None); mm=image(nm,nm,.35,.4 if V=='subsuelo' else .35 if V=='estacion' else .12); mo.data.materials.append(mm)
for o in sc.objects:
    if 'piso' in o: o.location.z+=.0008
pano(V+'-env',(0,-1.4,1.2),1024,48)
if V!='salina': pano(V+'-env2',(0,16.9,.45),512,48)
print('LISTO',V,flush=True)
