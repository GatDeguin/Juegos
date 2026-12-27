"""Blender -b --factory-startup --python-exit-code 1 --python src/crecida/modelos/30_persona.py [-- --preview]
Seis cuerpos rígidos. La piel es una adaptación reducida de Google GNM
OpenXR Head 4.0 (Apache 2.0) de src/gnm. Ver docs/licencias/gnm.txt.
"""
from pathlib import Path
import bpy, json, math, random, subprocess, sys
from math import pi, cos, sin, sqrt
from mathutils import Vector

folder=Path(__file__).resolve().parent
project=folder.parents[2]
spec=json.loads((folder/'parts.json').read_text(encoding='utf-8'))['parts']['30_persona']
body,boots,arms,legs,head=spec['items']
out=folder/'30_persona'
random.seed(231)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0

def paint(name,rough):
    mat=bpy.data.materials.new(name)
    if not mat.use_nodes:
        mat.use_nodes=True
    graph=mat.node_tree
    shader=graph.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=rough
    node=graph.nodes.new('ShaderNodeVertexColor')
    node.layer_name='Tinte'
    graph.links.new(node.outputs[0],shader.inputs['Base Color'])
    return mat

rubber=paint('Impermeable',.40)
wool=paint('Prendas',.58)
ochre=(.76,.363,.028)
edge=(.99,.543,.088)
seam=(.23,.093,.012)
sole=(.012,.016,.018)
gum=(.031,.043,.044)
cloth=(.055,.075,.090)
knit=(.018,.023,.028)
silver=(.41,.407,.316)
hair=(.023,.012,.009)

def mul(c,a):
    return tuple(x*a for x in c)

def point(p,c):
    verts.append(Vector(p))
    colors.append(c)
    return len(verts)-1

verts,colors,faces=[],[],[]
pivots={}

def store(name,pivot,mat=rubber):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([v-Vector(pivot) for v in verts],[],faces)
    mesh.validate()
    mesh.update()
    mesh.materials.append(mat)
    col=mesh.color_attributes.new(name='Tinte',type='FLOAT_COLOR',domain='POINT')
    for a,c in zip(col.data,colors):
        a.color=(*c,1)
    for poly in mesh.polygons:
        poly.use_smooth=True
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    obj.location=pivot
    pivots[name]=Vector(pivot)
    verts.clear()
    colors.clear()
    faces.clear()

def strip(rings,closed=True):
    for a,b in zip(rings,rings[1:]):
        for i in range(len(a) if closed else len(a)-1):
            j=(i+1)%len(a)
            faces.append((a[i],a[j],b[j],b[i]))

def loft(rows,c,n=24,wrinkle=0,cap=True):
    # Cotas en z, x, y, radios y factor local de oclusión.
    rings=[]
    for z,x,y,rx,ry,ao in rows:
        row=[]
        for i in range(n):
            a=i*2*pi/n
            w=wrinkle*(sin(7*a+z*4)+.8*sin(4*a-9*z)+.45*sin(3*a+z*31))
            q=(x+(rx+w)*sin(a),y-(ry+w)*cos(a),z+wrinkle*sin(2*a+z*13))
            row.append(point(q,mul(c,ao*(1+w*14))))
        rings.append(row)
    strip(rings)
    if cap:
        faces.extend([tuple(reversed(rings[0])),tuple(rings[-1])])
    return rings

def oval(center,r,c,n=10,h=6):
    x,y,z=center
    loft([(z-r[2]*cos(a),x,y,r[0]*sin(a),r[1]*sin(a),.82+.18*sin(a))
          for a in [.04+i*(pi-.08)/h for i in range(h+1)]],c,n)

def tube(pts,r,c,n=6):
    rings=[]
    axis=Vector((0,1,0))
    for i,p in enumerate(pts):
        tangent=(Vector(pts[min(i+1,len(pts)-1)])-Vector(pts[max(0,i-1)])).normalized()
        u=tangent.cross(axis)
        if u.length<.01:
            u=tangent.cross(Vector((0,0,1)))
        u.normalize()
        axis=u.cross(tangent)
        rad=r if isinstance(r,(float,int)) else r[i]
        rings.append([point(Vector(p)+rad*(u*cos(a)-axis*sin(a)),c)
                      for a in [k*2*pi/n for k in range(n)]])
    strip(rings)

