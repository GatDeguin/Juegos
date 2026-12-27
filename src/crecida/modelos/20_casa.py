"""Casa de Crecida. Ejecutar en Blender 5.3 con --background --factory-startup.
Con -- --preview se genera una toma de control de la reimportación en qa/crecida/casa.
"""
import json
import math
import random
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

root = Path(__file__).resolve().parent
spec = json.loads((root / 'parts.json').read_text('utf8'))['parts']['20_casa']
house, roof, porch, steps, door, windows, lantern = spec['items']
width, depth, eave, ridge = (house[k] for k in ('width', 'depth', 'eaves', 'ridge'))
deck = porch['deckZ']
rng = random.Random(8754)
rand = rng.uniform
cos, sin, tau = math.cos, math.sin, math.tau
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0


def timber():
    """Vetas y marcas de aserradero en una sola textura repetible."""
    h, w = 256, 512
    v, u = np.mgrid[:h, :w] / np.array([h, w])[:, None, None]
    gen = np.random.default_rng(830)

    def noise(x, y):
        f = gen.random((y, x))
        a, b = u*x, v*y
        s, t = a.astype(int), b.astype(int)
        s1, t1 = (s+1) % x, (t+1) % y
        return ((f[t, s]*(s+1-a)+f[t, s1]*(a-s))*(t+1-b)
                + (f[t1, s]*(s+1-a)+f[t1, s1]*(a-s))*(b-t))

    warp = .024*noise(5, 4) + .004*noise(9, 12)
    knot = np.zeros_like(u)
    for x, y in [(.28, .31), (.67, .62), (.92, .14), (.46, .87)]:
        rr = ((u-x)*22)**2 + ((v-y)*14)**2
        warp += (v-y)*np.exp(-rr*.36)*2.1
        knot += np.exp(-rr*7)
    phase = tau*(v+warp)
    grain = np.maximum(0, np.cos(38*phase + 2*np.sin(9*phase)))**6
    grain2 = np.maximum(0, np.sin(103*phase))**3
    luminance = (.30+.36*noise(6, 22)+.30*noise(32, 219)+.12*noise(w, h)
                 - .14*grain-.08*grain2-.38*knot+.04*noise(223, 17))
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(luminance[:, :, None], .07, 1)
    img = bpy.data.images.new('Veta', w, h, alpha=False)
    img.pixels.foreach_set(rgba.ravel())
    img.pack()
    return img


wood = timber()
groups = {}


def material(name, rgb, roughness=.73, metal=0, glow=0, grain=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = name not in ('Chapa', 'Hojas', 'Cortinas')
    nodes = mat.node_tree.nodes
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*rgb, 1)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metal
    if grain:
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = wood
        tex.location = (-520, 250)
        mat.node_tree.links.new(tex.outputs[0], bsdf.inputs['Base Color'])
    if glow:
        bsdf.inputs['Emission Color'].default_value = (*rgb, 1)
        bsdf.inputs['Emission Strength'].default_value = glow
    groups[mat] = ([], [], [], [])
    return mat


boards = material('Tablas', (1, 1, 1), .71, grain=True)
beam = material('Vigas', (.16, .071, .037))
trim = material('Molduras', (.69, .56, .39), .56)
green = material('Postigos', (.048, .197, .156), .61)
tin = material('Chapa', (.23, .31, .34), .32, .42)
steel = material('Hierro', (.065, .071, .076), .37, .53)
gold = material('Laton', (.65, .34, .089), .33, .55)
glass = material('Vidrio', (1., .38, .068), .23, glow=2.55)
light = material('Farol', (1., .52, .122), .26, glow=5.4)
mud = material('Cimientos', (.205, .178, .15))
shadow = material('Sombra', (.029, .019, .013))
leaves = material('Hojas', (.065, .25, .062))
pottery = material('Barro', (.53, .115, .047))
scarlet = material('Flores', (.92, .055, .065))
cloth = material('Cortinas', (.84, .40, .15), .83, glow=.57)


def face(mat, points, shade=1., uv=None):
    verts, polys, colors, uvs = groups[mat]
    polys.append(tuple(range(len(verts), len(verts)+len(points))))
    verts.extend(points)
    uvs.extend(uv or [(0, 0)]*len(points))
    base = np.array(shade if isinstance(shade, tuple) else (shade,)*3)
    for x, y, z in points:
        # Oscurecimiento de zócalos y bajo alero. Reflejo cálido en paredes.
        ao = min(1., .38+z*1.54)
        spill = 0
        if y <= .01 and .31 < z < 2.93 and mat not in (glass, light):
            ao *= .84 - .28*max(0., z-2.25)
            spill = .33/(1.+2*((x-1.14)**2 + (z-2.13)**2 + (y+1)**2))
        rgb = base*ao*(1+np.array([1.1, .27, 0.])*spill)
        colors.append((*np.minimum(rgb, 1.), 1.))


