"""Caballo de Crecida. Ejecutar en Blender --background --factory-startup
--python-exit-code 1 --python src/crecida/modelos/10_caballo.py.
Usar -- --preview para dos vistas de la reimportación en qa/crecida/caballo.
"""
import bpy, json, sys, struct, random
import numpy as np
from pathlib import Path
from math import tau, pi, sin, cos, exp, sqrt
from mathutils import Vector as V

root = Path(__file__).resolve().parent
name = '10_caballo'
spec = json.loads((root/'parts.json').read_text(encoding='utf8'))
body, ears, mane, bridle, saddle, legs = spec['parts'][name]['items']
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
rng=random.Random(57)
rand=rng.uniform
X,Y,Z=V((1,0,0)),V((0,1,0)),V((0,0,1))

def color(value):
    return V(tuple((int(value[i:i+2],16)/255.)**2.2 for i in range(0,6,2)))

# Variación de densidad y reflejo de las fibras, en dirección del crecimiento.
def brush():
    n = 512
    img = bpy.data.images.new('Pelo zaino',width=n,height=n,alpha=False)
    noise=np.random.default_rng(917).normal(size=(n,n))
    strokes=np.zeros_like(noise)
    for i in range(16):
        strokes+=np.roll(noise,i,axis=0)*(1-i/16)
    y,x=np.indices(noise.shape)
    data=strokes[y,(x+np.rint(np.sin(x*.11+y*.037)*.83+1.6*np.sin(y*.01227))).astype(int)%n]
    value=np.clip(.865+.073*data+.066*noise,.26,1)
    rgba=np.ones((n,n,4),dtype='f')
    rgba[:,:,:3]=value[:,:,None]
    img.pixels.foreach_set(rgba.ravel())
    img.update()
    img.pack()
    return img

fibers=brush()
def surface(label,roughness,metallic=0,fiber=False):
    m=bpy.data.materials.new(label)
    m.use_nodes=True
    nt=m.node_tree
    bs=nt.nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=roughness
    bs.inputs['Metallic'].default_value=metallic
    attr=nt.nodes.new('ShaderNodeVertexColor')
    attr.layer_name='Tono'
    attr.location=(-740,160)
    output=attr.outputs['Color']
    if fiber:
        tex=nt.nodes.new('ShaderNodeTexImage')
        tex.image=fibers
        tex.location=(-740,460)
        mix=nt.nodes.new('ShaderNodeMixRGB')
        mix.blend_type='MULTIPLY'
        mix.inputs[0].default_value=1.
        mix.location=(-380,330)
        nt.links.new(tex.outputs['Color'],mix.inputs[1])
        nt.links.new(output,mix.inputs[2])
        output=mix.outputs[0]
    nt.links.new(output,bs.inputs['Base Color'])
    return m

coat=surface('Zaino',.43,fiber=True)
hair=surface('Crin',.458,fiber=True)
leather=surface('Tiento',.39)
brass=surface('Bronce',.265,.69)
eye=surface('Ojo',.15)
bay=color('92421F')
brown=color('4A2115')
black=color('201714')
gold=color('D59B4B')
copper=color('B47239')
hide=color('45261E')
edge=color('804728')
stitch=color('DDB88A')
ink=color('151317')

