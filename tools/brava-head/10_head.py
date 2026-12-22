"""BRAVA head. Run in Blender 5.3 with -b --factory-startup -P ... -- output_dir."""
from pathlib import Path
from math import cos, sin, tau, exp
import json
import struct
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def blend(a, b, t):
    t = max(0, min(1, t))
    return tuple(c + (d - c) * t for c, d in zip(a, b))


def ramp(lo, hi, x):
    t = max(0, min(1, (x - lo) / (hi - lo)))
    return t*t*(3 - 2*t)


def gauss(x, sx, z=0., sz=1.):
    return exp(-.5*((x/sx)**2 + (z/sz)**2))


def profile(rings, z):
    """Interpolate the measured stations with nonuniform cubic Hermite curves."""
    i = next(k for k in range(len(rings)-1) if z <= rings[k+1][0])
    a, b, c, d = (rings[k] for k in (max(i-1, 0), i, i+1, min(i+2, len(rings)-1)))
    step = c[0] - b[0]
    u = (z-b[0])/step
    for j in range(1, len(b)):
        p = (c[j] - a[j]) * step / (c[0] - a[0])
        q = (d[j] - b[j]) * step / (d[0] - b[0])
        yield b[j] + (c[j]-b[j])*u*u*(3-2*u) + u*(1-u)*((1-u)*p-u*q)


class Head:
    def __init__(self):
        self.vertices, self.colors, self.tris = [], [], []
        self.shells = []

    def point(self, x, y, z, col):
        self.vertices.append(tuple(round(v*10)/10 for v in (x, y, z)))
        self.colors.append(tuple(max(0, min(255, round(v))) for v in col))
        return len(self.vertices)-1

    def loft(self, start, rings, end):
        """Seal a stack of closed contours. Orient the entire shell by signed volume."""
        n = len(rings[0])
        tris = []
        for i in range(n):
            j = (i+1) % n
            tris.append((start, rings[0][j], rings[0][i]))
            tris.append((end, rings[-1][i], rings[-1][j]))
            for lower, upper in zip(rings, rings[1:]):
                a, b, c, d = lower[i], lower[j], upper[j], upper[i]
                if i % 2:
                    tris.extend(((a, b, c), (a, c, d)))
                else:
                    tris.extend(((a, b, d), (b, c, d)))
        volume = 0.
        for tri in tris:
            a, b, c = (Vector(self.vertices[i]) for i in tri)
            normal = (b-a).cross(c-a)
            assert normal.length > .001, (a, b, c)
            volume += a.dot(normal)
        assert abs(volume) > 1.
        tris = tris if volume > 0 else [tri[::-1] for tri in tris]
        self.tris.extend(tris)
        self.shells.append(tris)

    def check(self):
        """Check after quantizing, including actual intersections with the core."""
        edges = {(a,b) for tri in self.tris for a,b in zip(tri,tri[1:]+tri[:1])}
        assert len(edges) == 3*len(self.tris) and all((b,a) in edges for a,b in edges)
        for i, triangles in enumerate(self.shells):
            surface = BVHTree.FromPolygons(self.vertices,triangles,all_triangles=True)
            crossed = [(a,b) for a,b in surface.overlap(surface)
                       if a < b and set(triangles[a]).isdisjoint(triangles[b])]
            if i == 0:
                self.core = surface
            else:
                assert self.core.overlap(surface), f"Disconnected shell {i}"
            print("Shell",i,"triangles",len(triangles),"self intersections",len(crossed))
            assert not crossed, crossed[:5]


SKIN = (178, 105, 71)
BEARD = (65, 44, 36)
NOSE = [(-119,0,8), (-47,0,7), (-43,2,5), (-41,7,5), (-38,15,6),
        (-34,22,7.5), (-31,25,8), (-26,24,7.6), (-16,18,6.9),
        (-6,14,6.4), (1,10,7), (11,3,9), (22,0,10), (121,0,10)]