def box(mat, center, size, shade=1., rot=None):
    x, y, z = (v*.5 for v in size)
    offsets = [(-x,-y,-z), (x,-y,-z), (x,y,-z), (-x,y,-z),
               (-x,-y,z), (x,-y,z), (x,y,z), (-x,y,z)]
    origin = Vector(center)
    verts = [origin + (rot @ Vector(p) if rot else Vector(p)) for p in offsets]
    for ids in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
        pts = [verts[i] for i in ids]
        uv = None
        if mat == boards:
            a, b = (pts[1]-pts[0]).length, (pts[3]-pts[0]).length
            o, p = rng.random(), rng.random()
            uv = [(o+i*a/2.2, p+j*b/.63) if a>b else (o+j*b/2.2, p+i*a/.63)
                  for i, j in [(0,0),(1,0),(1,1),(0,1)]]
        face(mat, pts, shade, uv)


def bar(mat, a, b, w, h=None, shade=1):
    a, b = Vector(a), Vector(b)
    axis = b-a
    box(mat, (a+b)*.5, (w, h or w, axis.length), shade, axis.to_track_quat('Z', 'Y'))


def tube(mat, a, b, radius, top=None, sides=10, shade=1):
    a, b = Vector(a), Vector(b)
    rot = (b-a).to_track_quat('Z', 'Y')
    dirs = [rot @ Vector((cos(tau*i/sides), sin(tau*i/sides), 0)) for i in range(sides)]
    bot = [a+v*radius for v in dirs]
    upper = [b+v*(radius if top is None else top) for v in dirs]
    face(mat, bot[::-1], shade)
    face(mat, upper, shade)
    for i in range(sides):
        face(mat, [bot[i-1], bot[i], upper[i], upper[i-1]], shade)


def plank(center, size, gain=1):
    m = gain*rand(.70, 1.)
    box(boards, center, size, (m, m*rand(.47, .64), m*rand(.24, .38)))