for s,side in [(-1,'R'),(1,'L')]:
    foot=boots['footX'][int(s>0)]
    hip=s*.10
    # Suela de caucho, puntera reforzada y caña con molduras
    for z0,z1,col in [(0,.033,sole),(.033,.046,knit)]:
        loft([(z0,foot,-.054,.057,.133,.74),
              (z0+.004,foot,-.054,.062,.14,.93),
              (z1,foot,-.054,.062,.14,1)],col,18)
    loft([(z,foot,y,w,d,ao) for z,y,w,d,ao in [
        (.042,-.054,.059,.135,.73),(.071,-.054,.061,.137,1),
        (.088,-.052,.06,.134,1),(.102,-.047,.056,.118,.93),
        (.122,-.015,.054,.086,1),(.154,0,.054,.068,.81),
        (.162,0,.058,.068,1),(.17,0,.055,.067,.87),
        (.21,0,.061,.071,1),(.286,0,.071,.083,1),
        (.3,0,.074,.087,.75),(.31,0,.074,.087,1)]],gum,18)
    loft([(.29,foot,0,.075,.09,.4),(.297,foot,0,.075,.09,1),
          (.312,foot,0,.075,.09,1),(.317,foot,0,.073,.089,.65)],sole,18)
    loft([(z,hip+(foot-hip)*(1-(z-.3)/.62),y,w,d,ao) for z,y,w,d,ao in [
        (.295,0,.065,.07,.31),(.317,0,.072,.078,.72),(.329,0,.08,.089,1),
        (.338,0,.074,.078,.77),(.352,0,.077,.088,1),(.37,0,.074,.08,.8),
        (.411,-.009,.068,.074,.85),(.442,-.014,.064,.068,.79),
        (.454,-.017,.068,.076,.97),(.464,-.019,.065,.07,.82),
        (.493,-.021,.067,.077,1),(.512,-.02,.064,.075,.83),
        (.531,-.019,.069,.078,.96),(.56,-.013,.07,.077,1),
        (.702,-.005,.088,.098,.92),(.804,0,.094,.103,.53),(.96,0,.089,.1,.39)
    ]],cloth,18,.003)
    store('Pierna'+side,(hip,0,body['hipZ']),wool)
    # Palma, cuatro dedos y pulgar flexionado.
    oval((s*.266,-.087,.813),(.035,.055,.070),knit)
    for i in range(4):
        oval((s*(.264-.003*i),-.121+i*.024,.757+.004*abs(i-1)),
             (.022,.015,.046-i*.003),gum,8,5)
    tube([(s*.25,-.113,.835),(s*.243,-.132,.793),(s*.236,-.12,.771)],
         [.022,.018,.013],gum,8)
    loft([(z,s*x,y,w,d,ao) for z,x,y,w,d,ao in [
        (.856,.266,-.068,.049,.054,.74),(.87,.266,-.068,.057,.058,1),
        (.892,.266,-.067,.054,.056,.73),(.908,.268,-.063,.065,.066,.94),
        (.926,.265,-.059,.067,.065,1),(.935,.264,-.056,.058,.059,.72),
        (.954,.261,-.05,.065,.068,1),(.974,.261,-.048,.061,.065,.85),
        (1.07,.254,-.017,.071,.074,1),(1.105,.252,-.007,.067,.071,.87),
        (1.124,.252,-.005,.078,.078,1),(1.139,.251,-.003,.069,.071,.77),
        (1.158,.25,0,.075,.078,1),(1.18,.248,0,.067,.074,.79),
        (1.198,.247,.002,.075,.078,.94),(1.228,.242,.001,.074,.078,.89),
        (1.35,.224,0,.081,.089,1),(1.406,.205,0,.083,.094,1),
        (1.438,.20,0,.078,.084,.98),(1.468,.196,0,.057,.067,1),
        (1.483,.194,0,.031,.044,.89),(1.487,.194,0,.012,.018,.87)
    ]],ochre,20,.003)
    for z,col in [(.874,seam),(.881,edge)]:
        loft([(z,s*.266,-.068,.059,.06,.87),(z+.005,s*.266,-.068,.059,.06,1)],col,18,cap=False)
    for z in [1.272,1.299]:
        x=.236-(z-1.27)*.15
        loft([(z,s*x,0,.082,.088,.89),(z+.015,s*(x-.002),0,.083,.089,1)],silver,20,.003,False)
    store('Brazo'+side,(s*.205,0,arms['shoulderZ']))

# Paño principal, pliegues de cintura, carteras de bolsillo y tapeta.
profiles=[(.807,.22,.155,.71),(.819,.221,.155,1),(.922,.203,.147,.91),
    (1.02,.192,.132,1),(1.067,.184,.125,.89),(1.093,.194,.132,1),
    (1.113,.186,.124,.88),(1.145,.193,.132,.98),(1.185,.188,.129,.91),
    (1.255,.192,.139,1),(1.336,.207,.15,1),(1.398,.219,.131,1),
    (1.44,.225,.112,.89),(1.473,.198,.099,.83),(1.493,.119,.079,.68),
    (1.501,.068,.068,.58)]
