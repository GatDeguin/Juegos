"""Blender 5.3, background. Author in web coordinates (+Y up), then convert to Blender on join."""
import bpy, math, json
from pathlib import Path
from mathutils import Matrix, Vector
from math import sin,cos,pi
out=Path(__file__).resolve().parents[1]/'src'/'props'
spec=json.loads((out/'web.json').read_text())
op=bpy.ops
def begin(game):
    global materials, pieces, section, model
    op.wm.read_factory_settings(use_empty=True)
    model=spec[game]
    materials={}
    pieces={s:[] for s in model['sections']}
    group(next(iter(pieces)))
def group(s):
    global section
    section=pieces[s]
def finish(obj,c,smooth=False):
    mat=materials.get(c)
    if mat is None:
        mat=materials[c]=bpy.data.materials.new('Pigment_%06x'%c)
        mat.diffuse_color=tuple(((c>>s&255)/255)**2.2 for s in [16,8,0])+(1,)
        mat.metallic=.68 if c in (gold,iron,brass) else .08
        mat.roughness=.3 if c in (blue,iron,gold) else .52
        mat.use_nodes=True
        shader=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
        shader.inputs['Base Color'].default_value=mat.diffuse_color
        shader.inputs['Metallic'].default_value=mat.metallic
        shader.inputs['Roughness'].default_value=mat.roughness
    obj.data.materials.append(mat)
    if smooth:
        for p in obj.data.polygons:p.use_smooth=True
    section.append(obj)
    return obj
def box(c,x,y,z,w,h,d,r=0,angle=0):
    op.mesh.primitive_cube_add(size=1, location=(x,y,z))
    obj=bpy.context.object
    obj.data.transform(Matrix.Diagonal((w,h,d,1)))
    obj.rotation_euler.z=angle
    if r:
        mod=obj.modifiers.new('Edge','BEVEL')
        mod.width=r;mod.segments=2
        op.object.modifier_apply(modifier=mod.name)
    return finish(obj,c)