def shell():
    # Tablas solapadas en ambas fachadas, incluidas las de los hastiales.
    half = width/2
    slope = (ridge-eave)/half
    box(shadow, (0, depth/2, 1.59), (width-.095, depth-.09, 2.81))
    for y in [0, depth]:
        for i in range(26):
            z = deck + (i+.5)*(ridge-deck)/26
            span = min(width, 2*(ridge-z)/slope)
            if z < eave:
                joint = rand(-2.3, 2.3)
                for a, b in [(-half, joint), (joint, half)]:
                    plank(((a+b)*.5, y, z), (b-a-.006, .065, .167))
            else:
                plank((0, y, z), (span, .067, .175))
        box(beam, (0, y, eave-.05), (width, .17, .16))
        for x in [-half+.045, half-.045]:
            box(trim, (x, y, (eave+deck)/2), (.15, .15, eave-deck))
    for s in [-1, 1]:
        for i in range(16):
            plank((s*(half-.012), depth/2, deck+(i+.5)*(eave-deck)/16),
                  (.065, depth, .165), .8)
    for x in [-3.75, -1.31, 1.31, 3.75]:
        for y in [-1.17, .15, depth-.2]:
            box(mud, (x,y,.125), (.27,.27,.25), rand(.6,1))
    box(beam, (0, -1.24, .211), (width, .16, .13))
    # Chapa estriada, cumbrera, cabios y conducto de la cocina.
    fy, by = roof['frontY'], roof['frontY']+roof['depth']
    edge = roof['width']/2
    low = ridge - edge*slope
    for s in [-1, 1]:
        def point(i, r):
            return (r*s*edge, fy+i*(by-fy)/288, ridge+r*(low-ridge)+.012*sin(tau*i/4))
        for i in range(288):
            pts = [point(i,0),point(i,1),point(i+1,1),point(i+1,0)]
            face(tin, pts if s>0 else pts[::-1], .79+.13*sin(i//40))
        for y in [fy, by]:
            bar(trim,(0,y,ridge-.044),(s*edge,y,low-.044),.092,.13)
        box(beam,(s*edge,(fy+by)/2,low-.056),(.082,by-fy,.137))
        for y in [-.34,.7,1.75,2.8,3.85,4.9,5.37]:
            bar(beam,(0,y,ridge-.077),(s*edge,y,low-.077),.09,.11)
        # Canaletas a ambos lados y bajantes de hierro.
        tube(tin,(s*(edge+.042),fy,low-.085),(s*(edge+.042),by,low-.085),.067)
        drain = [(s*(edge+.042),.26,low-.085),(s*(edge+.042),.26,low-.28),
                 (s*(half+.11),.26,low-.54),(s*(half+.11),.26,.28),(s*(half+.41),.26,.13)]
        for a,b in zip(drain,drain[1:]):
            tube(tin,a,b,.055)
    tube(tin,(0,fy,ridge),(0,by,ridge),.08)
    tube(steel,(-2.66,1.64,3.44),(-2.66,1.64,5.07),.134)
    for z in [3.88, 4.5, 5.02]:
        tube(tin,(-2.66,1.64,z),(-2.66,1.64,z+.043),.146)
    for dx in [-.094,.094]:
        bar(steel,(-2.66+dx,1.64,5.03),(-2.66+dx,1.64,5.27),.025)
    tube(tin,(-2.66,1.64,5.22),(-2.66,1.64,5.38),.25,.026,16)
    # Ventiluz redondo de madera.
    for mat, rad, y in [(trim,.407,-.11),(beam,.35,-.124),(glass,.324,-.135)]:
        tube(mat, (0,-.03,3.74), (0,y,3.74), rad, sides=36, shade=.72)
    for angle in [0, tau/4, tau/8, -tau/8]:
        dx, dz = .35*cos(angle), .35*sin(angle)
        bar(beam, (-dx,-.157,3.74-dz), (dx,-.157,3.74+dz), .038)


def openings():
    for x in windows['centerX']:
        w, h, z = windows['width'], windows['height'], windows['centerZ']
        box(trim, (x,-.071,z), (w+.17,.12,h+.17))
        box(beam, (x,-.13,z), (w+.036,.02,h+.036))
        for i in range(4):
            for j in range(3):
                u = x+(.5+i-2)*w/4
                box(glass, (u,-.148,z+(j-1)*h/3),
                    (w/4-.028,.015,h/3-.032), rand(.67, 1))
        box(trim, (x,-.165,z), (.06,.052,h+.04))
        box(trim, (x,-.132,z-h/2-.079), (w+.28,.3,.084))
        box(trim, (x,-.1,z+h/2+.09), (w+.22,.19,.052))
        for s in [-1, 1]:
            u = x+s*(w*.75+.12)
            box(green, (u,-.096,z), (w/2,.064,h+.054), .62)
            for j in range(15):
                box(green, (u,-.146,z+(j-7)*.074), (.45,.043,.059), rand(.61,.95))
            for a in [-1,1]:
                box(green, (u+a*.252,-.14,z), (.071,.08,h+.049))
                box(green, (u,-.146,z+a*(h/2-.029)), (.57,.08,.097))
                box(steel, (u-.208*s,-.195,z+a*.475), (.16,.015,.042))
            # Cortinas recogidas a los lados. Los pliegues recortan la luz.
            def fold(i, j):
                t, f = i/16, j/12
                reach = .073 + .28*abs((f-.36)/.64)**1.6 + .026*sin(x*4+s)
                return (x+s*(w/2-t*reach), -.174+.011*cos(tau*t*4),
                        z+(f-.5)*(h-.015)+.01*sin(tau*t*4))
            for i in range(16):
                for j in range(12):
                    face(cloth, [fold(i,j),fold(i+1,j),fold(i+1,j+1),fold(i,j+1)],
                         .66+.31*sin(tau*i/4))
            box(gold, (x+s*(w/2-.036),-.191,z-.177), (.092,.022,.024))
    w, h = door['width'], door['height']
    box(trim, (0,-.078,deck+h/2), (w+.22,.15,h+.11))
    box(shadow,(0,-.164,deck+h/2), (w+.03,.04,h+.029))
    box(green,(0,-.19,deck+h/2), (w-.01,.05,h-.02))
    for s in (-1,1):
        for z in (.78,1.56):
            box(green, (.229*s,-.219,z), (.357,.037,.566), .61)
            box(green, (.229*s,-.241,z), (.304,.029,.517), .86)
        box(glass,(s*.215,-.22,2.105),(.399,.019,.307))
    box(steel,(.416,-.254,1.325),(.086,.019,.206))
    tube(gold,(.416,-.267,1.35),(.416,-.315,1.35),.027,.048)
    box(gold,(.365,-.327,1.35),(.152,.033,.037))


def veranda():
    front = porch['frontY']
    for i in range(9):
        plank((0,front+.075+.15*i,deck-.0225),(width,.145,.045),.76)
    span = (front-steps['frontY'])/steps['count']
    for i in range(steps['count']):
        z = deck*(i+1)/(steps['count']+1)
        y = steps['frontY']+span*(i+.5)
        plank((0,y,z-.023),(steps['width'],span-.003,.046))
        box(beam,(0,y+.018,(z-.046)/2),(steps['width']-.08,span-.036,z-.046))
    top = porch['canopyZ']
    for x in [-3.75,-1.31,1.31,3.75]:
        box(beam,(x,-1.176,(deck+top)/2),(.129,.129,top-deck))
        for z in [.43,2.42]:
            box(trim,(x,-1.176,z),(.159,.159,.096))
        for s in [-1,1]:
            if abs(x+s*.43)<3.8:
                bar(beam,(x,-1.176,2.12),(x+s*.43,-1.176,2.57),.076)
    box(beam,(0,-1.176,2.589),(8.165,.176,.144))
    for i in range(15):
        x = -3.9+i*7.8/14
        bar(beam,(x,-1.612,top-.068),(x,.02,2.856),.07,.102)
    for i in range(400):
        a,b = -4.12+i*.0206,-4.12+(i+1)*.0206
        za,zb = .013*sin(tau*i/4),.013*sin(tau*(i+1)/4)
        face(tin,[(a,-1.645,top+za),(b,-1.645,top+zb),(b,0,2.93+zb),(a,0,2.93+za)],
             .82+.09*sin(i//39))
    box(trim, (0,-1.64,top-.058), (8.31,.078,.124))
    for s in [-1,1]:
        bar(trim,(s*4.106,-1.635,top-.053),(s*4.106,0,2.88),.081,.115)
        for z in [.442,1.061]:
            box(beam,(s*2.531,-1.165,z),(2.43,.096,.087))
        for i in range(12):
            box(beam,(s*(1.50+i*.186),-1.165,.752),(.042,.042,.564))
        box(trim,(s*2.531,-1.165,1.118),(2.44,.126,.04))
    x,y,z = lantern['position']
    tube(steel, (x,y,z+.136), (x,y,2.795), .012)
    tube(light, (x,y,z-.147), (x,y,z+.128), .102, .134, 8)
    for i in range(8):
        a = tau*i/8
        bar(steel, (x+.107*cos(a),y+.107*sin(a),z-.146),
            (x+.14*cos(a),y+.14*sin(a),z+.13), .014)
    tube(steel,(x,y,z+.125),(x,y,z+.221),.177,.041,8)
    tube(steel,(x,y,z-.2),(x,y,z-.141),.058,.131,8)
    tube(gold,(x,y,z-.145),(x,y,z-.121),.119,sides=8)


def details():
    # Leña protegida de la lluvia y banco con respaldo.
    for i in range(5):
        for j in range(9-i):
            x,z=1.52+(j+i*.5)*.162,.39+i*.14
            y = rand(-.84,-.73)
            tube(beam,(x,y,z),(x,-.22,z),.084,sides=8,shade=rand(.35,.8))
            tube(trim,(x,y-.003,z),(x,y,z),.067,sides=8,shade=rand(.37,.82))
    for x in [-2.95,-1.73]:
        for y in [-.8,-.39]:
            box(beam,(x,y,.51),(.072,.072,.416))
        bar(beam,(x,-.39,.62),(x,-.26,1.22),.063)
    for i in range(3):
        plank((-2.34,-.81+.161*i,.74),(1.63,.153,.053))
        plank((-2.34,-.39+.03*i,.858+.137*i),(1.63,.046,.108))
    # Mate, bombilla y termo.
    tube(beam,(-2.7,-.57,.767),(-2.7,-.57,.853),.041,.059)
    tube(gold,(-2.7,-.57,.853),(-2.7,-.57,.869),.061)
    tube(steel,(-2.7,-.57,.869),(-2.65,-.57,.96),.005)
    tube(green,(-2.87,-.655,.767),(-2.87,-.655,1.039),.059)
    tube(steel,(-2.87,-.655,1.039),(-2.87,-.655,1.091),.053)
    # Macetas de flores en la baranda y plantas colgantes.
    for x, y, z in [(-3.24,-1.165,1.138), (2.99,-1.165,1.138),
                    (-3.16,-1.32,1.83), (2.49,-1.32,1.93)]:
        tube(pottery,(x,y,z),(x,y,z+.193),.101,.158,16)
        tube(pottery,(x,y,z+.161),(x,y,z+.202),.171,sides=16)
        tube(shadow,(x,y,z+.2),(x,y,z+.206),.15,sides=16)
        if z > 1.8:
            for i in range(3):
                a = tau*i/3
                bar(steel,(x+.16*cos(a),y+.16*sin(a),z+.16),(x,y,2.73),.007)
        for i in range(27):
            a, r, rise = rand(0,tau), rand(.1,.35), rand(-.14,.26)
            b = Vector((x,y,z+.2))
            tip = b+Vector((r*cos(a),r*sin(a),rise))
            mid = (tip+b)*.5+Vector((0,0,.112))
            w = Vector((-.058*sin(a),.058*cos(a),.012))
            for ids in [[b, mid-w, mid+w], [tip, mid+w, mid-w]]:
                face(leaves,ids,rand(.55,.96))
            if i % 3 == 0:
                tube(scarlet,mid,mid+Vector((0,0,.05)),.014,.04,6,rand(.54,1))


shell()
openings()
veranda()
details()
for mat, (verts, polys, colors, uvs) in groups.items():
    mesh = bpy.data.meshes.new(mat.name)
    mesh.from_pydata(verts, [], polys)
    mesh.update()
    mesh.materials.append(mat)
    color = mesh.color_attributes.new(name='Tinte', type='BYTE_COLOR', domain='POINT')
    color.data.foreach_set('color', np.array(colors, dtype='f').ravel())
    mesh.color_attributes.active_color = color
    if mat == boards:
        uv = mesh.uv_layers.new(name='Veta')
        uv.data.foreach_set('uv', np.array(uvs, dtype='f').ravel())
    obj = bpy.data.objects.new('Casa_'+mat.name, mesh)
    bpy.context.collection.objects.link(obj)


def check():
    objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    coords = np.array([o.matrix_world @ v.co for o in objs for v in o.data.vertices])
    bounds = spec['envelope']
    assert (coords.min(0) >= np.array(bounds['min'])-.001).all()
    assert (coords.max(0) <= np.array(bounds['max'])+.001).all()
    triangles = sum(len(o.data.loop_triangles) for o in objs)
    assert triangles < 35000 and len(objs) == len(groups)
    assert all(len(o.data.color_attributes) for o in objs)
    print('[casa]',len(objs),'meshes',triangles,'tris',coords.min(0),coords.max(0))
    return triangles


count = check()
filename = root / '20_casa'
bpy.ops.wm.save_as_mainfile(filepath=str(filename.with_suffix('.blend')), compress=True)
bpy.ops.export_scene.gltf(filepath=str(filename.with_suffix('.glb')), export_format='GLB',
                          export_vertex_color='ACTIVE', export_animations=False)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(filename.with_suffix('.glb')))
assert check() == count
assert len(bpy.data.images) > 0

if '--preview' in sys.argv:
    out = root.parents[2] / 'qa/crecida/casa'
    out.mkdir(parents=True,exist_ok=True)
    sc = bpy.context.scene
    sc.world = bpy.data.worlds.new('Cielo')
    sc.world.color = (.35,.47,.64)
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 6
    sc.cycles.use_denoising = True
    sc.render.resolution_percentage = 100
    sc.render.resolution_x,sc.render.resolution_y = 1120,635
    sc.render.filepath = str(out/'casa.png')
    bpy.ops.object.camera_add(location=(-2.15,-9.05,2.36))
    sc.camera = bpy.context.object
    sc.camera.data.lens = 30
    sc.camera.rotation_euler = (Vector((0,0,2.33))-sc.camera.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.light_add(type='AREA',location=(-4,-4,8))
    sun = bpy.context.object
    sun.data.energy = 530
    sun.data.size = 6
    bpy.ops.object.light_add(type='POINT',location=(1.12,-1.24,2.09))
    bpy.context.object.data.energy = 74
    bpy.context.object.data.color = (1.,.48,.14)
    bpy.ops.mesh.primitive_plane_add(size=60)
    bpy.context.object.data.materials.append(material('Piso',(.072,.052,.041)))
    bpy.ops.render.render(write_still=True)