def face(x, z, angle, width, front, rear, mid):
    u = abs(x)
    c = cos(angle)
    if c <= 0:
        y = mid + (mid-rear)*c
        y -= 6*gauss(z+38,22)*c*c
        return y, z, blend(SKIN, BEARD, .35*ramp(-47,-95,z))
    y = mid + (front-mid)*c*(1 + .31*(x/width)**2)
    # Outside eye orbit, sunken temple, cheek, hollow above masseter, jaw.
    orbit = gauss(u-32, 15, z-1, 9)
    cheek = gauss(u-43, 14, z+21, 12)
    brow = gauss(u-30, 19, z-14-.11*(u-26), 5.3)
    relief = -7*orbit + 3.4*brow + 4.9*cheek
    relief -= 7.1*gauss(u-60,10,z-20,16) + 5*gauss(u-46,12,z+49,15)
    relief += 3.3*gauss(u-56,10,z+68,13) + .8*gauss(u,21,z+102,10)
    # Bridge, tip, wings, columella and nostril wells.
    length, sigma = profile(NOSE, z)
    ala = gauss(u-12, 4.6, z+35.5, 4.7)
    nostril = gauss(u-9, 3.4, z+39-.12*(u-9), 1.45)
    relief += length*gauss(x, sigma) + 12*ala - 4*nostril
    relief -= 2.4*gauss(u-19,2.5,z+36,6)
    relief -= 1.3*gauss(u-23+.46*(z+48),3,z+48,9)
    # Philtrum columns, Cupid's bow, compressed lips and chin groove.
    relief += 4*gauss(u,19,z+56,15) + 1.2*gauss(u-5,2,z+50,5)
    mouth = ramp(27, 14, u)
    seam = z+64
    bow = gauss(u-6,3)
    z += (.85*bow + .35*gauss(u-21,5) + .03*x)*gauss(seam,7)*ramp(29,22,u)
    upper = gauss(seam-3.2, 2.2+.55*bow)
    lower = gauss(seam+4.4, 2.6)
    crease = gauss(seam, .92)
    relief += mouth*(4*upper + 4.4*lower - 1.6*crease)
    relief -= 2*gauss(u,15,z+79,4) + 2.4*gauss(u-22,3,z+65,3)
    y -= relief*ramp(0,.45,c)

    col = blend(SKIN, (217,131,95), .58*cheek + .5*gauss(u,14,z+30,9))
    col = blend(col, (89,43,28), .72*orbit + .25*gauss(u-33,17,z+8,5))
    col = blend(col, (202,125,86), .43*brow + .27*gauss(u,18,z-24,20))
    col = blend(col, (64,26,19), .3*gauss(u,16,z+40,3) + 1.2*nostril)
    stubble = ramp(-36-.66*(55-u), -59-.66*(55-u), z)
    stubble = max(stubble, .82*gauss(u-13,11,z+54+.15*(u-12),5), .72*gauss(u,9,z+77,4))
    grain = sin(136.2*x + z*29.4)*cos(u*12.4 + z*2.2)
    col = blend(col, BEARD, stubble*(.44 + .06*grain))
    col = blend(col, blend(SKIN, BEARD, .35*ramp(-47,-95,z)), ramp(.54,0,c))
    col = blend(col, (130,57,44), mouth*upper)
    col = blend(col, (177,83,65), mouth*lower)
    col = blend(col, (51,24,19), ramp(26,20,u)*crease + .48*gauss(u-22,3,z+65,2.3))
    return y, z, col


def skull(head, spec):
    n = spec["samples"]
    levels = [-119,-117,-115,-111,-107,-102,-97,-92,-87,-82,-78,-75,-73,-71,-69,
              -67,-65.6,-64,-62.5,-61,-59,-57,-54,-51,-48,-45,-43,-41,-39.5,-38,
              -36,-34,-32,-30,-27,-24,-21,-19,-17,-14,-12,-10,-8,-6,-4,-2,0,2,4,
              6,8,10,12,14,16,18,21,25,30,35,40,46,53,60,67,74,81,87,92,97,102,
              107,111,115,118,120,121]
    rings = []
    for z in levels:
        width, front, rear, mid = profile(spec["rings"], z)
        row = []
        for j in range(n):
            t = tau*j/n
            angle = t-.48*sin(t)-.02*sin(2*t)
            x = width*sin(angle)
            y, h, color = face(x,z,angle,width,front,rear,mid)
            row.append(head.point(x,y,h,color))
        rings.append(row)
    head.loft(head.point(0,-79,-119.5,(130,77,53)),rings,head.point(0,8,121.5,SKIN))