# Cada bloque acumula la geometría por pivote compartido. El color de vértice
# permite reunir decenas de mechones y herrajes en muy pocos materiales.
class Block:
    def __init__(self,label,pivot=(0,0,0),parent=None):
        self.label=label
        self.pivot=V(pivot)
        self.parent=parent
        self.verts=[]; self.uv=[]; self.colors=[]; self.faces=[]; self.mats=[]
    def ring(self,rows,mat,uvscale=(1,1),invert=False):
        n=len(rows[0])
        first=len(self.verts)
        for j,row in enumerate(rows):
            for i,(v,c) in enumerate(row):
                self.verts.append(V(v)-self.pivot)
                self.uv.append((i/n*uvscale[0],j/(len(rows)-1)*uvscale[1]))
                self.colors.append((*c,1.))
                if j:
                    k=first+j*n+i
                    l=first+j*n+(i+1)%n
                    q=(k-n,l-n,l,k)
                    self.faces.append(q[::-1] if invert else q)
                    self.mats.append(mat)
    def finish(self):
        mesh=bpy.data.meshes.new(self.label)
        mesh.from_pydata(self.verts,[],self.faces)
        slots=list(dict.fromkeys(self.mats))
        for m in slots:mesh.materials.append(m)
        for f,m in zip(mesh.polygons,self.mats):
            f.material_index=slots.index(m);f.use_smooth=True
        layer=mesh.uv_layers.new(name='Fibra')
        for f in mesh.polygons:
            a,b,*_=f.vertices
            wrap=a>b
            for loop in f.loop_indices:
                i=mesh.loops[loop].vertex_index
                u,v=self.uv[i]
                if wrap and u==0:
                    u=max(self.uv[k][0] for k in f.vertices)
                    u+=u-self.uv[max(f.vertices)-1][0]
                layer.data[loop].uv=(u,v)
        colors=mesh.color_attributes.new(name='Tono',type='BYTE_COLOR',domain='POINT')
        for i,c in enumerate(self.colors):colors.data[i].color=c
        mesh.update()
        obj=bpy.data.objects.new(self.label,mesh)
        bpy.context.collection.objects.link(obj)
        obj.location=self.pivot
        if self.parent:
            obj.parent=self.parent
            obj.location-=self.parent.location
        return obj

def smooth(rows,m=2):
    path=[rows[0],*rows,rows[-1]]
    result=[]
    for i in range(1,len(rows)):
        for j in range(m):
            t=j/m
            result.append([b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a))) for a,b,c,d in zip(*path[i-1:i+3])])
    return result+[rows[-1]]

def tube(block,path,r,col,mat=leather,n=8,ref=X,flat=1,steps=1,squared=False):
    p=list(map(V,smooth(path,steps))) if steps>1 else list(map(V,path))
    rows=[]
    prev=None
    for j,q in enumerate(p):
        t=j/(len(p)-1)
        tangent=(p[min(j+1,len(p)-1)]-p[max(0,j-1)]).normalized()
        a=tangent.cross(prev if prev is not None and mat==hair else ref)
        if a.length<.0001:a=tangent.cross(Y if abs(tangent.y)<.95 else Z)
        a.normalize()
        b=a.cross(tangent).normalized()
        prev=b
        rr=r(t) if callable(r) else r
        ring=[]
        for i in range(n):
            theta=tau*(i+.5)/n
            u,v=cos(theta),sin(theta)
            if squared:
                u=(1 if u>0 else -1)*abs(u)**.28
                v=(1 if v>0 else -1)*abs(v)**.28
            c=col(t,i) if callable(col) else col
            ring.append((q+rr*(u*b+v*flat*a),c))
        rows.append(ring)
    block.ring(rows,mat,(.17 if mat==hair else .28,.56 if mat==hair else 1))

def loft(block,rows,col,mat=coat,n=20,m=2,depth=Z,uv=(2,1)):
    seq=smooth(rows,m)
    result=[]
    for j,(x,y,z,w,h) in enumerate(seq):
        row=[]
        for i in range(n):
            a=tau*i/n
            c=col(j/(len(seq)-1),a) if callable(col) else col
            row.append((V((x,y,z))+X*(sin(a)*w)+depth*(cos(a)*h),c))
        result.append(row)
    block.ring(result,mat,uv)

def oval(block,center,size,col,mat=coat,n=14,m=10):
    x,y,z=center
    w,d,h=size
    loft(block,[(x,y-d*cos(t*pi/m),z,w*max(.0001,sin(t*pi/m)),h*max(.0001,sin(t*pi/m))) for t in range(m+1)],col,mat,n,1)

def loop(block,center,a,b,r,col=gold,mat=brass,n=20,section=6):
    path=[V(center)+cos(tau*i/n)*a+sin(tau*i/n)*b for i in range(n+1)]
    tube(block,path,r,col,mat,section,a.cross(b).normalized())