loft([(z,0,0,w,d,ao) for z,w,d,ao in profiles],ochre,40,.004)
for dx,c,r in [(-.018,seam,.003),(.018,edge,.003),(0,ochre,.017)]:
    tube([(dx,-d-.004+(r>.01)*.008,z) for z,w,d,ao in profiles],r,c,8)
for z,w,d,ao in profiles[1::2]:
    oval((0,-d-.013,z),(.008,.004,.008),silver,8,4)
for s in [-1,1]:
    def pocket(u,v,depth):
        x=.048+.108*u+.009*v
        z=.886+.163*v-.009*u
        y=-(.151-.018*v)*sqrt(1-(x/(.212-.022*v))**2)-depth
        return (s*x,y,z)
    for lo,hi,dist,factor in [(0,1,.012,.87),(.74,1.01,.022,1.06)]:
        grid=[[pocket(i/5,v,dist) for i in range(6)] for v in (lo,hi)]
        strip([[point(p,mul(ochre,factor)) for p in row[::s]] for row in grid],False)
        path=grid[0]+grid[1][::-1]+[grid[0][0]]
        tube(path,.0028,seam,5)
        inside=[(x,y+.022,z) for x,y,z in path]
        strip([[point(p,seam) for p in row] for row in [path,inside]],False)
    oval(pocket(.5,.87,.025),(.006,.005,.006),silver,8,4)
    tube([(s*.014,-.16,1.335),(s*.083,-.148,1.337),(s*.145,-.115,1.342),
          (s*.18,-.083,1.351)],.0035,edge)
loft([(1.427,0,0,.122,.12,.58),(1.473,0,0,.137,.14,.89),
      (1.503,0,0,.135,.133,1),(1.51,0,0,.124,.119,.49)],ochre,32,.003)
store('Torso',(0,0,0))

# Rostro con la atención puesta en el jinete. Se reducen solo las superficies
# internas y la parte sin detalle, preservando el relieve del contorno del ojo.
gnm_source="""
import * as T from 'three'
import {MeshoptSimplifier as M} from 'meshoptimizer'
import {gnmHead} from './src/gnm/cabeza.js'
await M.ready
const g=gnmHead(T,{id:4,hair:true,style:1})
const p=g.attributes.position.array
const delta=g.morphAttributes.position
for(let i=0;i<p.length;i++)p[i]+=.29*delta[2].array[i]+.22*delta[4].array[i]+.08*delta[3].array[i]
const tris=g.groups.map(({start,count},j)=>{
  const ids=Uint32Array.from(g.index.array.slice(start,start+count))
  const [a]=M.simplify(ids,p,3,[10500,2100,1536,500][j]*3,.018,['Sparse','Prune'])
  return [...a]
})
console.log(JSON.stringify([tris,[...p],[...g.attributes.color.array],[...g.attributes.uv.array],[...g.attributes.ink.array]]))
"""
source=subprocess.check_output(['node','--input-type=module','-e',gnm_source],cwd=project)
tris,pos,tints,uv,ink=json.loads(source)
eyeZ=body['eyeZ']
for group,indices in enumerate(tris):
    refs={}
    for i in set(indices):
        j=3*i
        x,y,z=pos[j:j+3]
        shade=tints[j:j+3]
        if group==0:
            c=[a*b for a,b in zip((.50,.236,.144),shade)]
            ax=abs((ink[j]-.5)*195)
            height=(.383-ink[j+1])*256
            thickness=abs(height-14-4*sin(2.8*(ax-9)/43))
            if 8<ax<54 and ink[j+2]>.38:
                c=mul(c,1-.91*min(1,max(0,1-(thickness-2.5)/3.4)))
        elif group==1:
            c=mul(hair,shade[0])
        elif group==2:
            u,v=uv[2*i:2*i+2]
            d=math.hypot(u-.5,v-.565)
            c=(.007,.004,.003) if d<.095 else (.075,.032,.015) if d<.209 else (.48,.389,.325)
            if math.hypot(u-.455,v-.61)<.054:
                c=(.95,.94,.9)
        else:
            c=mul(shade,.55)
        ao=.86-.38*min(1,max(0,(y+.03)/.09))-.19*min(1,max(0,-z/.08))
        refs[i]=point((x*.93,-.063-z,eyeZ+y*.96),mul(c,ao))
    for i in range(0,len(indices),3):
        faces.append(tuple(refs[k] for k in indices[i:i+3]))

