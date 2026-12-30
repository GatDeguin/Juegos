"""Line 07. All local offsets are millimetres measured out from the carrier."""
from math import cos, sin, tau, pi


def build(ctx):
    k, col = ctx.kit, ctx.col()
    spec = {p['id']: p for p in ctx.P['parts'][ctx.part]['items']}
    groups = {key: [] for key in spec}
    mats = {}
    dark, steel, rim, seal = 'gunmetal', 'steel_dark', 'steel_bare', 'rubber'

    def args(mat):
        if mat not in mats:
            mats[mat] = k.mat(mat)
        return col, mats[mat]

    def place(o, x, z, d, chamfer=0, rotation=(0, 0, 0)):
        a, b, c = spec[key]['pivot']
        o.location = a+x/1000, b-d/1000, c+z/1000
        o.rotation_euler = rotation
        if chamfer:
            k.bevel(o, chamfer/1000, 1)
        groups[key].append(o)

    def box(name, mat, x, z, near, far, width, height, chamfer=0):
        size = (width/1000, (far-near)/1000, height/1000)
        place(k.box(key+'_'+name, size, *args(mat)), x, z, (near+far)/2, chamfer)

    def cyl(name, mat, x, z, d, r, length, axis='Y', n=12):
        o = k.cyl(key+'_'+name, r/1000, length/1000, *args(mat), seg=n, axis=axis)
        place(o, x, z, d+length if axis == 'Y' else d)

    def bolt(x, z, d, r=8):
        cyl('cup', seal, x, z, d-2, r*1.4, 3)
        cyl('cap', rim, x, z, d, r, 3, n=6)
        cyl('hex', dark, x, z, d+2, r*.49, 1.6, n=6)

    def oval(name, mat, x, z, path, stretch, n=12):
        o = k.lathe(key+'_'+name, [(d/1000, r/1000) for d, r in path],
                    *args(mat), seg=n, closed=True)
        o.scale.x = stretch
        place(o, x, z, 0, rotation=(pi/2, 0, 0))

    # Rolled channels. Knurling is cut into each roller's silhouette.
    key = 'guide'
    box('channel', dark, 0, 0, 0, 24, 185, 1960, 5)
    box('bed', seal, 0, 0, 21, 30, 127, 1850)
    for a in (-1, 1):
        box('rail', steel, 73*a, 0, 17, 80, 37, 1930, 5)
        box('lip', rim, 82*a, 0, 75, 86, 11, 1780, 2)
        box('shock', seal, 0, a*920, 19, 111, 168, 114, 13)
        box('marker', 'gold', 0, a*917, 108, 113, 127, 23, 1)
        for h in (-804, -320, 320, 804):
            bolt(a*67, h, 80, 6)
    for i in range(spec[key]['count']):
        z = (i-1)*638
        cyl('spindle', rim, -78, z, 63, 14, 156, 'X')
        for a in (-1, 1):
            box('bearing', dark, 62*a, z, 39, 92, 46, 107, 9)
            bolt(62*a, z, 92, 11)
            cyl('end', 'gold', 39*a-5, z, 63, 42, 10, 'X', 16)
        n = 32
        points = []
        for x in (-35, 0, 35):
            for j in range(n):
                angle = tau*(j+(0 if x else .97))/n
                r = 46 if j%2 else 41
                points.append((x/1000, r*cos(angle)/1000, r*sin(angle)/1000))
        faces = [(u+j, u+(j+1)%n, u+n+(j+1)%n, u+n+j)
                 for u in (0,n) for j in range(n)]
        faces.extend([tuple(reversed(range(n))), tuple(range(2*n, 3*n))])
        place(k.mesh(key+'_roller', steel, points, faces, *args(rim)) if False else
              k.mesh(key+'_roller', points, faces, *args(steel)), 0, z, 63)
    for a in (-1, 1):
        z = a*319
        cyl('plunger', steel, 0, z-270, 59, 14, 540, 'Z')
        for side in (-1,1):
            box('saddle', dark, 0, z+side*247, 22, 85, 113, 54, 5)
            cyl('washer', 'gold', 0, z+side*219-8, 59, 38, 16, 'Z', 16)
        points = [(.029*cos(tau*j/10), .029*sin(tau*j/10), .435*(j/80-.5))
                  for j in range(81)]
        place(k.pipe(key+'_spring', points, .006, *args(rim), seg=8, smooth=False), 0, z, 59)

    # Stamped shutter with return beads, split hinges and a sunken grip.
    key = 'slat'
    box('skin', steel, 0, 0, 0, 22, 1600, 360, 7)
    box('press', dark, 0, 0, 18, 23, 1340, 196)
    for a in (-1, 1):
        box('return', steel, 0, 121*a, 19, 37, 1552, 45, 6)
        box('gasket', seal, 0, 164*a, 19, 27, 1588, 26)
        box('flute', steel, 373*a, 0, 21, 34, 499, 138, 6)
        for z in (-36, 0, 36):
            box('rib', dark, 373*a, z, 32, 37, 449, 14)
        box('strap', dark, 717*a, 0, 18, 34, 109, 272, 6)
        cyl('pin', rim, 717*a-67, 0, 34, 11, 134, 'X', 8)
        for h in (-1,1):
            cyl('hinge', steel, 717*a+h*31-25, 0, 34, 15, 50, 'X', 8)
            cyl('rivet', rim, 717*a, 82*h, 32, 12, 6, n=8)
    oval('handle', rim, 0, 0, [(21,36),(21,59),(36,59),(42,51),(42,39),(37,36)], 1.93)
    box('well', seal, 0, 0, 22, 26, 155, 82)
    box('pull', steel, 0, 13, 31, 41, 144, 19, 3)

    key = 'drain'
    box('sump', seal, 0, 0, 0, 6, 2000, 420)
    for side in (-1,1):
        box('angle', dark, 0, side*172, 4, 14, 2000, 72)
        box('rail', steel, 0, side*190, 8, 35, 2000, 40, 4)
        box('flange', steel, side*942, 0, 4, 33.5, 116, 344, 6)
        box('slot', seal, side*942, 0, 33, 35, 34, 149)
        for a in (-1,1):
            bolt(942*side, a*114, 31, 11)
    n = spec[key]['count']
    for j in range(n):
        box('bar', steel, (j-(n-1)/2)*73.5, 0, 12, 34, 36, 343, 4)

    key = 'runner'
    box('pan', dark, 0, 0, 0, 33, 1880, 200, 8)
    box('seal', seal, 0, 0, 29, 39, 1844, 172, 3)
    for side in (-1, 1):
        box('lip', steel, 0, side*89, 23, 74, 1860, 21, 4)
        box('end', steel, side*895, 0, 28, 72, 88, 180, 9)
        for a in (-1,1):
            bolt(side*895, a*44, 69)
    n = spec[key]['count']
    for j in range(n):
        x = (j-(n-1)/2)*282
        box('gland', steel, x, 0, 34, 56, 270, 150, 7)
        box('well', 'lens', x, 0, 49, 60, 242, 137, 5)
        box('diffuser', 'cyan', x, 0, 54, 65, 216, 92, 4)
        for side in (-1,1):
            box('trim', rim, x, 57*side, 51, 70, 224, 13, 3)
            box('baffle', dark, x+122*side, 0, 49, 72, 24, 133, 4)
            bolt(x+122*side, 0, 69, 6)
        for h in (-1,0,1):
            box('guard', 'braid', x+h*57, 0, 64, 71, 5, 116)
    for prefix, objs in groups.items():
        k.adopt(objs)
        print('[report]', prefix, k.extent(objs), k.tris(objs))
        check_quantized(ctx, objs, spec[prefix]['pivot'])
    k.report(ctx.part)


def check_quantized(ctx, objs, pivot):
    """Reject collapsed bevels after rounding corners to the web vertex format."""
    import bpy
    from mathutils import Vector
    graph = bpy.context.evaluated_depsgraph_get()
    graph.update()
    inv = bpy.data.objects[ctx.P['root']].matrix_world.inverted()
    for ob in objs:
        ev = ob.evaluated_get(graph)
        mesh = ev.to_mesh()
        mw = inv @ ev.matrix_world
        pts = [tuple(round(t * 18000) for t in mw @ v.co - Vector(pivot))
               for v in mesh.vertices]
        mesh.calc_loop_triangles()
        for tri in mesh.loop_triangles:
            a, b, c = (pts[i] for i in tri.vertices)
            x, y, z = (p-q for p,q in zip(b,a))
            u, v, w = (p-q for p,q in zip(c,a))
            assert x*v != y*u or z*u != x*w or y*w != z*v, (ob.name, a, b, c)
        ev.to_mesh_clear()