base=Block('Caballo')
loft(base,[(0,-1.17,1.22,.004,.006),(0,-1.10,1.225,.193,.191),(0,-.97,1.181,.291,.275),
    (0,-.81,1.163,.32,.317),(0,-.58,1.12,.288,.30),(0,-.34,1.099,.306,.333),
    (0,-.12,1.108,.328,.344),(0,.16,1.15,.3,.333),(0,.35,1.196,.28,.324),
    (0,.52,1.183,.26,.277),(0,.655,1.15,.192,.197),(0,.72,1.16,.003,.003)],
    lambda t,a:bay*(.72+.3*cos(a)+.08*cos(13*t)),n=32,m=3,uv=(4,3))
# Cola en mechones cónicos.
for i in range(17):
    x=rand(-.056,.056)
    y=rand(-.08,.06)
    tone=ink*rand(.48,1.6)
    tube(base,[(x,-1.064,1.348),(x,-1.224+y*.44,1.25),(x*1.1,-1.27+y,.944),
        (x*1.36+.043,-1.31+y,.615),(x*1.7+.08,-1.45+y,rand(.139,.32))],
        lambda t:.027*(1-t**3)+.0008,tone,hair,6,steps=2)
# Manta y silla de cuero trabajadas en secciones.
for w,d,h,c in [(.337,.34,1.491,color('773326')),(.319,.31,1.523,hide)]:
    panels=[]
    for j in range(15):
        t=j/7-1
        row=[]
        for i in range(34):
            a=tau*i/34
            b=cos(a)
            u=sin(a)
            x=w*u*(1-.24*t*t)
            z=h-.33*u*u+.039*t*t-.019*t+.028*b
            row.append(((x,-.19+d*t,z),c*(1+.22*b)))
        panels.append(row)
    base.ring(panels,leather)
for sign in [-1,1]:
    x=.341*sign
    tube(base,[(.16*sign,-.105,1.45),(x,-.11,1.197),(x,-.11,.835)],.021,hide,leather,8,Y,.22,2,True)
    loop(base,(x,-.11,.75),Y*.07,Z*.085,.009)
    tube(base,[(x,-.18,.668),(x,-.04,.668)],.014,hide,leather,8,X,.49,1,True)
base.finish()

for side,s in enumerate([-1,1]):
    suffix='LR'[side]
    for idx in [0,1]:
        foot=legs['footY'][idx]
        x=legs['footX'][side]
        jointY=-.76 if not idx else .405
        leg=Block(('Trasera','Delantera')[idx]+suffix,(x,jointY,1.17))
        upper=[(1.39,-.794,.056,.08),(1.26,-.787,.138,.24),(1.075,-.776,.14,.24),
               (.918,-.69,.106,.17),(.769,-.771,.079,.14),(.61,-.9,.055,.084),
               (.51,-.934,.054,.065),(.445,-.925,.042,.049)] if not idx else [
               (1.369,.399,.048,.052),(1.202,.405,.119,.205),(1.07,.407,.113,.185),
               (.94,.366,.086,.115),(.768,.412,.073,.086),(.586,.455,.049,.062),
               (.519,.453,.055,.066),(.441,.45,.042,.046)]
        seq=upper+[(.27,foot-.068,.032,.042),(.211,foot-.077,.047,.054),(.15,foot-.045,.042,.05),(.08,foot,.056,.057)]
        loft(leg,[(x,y,z,w,d) for z,y,w,d in seq],lambda t,a:bay.lerp(black,min(1,max(0,(t-.36)*2.2)))*(.9+.16*sin(a)),
             depth=Y,n=16,uv=(1,2))
        loft(leg,[(x,foot-.025,.103,.042,.055),(x,foot-.01,.081,.062,.077),(x,foot+.012,.009,.074,.092),
            (x,foot+.012,0,.071,.089),(x,foot+.012,0,.001,.001)],color('352C27'),leather,n=16,m=1,depth=Y)
        leg.finish()

neck=Block('Cuello',(0,.32,1.36))
# El lomo de cada sección guía los mechones y el arco de la testera.
sections=[(0,.165,1.29,.172,.165),(0,.35,1.303,.218,.217),
    (0,.516,1.4,.192,.244),(0,.66,1.502,.161,.246),(0,.763,1.578,.143,.231),
    (0,.84,1.65,.133,.199),(0,.905,1.706,.123,.163),(0,.94,1.721,.119,.149),
    (0,1.007,1.719,.111,.125),(0,1.11,1.682,.068,.067),(0,1.15,1.66,.001,.001)]