# Mechones mojados sobre la sien y el flequillo.
for i in range(28):
    x=random.uniform(-.054,.043)
    end=random.uniform(.023,.052)
    pts=[]
    for j in range(6):
        t=j/5
        xx=x+.015*t
        z=.073*(1-t)+end*t
        y=-.086+6*xx*xx+.02*(1-t)**3-.004*sin(pi*t)
        pts.append((xx,y,eyeZ+z))
    tube(pts,[.004,.004,.0034,.0028,.002,.0003],mul(hair,random.uniform(.5,1.4)),5)

# La visera nace de un óvalo perpendicular a la mirada y se prolonga hacia atrás.
def hood(t,a):
    w,h,y,z,ao=t
    u=sin(a)
    v=cos(a)
    return (u*(w+.003*sin(5*a)),y-.013*v-.003*cos(a*4),z+v*h+.002*cos(7*a))

rows=[(.078,.112,-.055,1.596,.13),(.084,.122,-.096,1.605,.21),
      (.089,.129,-.104,1.607,.49),(.093,.132,-.101,1.607,.98),
      (.109,.139,-.062,1.599,1),(.121,.141,.003,1.598,.96),
      (.117,.13,.065,1.59,.98),(.094,.119,.116,1.579,.96),
      (.06,.076,.141,1.575,.89),(.008,.008,.155,1.57,.78)]
rings=[[point(hood(t,i*2*pi/40),mul(ochre,t[4])) for i in range(40)] for t in rows]
strip(rings)
for t,c in [(rows[2],seam),(rows[3],edge)]:
    tube([hood(t,2*pi*i/40) for i in range(41)],.0025,c)
for s in [-1,1]:
    tube([hood(t,s*.56) for t in rows[3:]],.0024,seam)
    tube([(s*.061,-.111,1.524),(s*.057,-.14,1.488),(s*.053,-.144,1.447),
          (s*.067,-.139,1.405)],.0026,knit)
    oval((s*.067,-.14,1.407),(.005,.005,.013),gum)
store('Cabeza',(0,0,1.49),wool)

bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(out.with_suffix('.blend')))
bpy.ops.export_scene.gltf(filepath=str(out.with_suffix('.glb')),export_format='GLB',
                         export_animations=False,export_yup=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(out.with_suffix('.glb')))
objects=list(bpy.context.scene.objects)
assert set(pivots)=={o.name for o in objects}
total=0
xyz=[]
for o in objects:
    assert (o.location-pivots[o.name]).length<.0001 and not o.parent
    tris=len(o.data.loop_triangles)
    total+=tris
    xyz.extend([o.matrix_world@v.co for v in o.data.vertices])
    print('[report]',o.name,tris,'tris',tuple(o.location))
minimum=[min(p[j] for p in xyz) for j in range(3)]
maximum=[max(p[j] for p in xyz) for j in range(3)]
assert all(spec['envelope']['min'][j]-.001<=minimum[j]<=maximum[j]<=spec['envelope']['max'][j] for j in range(3))
print('[report]',total,'triangles',len(objects),'meshes',minimum,maximum)
assert total<35000

if '--preview' in sys.argv:
    dest=project/'qa/crecida/persona'
    dest.mkdir(parents=True,exist_ok=True)
    scene=bpy.context.scene
    scene.world=bpy.data.worlds.new('Ambiente')
    scene.world.color=(.24,.32,.4)
    scene.render.engine='CYCLES'
    scene.cycles.samples=4
    scene.cycles.use_denoising=True
    scene.render.resolution_x=540
    scene.render.resolution_y=760
    scene.render.resolution_percentage=100
    bpy.ops.object.light_add(type='AREA',location=(-2,-3,3.5))
    key=bpy.context.object
    key.data.energy=300
    key.data.shape='DISK'
    key.data.size=3
    key.rotation_euler=(Vector((0,0,1))-key.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.camera_add()
    camera=bpy.context.object
    scene.camera=camera
    for name,location,z,lens in [('cuerpo',(0,-4.15,2.36),.9,74),('detalle',(.26,-1.08,1.87),1.52,56)]:
        camera.location=location
        camera.rotation_euler=(Vector((0,0,z))-camera.location).to_track_quat('-Z','Y').to_euler()
        camera.data.lens=lens
        scene.render.filepath=str(dest/(name+'.png'))
        bpy.ops.render.render(write_still=True)