def eye(head, side, front):
    """Lid folds and cornea as one relief, fitted against the sculpted socket."""
    rows = []
    for j in range(-12,13):
        t = j/13
        x = side*(32+16*t)
        f = (1-t*t)**.72
        center = 1+1.7*t + side*.35
        base = front(x,center)
        pupil = abs((x-side*31))
        iris = blend((183,146,116), (53,35,24), ramp(6.2,5.1,pupil))
        iris = blend(iris, (19,14,12), ramp(3.7,2.5,pupil))
        glint = blend(iris, (252,211,151), .8*gauss(x-side*31+2.3,.7))
        # Height, depth and albedo from lower lid through the iris to the upper fold.
        strips = [(-11,-.45,(136,73,49)),(-8,.35,(138,73,48)),(-5.4,2,(163,89,58)),
                  (-4.5,2.7,(177,98,66)),(-3.6,2.5,(84,43,29)),(-2.9,2.8,iris),
                  (-1,3.15,iris),(.6,3.2,glint),(2.3,2.9,iris),(2.9,2.8,(52,31,21)),
                  (3.7,3.2,(42,24,20)),(4.6,3,(144,75,52)),(6.3,2.1,(160,86,59)),
                  (7.6,.8,(93,47,31)),(9,-1,(132,71,48))]
        row = []
        for h, depth, color in strips:
            z = center+h*f
            y = front(x,z) - depth*f + .45*abs(t)**6
            row.append(head.point(x,y,z,color))
        row.append(head.point(x,base+4,center,SKIN))
        rows.append(row)
    head.loft(head.point(side*16,front(side*16,0)+1,0,SKIN),rows,
              head.point(side*48,front(side*48,3)+1,3,SKIN))

    rows = []
    for j in range(1,20):
        t = j/20
        x = side*(9+49*t)
        center = 12+7.8*t-8*ramp(.55,1,t)+.5*side
        w = 3.7*ramp(0,.135,t)**.5*(1-.82*t*t)*(.96+.06*cos(j*4.3))
        row = []
        for fraction,depth,color in [(-1.3,-.2,(116,60,38)),(-.85,.65,(56,33,21)),
                                     (-.25,.85,(37,23,18)),(.56,.7,(55,32,22)),
                                     (1,.5,(80,45,28)),(1.6,-.26,(163,94,65)),(0,-3,SKIN)]:
            z = center+w*fraction
            color = blend(color, SKIN, .26*ramp(.25,0,t) + .13*ramp(.75,1,t))
            row.append(head.point(x,front(x,z)-depth,z,color))
        rows.append(row)
    head.loft(head.point(side*9,front(side*9,12)+1,12,SKIN),rows,
              head.point(side*58,front(side*58,13)+1,13,SKIN))


def ear(head, side):
    rows = []
    # Rear, outer edge, helix, scapha, antihelix and concha.
    for r, depth in [(.26,-12),(.54,-11),(.79,-8),(.93,-4),(1,1),(.98,5),
                     (.93,8),(.86,10),(.79,9),(.73,5),(.66,4),(.57,7),(.48,8),
                     (.39,5),(.30,2),(.21,1),(.12,1)]:
        row = []
        for j in range(32):
            t = tau*j/32
            u, v = r*cos(t), r*sin(t)
            lobe = ramp(-.36,-.93,v)
            tragus = gauss(u+.46,.17,v+.21,.18)
            y = 6 + 15.4*u*(1+.17*v) + 5.5*v - 4*(1-r)
            z = -13 + 33*v
            x = 78 + 3.7*u + depth + 1.5*v
            x += lobe*(-2-depth*.43) + ramp(-4,3,depth)*5*tragus
            col = blend((190,104,73),(93,39,30), ramp(6,1,depth)*(.67-.5*lobe) + .3*gauss(u,.45,v,.3))
            row.append(head.point(side*x,y,z,col))
        rows.append(row)
    head.loft(head.point(side*65,2,-13,SKIN),rows,head.point(side*79,2,-13,(89,36,22)))