def coat_tone(t,a):
    return bay*(.86+.27*cos(a)+.08*sin(6*a+3*t)+rand(-.095,.095)-.4*exp(-(min(a,tau-a)/.35)**2))
loft(neck,sections,coat_tone,n=48,m=4,uv=(3.5,3))
# Frente, puente nasal, hocico y mandíbula.
loft(neck,[(0,.889,1.744,.005,.012),(0,.951,1.739,.109,.122),(0,1.015,1.694,.132,.166),
    (0,1.079,1.633,.124,.173),(0,1.147,1.591,.107,.151),(0,1.224,1.51,.081,.125),
    (0,1.293,1.426,.085,.112),(0,1.376,1.337,.102,.107),(0,1.409,1.302,.091,.078),
    (0,1.442,1.279,.035,.035),(0,1.449,1.268,.004,.004)],
    lambda t,a:bay.lerp(color('3F2924'),min(1,max(0,(t-.54)*3.3)))*(.86+.16*cos(a)),
    n=32,m=3,depth=(Y+Z).normalized())
for s in [-1,1]:
    oval(neck,(s*.102,1.153,1.699),(.024,.032,.024),brown)
    oval(neck,(s*.1155,1.158,1.701),(.014,.023,.016),color('150F0A'),eye)
    oval(neck,(s*.071,1.452,1.359),(.022,.037,.015),black,leather)
    tube(neck,[(s*.082,1.407,1.28),(s*.065,1.458,1.292),(0,1.49,1.301)],.0038,ink,steps=3)
# Crin. Las secciones transversales estrechan hacia la punta, siguiendo el perfil
# del cuello, con mechones secundarios que se despegan con la brisa.
def ridge(y):
    for u,v in zip(sections,sections[1:]):
        if u[1]<=y<=v[1]:
            t=(y-u[1])/(v[1]-u[1])
            return (1-t)*(u[2]+u[4])+t*(v[2]+v[4])
    return 1.48
for i in range(mane['locks']):
    t=i/(mane['locks']-1)
    y=.96-t*.61
    x=rand(-.022,.018)
    z=ridge(y)
    hand=1 if i%31 else -1
    flow=rand(.7,1.09)
    sweep=rand(-.016,.027)
    h=rand(.018,.038)
    pitch=rand(.7,1.6)
    offset=rand(-.015,.012)
    lock=[(x,y,z-.022),(x-.006*hand,y-.004,z+h*.65),(.027*hand,y-.021+sweep*.55,z+h),
          (.057*hand*flow,y-.048+sweep,z-.003+offset),(.086*hand*flow,y-.081+sweep,z-.049+offset),
          ((.106+t*.058)*hand,y-.115+sweep,z-mane['dropRight']*pitch)]
    shade=color('2B2324')*rand(.57,1.53)
    def under_strap(path):
        for a,b,c in path:
            high=1.841-.8*a*a/.145
            yield (a,b,min(c,high+max(abs(.842-b)-.012,0)*2.3))
    tube(neck,list(under_strap(lock)),lambda t:.012*(1-t**1.45)+.00022,lambda t,j:shade*(1+.38*sin(j*1.9)+.16*t),hair,6,Y,.56,4)
    for j in range(6):
        wiggle=rand(-.011,.01)
        off=rand(.005,.016)
        loose=[(a+wiggle,b+(j-2)*.005+wiggle,c+off*(.65+sin(k*.71))-.009*(k==0)) for k,(a,b,c) in enumerate(lock)]
        width=rand(.00052,.00165)
        tube(neck,list(under_strap(loose)),lambda t:width*(1-t)+.00008,shade*rand(.66,2.12),hair,3,Y,.69,3)
# Diadema, bordes bruñidos, costuras y hebillas de ajuste.
def crown(angle,y=.842,lift=0):
    return V(((.148+lift)*sin(angle),y,1.649+(.212+lift)*cos(angle)+.02*exp(-(angle/.4)**2)))