def oval(c,x,y,z,w,h,d,angle=0,n=20):
    op.mesh.primitive_uv_sphere_add(segments=n,ring_count=n//2,location=(x,y,z))
    obj=bpy.context.object
    obj.scale=(w,h,d);obj.rotation_euler.z=angle
    return finish(obj,c,True)
def loft(c,rows,n=32,shape=.87,smooth=True):
    vs=[];fs=[]
    def rounded(v):return math.copysign(abs(v)**shape,v)
    for j,(y,x,z,w,d) in enumerate(rows):
        for i in range(n):
            a=i*2*pi/n
            vs.append((x+w*rounded(cos(a)),y,z+d*rounded(sin(a))))
            if j:
                u=j*n+i;v=j*n+(i+1)%n
                fs.append((u-n,u,v,v-n))
    fs.extend([tuple(range(n)),tuple(reversed(range(len(vs)-n,len(vs))))])
    mesh=bpy.data.meshes.new('Profile')
    mesh.from_pydata(vs,[],fs)
    obj=bpy.data.objects.new('Skin',mesh)
    bpy.context.collection.objects.link(obj)
    return finish(obj,c,smooth)
def band(c,y,w,d,h=4,x=0,z=0):
    loft(c,[(y-h*.5,x,z,w-1,d-1),(y,x,z,w,d),(y+h*.5,x,z,w-1,d-1)])
def export(game):
    root=bpy.data.objects.new(model['root'],None)
    bpy.context.collection.objects.link(root)
    op.object.select_all(action='DESELECT')
    for name,objects in pieces.items():
        for o in objects:o.select_set(True)
        bpy.context.view_layer.objects.active=objects[0]
        if len(objects)>1:op.object.join()
        op.object.transform_apply(location=True,rotation=True,scale=True)
        obj=bpy.context.object
        obj.data.transform(Matrix.Rotation(pi/2,4,'X'))
        obj.name=name;obj.data.name=name;obj.parent=root
        op.object.select_all(action='DESELECT')
    op.wm.save_as_mainfile(filepath=str(out/(game+'.blend')),compress=True)
    file=str(out/(game+'.glb'))
    op.export_scene.gltf(filepath=file,export_format='GLB',export_yup=True,export_texcoords=False,export_cameras=False,export_animations=False)
    op.wm.read_factory_settings(use_empty=True)
    op.import_scene.gltf(filepath=file)
    names=set();tris=0
    for o in bpy.context.scene.objects:
        if o.type!='MESH':continue
        names.add(o.name)
        tris+=sum(len(p.vertices)-2 for p in o.data.polygons)
        assert all(math.isfinite(a) for v in o.data.vertices for a in v.co)
    print('CHECK',game,tris,names)
    assert names==set(pieces) and tris<=model['triangles']
blue=0x155ade;gold=0xf8bd52;white=0xf9f2dd;ink=0x0c1d3b;iron=0x45596d;brass=0xb27231
begin('pu')
# Sparring glove. Millimetres, thumb on -X. Asymmetric knuckles and
# gathered leather held in tension between the padding and wrist welt.
bpy.context.preferences.filepaths.save_version=0
indigo=0x114174; marine=0x091c30; piping=0xc18a45; thread=0xd9b98c
rows=[(-37,0,0,59,46),(-29,1,0,67,51),(-23,1,0,70,52),
      (-19,1,0,69,51),(-14,2,1,71,53),(-9,2,2,72,55),(-6,3,2,71,54),
      (-3,3,2,73,55),(2,4,3,74,56),(7,4,3,75,57),(11,4,3,74,56),
      (16,5,4,75,57),(22,5,5,76,58),(27,5,6,76,59),(33,6,7,77,60),
      (41,6,8,78,60),(51,7,9,80,61),(65,8,8,83,64),(79,9,5,86,69),
      (94,10,1,86,72),(107,10,-3,85,71),(120,9,-6,82,69),(131,8,-8,77,65),
      (142,6,-11,68,59),(151,4,-13,55,48),(158,2,-14,38,34),
      (162,1,-15,21,19),(163,0,-15,3,3)]
shell=loft(indigo,rows,72,.85)
for v in shell.data.vertices:
    x,y,z=v.co
    a=math.atan2(z,x-6)
    fold=math.exp(-((y-4)/31)**2)
    f=fold*(1.7*sin(19*a+.043*y)+.94*sin(29*a-.102*y)+.8*cos(y*.53+x*.08))
    v.co.x+=cos(a)*f
    v.co.z+=sin(a)*f
    v.co.y+=fold*(3.1*sin(a*5+y*.06)+1.4*sin(a*12))-.107*x*max(0,(y-55)/108)
# Palm roll and ventilation
loft(marine,[(-19,0,-37,50,12),(7,5,-43,67,21),(31,7,-47,70,29),
     (54,9,-55,69,27),(68,9,-53,69,26),(79,9,-45,64,19)],40)
for i in range(6): oval(0x020a13,-29+i*15,44,-79+(i-2.5)**2,2,2,2,n=8)
band(marine,-22,73,56,8)
band(piping,-17,73,56,2.5)
# Gussets and raised side seams curve around the crown.
for s in [-1,1]:
    edge=[]
    for y,x,z,w,d in rows[1:-1]:
        edge.append((y-.107*(x+s*w)*max(0,(y-55)/108),x+s*w*.989,z+d*.155,1.95,2))
    loft(0x081828,edge,8)
    loft(0x7290a4,[(y,x,z+1,.9,.9) for y,x,z,w,d in edge],6)
group('Pulgar')
thumb=[(-18,-47,-13,9,11),(-10,-54,-12,20,20),(5,-60,-13,26,28),
       (21,-67,-12,29,34),(36,-71,-14,30,36),(55,-72,-22,31,36),
       (72,-70,-33,30,34),(86,-66,-42,27,28),(96,-60,-47,20,20),
       (104,-55,-51,11,11),(106,-54,-53,2,3)]
loft(0x0f3764,thumb,36)
loft(marine,[(y,x-w*.96,z-d*.19,2,2) for y,x,z,w,d in thumb],10)
loft(0x845632,[(y,x-w*.976,z-d*.14,1,1) for y,x,z,w,d in thumb],8)
group('Puno')
loft(marine,[(-122,0,0,58,47),(-117,0,0,68,55),(-103,0,0,69,56),
     (-52,0,0,70,55),(-28,0,0,70,54),(-23,0,0,67,52)],44)
# Overlapping hook-and-loop strap, double stitched. Woven central crest.
loft(0x102942,[(-111,0,0,70,57),(-107,0,1,73,60),(-96,0,1,74,60),
     (-43,0,1,73,59),(-38,0,1,72,58),(-35,0,1,70,56)],44)
for y in [-112,-35]:
    band(0x84613d,y,73,59,3,0,1)
for y in [-105,-41]:
    for i in range(31):
        a=(i+.5)*pi/31
        x=math.copysign(abs(cos(a))**.87,cos(a))*73
        box(thread,x,y,1.4+60*sin(a)**.87,3.7,1.2,2.5)
box(0x030e19,0,-72,60,78,52,5,2)
box(piping,0,-72,62,73,47,3,1)
box(0x121c26,0,-72,64,69,43,2,1)
for s in [-1,1]:
    for y in [-78,-65]:
        box(0xe9c481,s*10,y,66,26,6,2,0,-s*.54)
band(0x09131d,-117,70,56,6)
export('pu')
import sys
if '--pulso' in sys.argv: sys.exit(0)

begin('ve')
# Convoy, side elevation. Narrow bands follow the carriage's waist.
box(ink,0,.42,0,8.3,.67,1.95,.22)
box(0xd3e4ec,0,1.43,0,8.45,2.24,2.08,.29)
box(iron,0,2.57,0,7.37,.18,1.61,.08)
for i in [-1,1]:
    box(iron,i*2.12,2.73,0,1.85,.26,1.2,.08)
    for k in range(7):box(ink,i*2.12+(k-3)*.206,2.76,.6,.11,.13,.08)
box(ink,0,1.74,1,8.37,1.02,.15,.073)
box(0xef5226,0,.77,1.01,8.29,.45,.11,.045)
box(0xfaac31,0,1.046,1.064,8,.048,.052)
for s in [-1,1]:
    box(iron,s*3.19,1.32,1.068,1.1,2,.08,.036)
    box(ink,s*3.19,1.32,1.12,.06,1.94,.05)
    box(ink,s*2.7,.345,0,2.25,.42,2.14,.2)
    for x in [-.54,.54]:
        oval(iron,s*2.7+x,.237,.93,.32,.32,.2,n=14)
        oval(ink,s*2.7+x,.237,1.1,.19,.19,.05,n=12)
for x in range(5):
    box(iron,1.022*(x-2),1.74,1.1,.912,.79,.1,.048)
    for k in range(3):box(ink,1.022*(x-2),.64+k*.09,1.07,.72,.038,.03)
group('Cristal')
for x in range(5):
    box(0xffd67d if x!=1 else 0x86eafd,1.022*(x-2),1.74,1.146,.811,.67,.062,.028)
for x in [-1,1]:
    for j in [-1,1]:box(0x83d7f4,3.19*x+.253*j,1.71,1.12,.36,.625,.064,.03)
    box(0xff5932,4.051*x,.784,1.068,.109,.35,.055)
    box(0x59fff5,3.19*x,2.19,1.12,.643,.061,.05)
export('ve')

begin('vu')
wood=0x8f4823
loft(0xffe3a6,[(0,0,0,.75,.75),(.14,0,0,.76,.76),(2.19,0,0,.48,.48)],16,1,False)
loft(0xbb3924,[(2.12,0,0,.68,.68),(2.28,0,0,.62,.62),(2.84,0,0,.035,.035)],16,1,False)
for y,r in [(.1,.78),(1.13,.65),(2.08,.54)]:
    loft(wood,[(y,0,0,r,r),(y+.08,0,0,r,r)],16,1,False)
box(wood,0,.35,.703,.46,.7,.14,.06)
for s in [-1,1]:
    box(0x314751,s*.295,1.55,.466,.21,.32,.042)
    box(white,s*.295,1.55,.49,.023,.32,.031)
    box(white,s*.295,1.55,.49,.21,.019,.031)
    box(wood,s*.046,.317,.8,.027,.54,.051)
group('Aspas')
oval(brass,0,1.96,.65,.174,.174,.35,n=16)
for i in range(4):
    a=i*pi*.5
    def spar(c,x,y,z,w,h):box(c,x*cos(a)-y*sin(a),1.96+x*sin(a)+y*cos(a),z,w,h,.042,0,a)
    spar(wood,0,.749,.8,.075,1.48)
    spar(white,.145,.96,.77,.29,1.06)
    spar(wood,.29,.96,.8,.024,1.09)
    for k in range(6):spar(wood,.15,.44+.208*k,.8,.31,.027)
export('vu')
