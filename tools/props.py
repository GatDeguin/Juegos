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
loft(blue,[(-34,0,1,64,51),(-21,1,1,73,54),(3,3,2,75,55),(31,7,1,78,59),
(62,9,-1,84,68),(97,10,-4,88,74),(123,11,-8,85,74),(144,10,-10,76,68),
(159,9,-10,59,56),(169,7,-12,35,38),(173,6,-11,9,16),(174,6,-10,2,3)],40,.86)
oval(0x0a338f,7,58,-47,71,55,36,n=24)
band(ink,-19,76,57,6)
band(gold,-14,76,57,3)
for i in range(3):
    box(white,4+19*(i-1),86+7*(i-1),68,11,39,5,2,-.45)
for i in range(28):
    a=(i+.5)*pi/28
    box(0xb6dafa,math.copysign(abs(cos(a))**.86,cos(a))*75+2,-8,1+56*sin(a)**.86,3.5,1.25,2.7)
group('Pulgar')
oval(ink,-62,52,-25,35,65,41,-.23,n=24)
oval(blue,-68,55,-23,33,63,40,-.24,n=28)
oval(0x1241ac,-64,16,-11,28,33,31,-.16)
group('Puno')
loft(white,[(-111,0,0,62,48),(-105,0,0,72,55),(-86,0,0,75,57),(-31,0,0,73,57),(-22,0,0,68,52)])
band(ink,-102,75,57,10)
band(gold,-95,76,58)
band(ink,-27,75,58)
box(ink,0,-62,57,89,47,7,3)
box(gold,0,-62,61,79,39,3,1)
box(ink,0,-62,63,75,35,3,1)
for s in [-1,1]:box(white,13*s,-60,65,33,7,2,0,-s*.48)
for i in range(15):
    box(0x987b55,(i-7)*8,-34,58-(i-7)**2*.26,4,1,2)
export('pu')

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