strap_w=bridle['strapWidth']
arc=lambda t:-1.32+2.64*t
tube(neck,[crown(arc(i/48)) for i in range(49)],strap_w/2,hide,leather,12,Y,.35,1,True)
for side in [-1,1]:
    tube(neck,[crown(arc(i/42),.842+side*.0115,.003) for i in range(43)],.0016,edge,leather,5,Y)
    for i in range(52):
        points=[crown(arc((i+f)/52),.842+side*.0088,.00415) for f in [.055,.694]]
        tube(neck,points,.0007,stitch,leather,4,Y)
    s=side
    point=crown(s*.917,lift=.007)
    tangent=V((s*.144*cos(.917),0,-.209*sin(.917))).normalized()
    loop(neck,point,tangent*.018,Y*.018,.00325)
    tube(neck,[point+.016*tangent,point-.009*tangent],.0024,gold,brass,6,Y)
    for a in [.698,1.116]:
        oval(neck,crown(s*a,lift=.005),(.003,.003,.003),gold,brass,8,5)
    top=crown(s*1.28)
    loop(neck,top,Y*.017,Z*.017,.0031)
    tube(neck,[top,(s*.135,1.038,1.648),(s*.121,1.166,1.537),(s*.101,1.356,1.33)],
         .013,hide,leather,8,Z,.29,3,True)
    tube(neck,[top,(s*.154,.875,1.571),(s*.128,.942,1.438),(0,.984,1.409)],
         .012,hide,leather,8,Y,.32,3,True)
    bit,guide,end=bridle['reinAnchors']
    ring=V((s*bit[0],*bit[1:]))
    loop(neck,ring,Z*.034,Y*.034,.004)
    line=[ring,(s*.137,1.174,1.447),(s*.158,.971,1.612),(s*guide[0],*guide[1:]),
          (s*.209,.674,1.702),(s*.233,.417,1.623),(s*end[0],*end[1:])]
    tube(neck,line,.0125,hide,leather,8,Z,.37,5,True)
    tube(neck,[(x,y,z+.01) for x,y,z in line],.00195,edge,leather,6,Z,1,5)
    loop(neck,(s*.185,.816,1.724),Z*.016,X*.011,.0025)
    oval(neck,(s*.183,.818,1.738),(.0038,.0038,.0038),copper,brass,8,5)
tube(neck,[(-.25,.11,1.61),(-.227,-.046,1.574),(0,-.113,1.536),(.227,-.046,1.574),(.25,.11,1.61)],
     .0125,hide,leather,8,Z,.37,5,True)
loop(neck,(0,1.299,1.422),X*.093,(Y+Z).normalized()*.116,.014,hide,leather,28)
cervical=neck.finish()

# Pabellones huecos. Reverso convexo y cara anterior cóncava con ribete.
for side,s in enumerate([-1,1]):
    pivot=V((ears['baseX'][side],*ears['baseYZ']))
    ear=Block('Oreja'+'LR'[side],pivot,cervical)
    contour=[(0,.031,.024),(.12,.041,.028),(.27,.046,.031),(.43,.046,.032),
        (.57,.042,.027),(.7,.034,.022),(.83,.023,.015),(.94,.012,.008),(1,.0006,.0006)]
    def shell(t,w,d,a):
        outward=s*(.034*t+.021*sin(pi*t)**1.4+.004*sin(pi*t))
        x=w*sin(a)
        f=cos(a)
        y=-d*f
        if f<0:y=d*(-.69*f-1.21*f**4*sin(t*pi)**.61)
        y-=s*x*.16
        return pivot+V((outward+x,.07*t-.01*sin(t*pi)+y,.193*t-.006*(1-t)))
    # La raíz de cada pabellón entra en la nuca incluso cuando gira.
    strips=[]
    for t,w,d in [(-.067,.016,.018),(-.041,.033,.034),(-.019,.037,.03)]:
        row=[]
        for i in range(36):
            a=tau*i/36
            row.append((pivot+V((s*t*.26+w*sin(a),.19*t-d*cos(a),t)),bay*(1.04+t*3)))
        strips.append(row)
    for t,w,d in smooth(contour,4):
        row=[]
        for i in range(36):
            a=tau*i/36
            f=cos(a)
            c=(bay*1.08).lerp(ink,min(1,max(0,(t-.43)*2.47))**1.24)
            if f<-.1:c=c.lerp(color('C17A57'),.46*sin(pi*t))
            if abs(f)<.22:c*=.52
            if f<-.8:c*=.52
            row.append((shell(t,w,d,a),c*rand(.82,1.21)))
        strips.append(row)
    ear.ring(strips,coat,(1.45,.95))
    for j in range(106):
        ix=rng.randrange(3,29)
        t,w,d=smooth(contour,4)[ix]
        a=rand(-1.8,1.8)
        q=shell(t,w,d,a)
        norm=V((sin(a),-cos(a),0))
        rise=rand(.003,.013)
        tube(ear,[q-.001*norm,q+.0012*norm+Z*rise*.5,q+.0017*norm+Z*rise+Y*.002],
             lambda t:.00047*(1-t)+.00002,bay.lerp(ink,min(1,t*1.24))*rand(.5,1.44),coat,3)
    ear.finish()