def build(output):
    spec = json.loads(Path(__file__).with_name("parts.json").read_text(encoding="utf8"))["sections"]["10_head"]
    head = Head()
    skull(head, spec)
    surface = BVHTree.FromPolygons(head.vertices,head.tris,all_triangles=True)

    def front(x,z):
        return surface.ray_cast((x,-160,z),(0,1,0))[0].y

    for side in (-1,1):
        eye(head,side,front)
        ear(head,side)
    vertices, tris = head.vertices, head.tris
    assert len(vertices) <= 10000 and len(tris) <= 20000
    for axis, values in zip("xyz",zip(*vertices)):
        lo, hi = spec["envelope"][axis]
        print(axis,min(values),max(values))
        assert lo <= min(values) and max(values) <= hi
    head.check()

    mesh = bpy.data.meshes.new("BRAVA head")
    mesh.from_pydata(vertices, [], tris, shade_flat=False)
    mesh.update()
    assert not mesh.validate()
    obj = bpy.data.objects.new(mesh.name,mesh)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.scene.unit_settings.system = 'METRIC'
    bpy.context.scene.unit_settings.scale_length = .001
    colors = mesh.color_attributes.new(name="Complexion",type="BYTE_COLOR",domain="POINT")
    for entry, color in zip(colors.data,head.colors):
        entry.color_srgb = (*[v/255 for v in color],1)
    mat = bpy.data.materials.new("Sun and salt")
    tree = mat.node_tree
    bsdf = next(node for node in tree.nodes if node.type == "BSDF_PRINCIPLED")
    attr = tree.nodes.new("ShaderNodeVertexColor")
    attr.layer_name = colors.name
    attr.location = (-520,200)
    tree.links.new(attr.outputs["Color"],bsdf.inputs["Base Color"])
    mesh.materials.append(mat)
    with (output/"head.bin").open("wb") as f:
        f.write(struct.pack("<II",len(vertices),len(tris)))
        for v,color in zip(vertices,head.colors):
            f.write(struct.pack("<hhhBBB",*[round(c*10) for c in v],*color))
        for tri in tris:
            f.write(struct.pack("<HHH",*tri))
        print("[export]",len(vertices),"vertices",len(tris),"triangles",f.tell(),"bytes",flush=True)
    working = output/"head-stage.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(working),copy=True)
    working.replace(output/"head.blend")
    return obj


def preview(obj, output):
    scene = bpy.context.scene
    for j, angle in enumerate((0, -43, -90)):
        view = obj if j == 0 else obj.copy()
        if j:
            scene.collection.objects.link(view)
        view.location.x = (j-1)*250
        view.rotation_euler.z = tau*angle/360
    camera = bpy.data.cameras.new("Orthographic")
    camera.type = "ORTHO"
    camera.ortho_scale = 780
    camera.clip_end = 2000
    scene.camera = bpy.data.objects.new(camera.name,camera)
    scene.collection.objects.link(scene.camera)
    scene.camera.location = (0,-600,0)
    scene.camera.rotation_euler.x = tau/4
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.render.resolution_x = 1560
    scene.render.resolution_y = 552
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "Standard"
    shading = scene.display.shading
    shading.light = "STUDIO"
    shading.color_type = "VERTEX"
    shading.show_specular_highlight = False
    scene.world = bpy.data.worlds.new("Ocean")
    scene.world.color = (.035,.07,.09)
    shading.background_type = "WORLD"
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(output/"head-views.png")
    bpy.ops.render.render(write_still=True)
    scene.render.resolution_x = 240
    scene.render.resolution_y = 86
    scene.render.filepath = str(output/"head-small.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    assert bpy.app.background and bpy.app.version[:2] == (5,3)
    output = Path(sys.argv[sys.argv.index("--")+1]).resolve()
    output.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    preview(build(output),output)