bpy.context.view_layer.update()
out=root/(name+'.glb')
bpy.ops.wm.save_as_mainfile(filepath=str(root/(name+'.blend')),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_vertex_color='ACTIVE',
                         export_animations=False,export_yup=True,export_image_format='JPEG',export_jpeg_quality=86)
blob=out.read_bytes()
length=struct.unpack_from('<I',blob,12)[0]
data=json.loads(blob[20:20+length])
primitives=[p for mesh in data['meshes'] for p in mesh['primitives']]
assert all('COLOR_0' in p['attributes'] for p in primitives)
print('GLB',len(blob),'bytes.',len(primitives),'primitives.',len(data.get('images',[])),'textures.')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(out))
expected={'Caballo','Cuello','OrejaL','OrejaR','TraseraL','TraseraR','DelanteraL','DelanteraR'}
assert expected==set(o.name for o in bpy.context.scene.objects)
vertices=[];tris=0
for obj in bpy.context.scene.objects:
    vertices.extend(obj.matrix_world@v.co for v in obj.data.vertices)
    tris+=len(obj.data.loop_triangles)
    print(obj.name,'pivot',tuple(round(v,4) for v in obj.matrix_world.translation),'tris',len(obj.data.loop_triangles))
lo,hi=([fn(c) for c in zip(*vertices)] for fn in (min,max))
print('Bounds',lo,hi,'faces',tris)
envelope=spec['parts'][name]['envelope']
assert all(a-.002<=b<=c<=d+.002 for a,b,c,d in zip(envelope['min'],lo,hi,envelope['max']))
if '--preview' in sys.argv:
    folder=Path.cwd()/'qa/crecida/caballo'
    folder.mkdir(parents=True,exist_ok=True)
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=4
    scene.cycles.max_bounces=2
    scene.cycles.use_denoising=True
    scene.render.image_settings.file_format='PNG'
    scene.world=bpy.data.worlds.new('Luz gris')
    scene.world.color=(.36,.47,.57)
    for p,energy,size,col in [((-1,2.5,4),115,2,(.66,.84,1)),((1.6,-1,3),63,1.8,(1,.72,.53))]:
        bpy.ops.object.light_add(type='AREA',location=p)
        light=bpy.context.object
        light.data.energy=energy
        light.data.size=size
        light.data.color=col
        light.rotation_euler=(V((0,.61,1.41))-V(p)).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.camera_add()
    cam=scene.camera=bpy.context.object
    for label,pos,target,lens,width,height in [('silla',spec['stations']['eye'],(0,.9,1.8),55,750,700),('perfil',(4,-.84,2),(0,0,1.02),40,950,700)]:
        cam.location=pos
        cam.rotation_euler=(V(target)-V(pos)).to_track_quat('-Z','Y').to_euler()
        cam.data.lens=lens
        scene.render.resolution_x=width;scene.render.resolution_y=height
        scene.render.filepath=str(folder/(label+'.png'))
        bpy.ops.render.render(write_still=True)
