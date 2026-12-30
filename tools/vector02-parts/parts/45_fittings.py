"""Folded fittings carried by the breakable furniture. Detail units are mm."""
from math import pi, cos, sin


def build(ctx):
    k, col = ctx.kit, ctx.col()
    spec = {item['prefix']: item for item in ctx.P['parts'][ctx.part]['items']}
    groups = {key: [] for key in spec}
    black, iron, rim, steel = 'rubber', 'gunmetal', 'steel_bare', 'steel_dark'
    mats = {}

    def args(mat):
        if mat not in mats:
            mats[mat] = k.mat(mat)
        return col, mats[mat]

    def place(ob, x, z, d, bevel=0):
        u, v, w = spec[key]['pivot']
        ob.location = (u+x/1000, v-d/1000, w+z/1000)
        if bevel:
            k.bevel(ob, bevel/1000, 1)
        groups[key].append(ob)

    def rect(name, mat, x, z, w, h, a, b, bevel=0):
        place(k.box(key+'_'+name, (w/1000, (b-a)/1000, h/1000), *args(mat)),
              x, z, (a+b)/2, bevel)

    def plate(name, mat, width, height, a, b, r, n=1):
        verts = []
        for d, inset in [(a,0), (b-1,0), (b,1.3)]:
            for i, (u,v) in enumerate(((1,1), (-1,1), (-1,-1), (1,-1))):
                for j in range(n+1):
                    theta = (i+j/n)*pi/2
                    x = u*(width/2-r) + (r-inset)*cos(theta)
                    z = v*(height/2-r) + (r-inset)*sin(theta)
                    verts.append((x/1000, -d/1000, z/1000))
        m = len(verts)//3
        faces = [tuple(reversed(range(m))), tuple(range(m*2,m*3))]
        for t in (0,m):
            for i in range(m):
                j = (i+1)%m
                faces.append((t+i,t+j,t+j+m,t+i+m))
        place(k.mesh(key+'_'+name, verts, faces, *args(mat)), 0, 0, 0)

    def pin(mat, x, z, r, a, b, n=10):
        place(k.cyl(key+'_pin',r/1000,(b-a)/1000,*args(mat),seg=n,axis='Y'),x,z,b)

    def shaft(mat, x, z, r, d, length):
        place(k.cyl(key+'_shaft',r/1000,length/1000,*args(mat),seg=12,axis='X'),x,z,d)

    def washer(mat, x, z, r, R, a, b, n):
        ob = k.ring(key+'_rim',a/1000,b/1000,r/1000,R/1000,*args(mat),seg=n)
        ob.rotation_euler.x = pi/2
        place(ob,x,z,0)

    key = 'lifter'
    plate('gasket',black,368,85,0,4,15,3)
    plate('tray',steel,364,81,3,9,14,3)
    plate('liner',black,300,66,8,10,13,3)
    # The bent steel bar folds down around two shoulder bolts.
    path = [(-131,16),(-118,16),(-110,13),(-104,-11),(-98,-17),
            (98,-17),(104,-11),(110,13),(118,16),(131,16)]
    place(k.pipe('lifter_arch',[(x/1000,0,z/1000) for x,z in path],.0055,
                 *args(rim),seg=8,smooth=False),0,0,16)
    shaft(black,-87,-17,9,16,174)
    for s in (-1,1):
        rect('hinge',iron,135*s,16,23,24,8,24,3)
        pin(rim,135*s,16,6,22,25,6)
        shaft('gold',s*83-3,-17,9,16,6)
        for h in (-20,20):
            pin(black,s*165,h,7,8,11)
            pin(rim,s*165,h,5,10,13,6)
            pin(steel,s*165,h,2.7,12,13.7,6)

    key = 'splice'
    plate('shoe',black,374,66,0,5,12)
    plate('leaf',steel,371,63,4,12,12)
    for z in (-15,0,15):
        rect('rib',rim,0,z,162 if z else 182,10,11,19,3)
    for x in (-157,-110,110,157):
        washer(iron,x,0,12,21,10,21,12)
        pin(rim,x,0,14,11,17,10)
        pin(steel,x,0,10,16,22.4,6)
        pin(black,x,0,5,22,23,6)
    for s in (-1,1):
        rect('tab','gold',s*133.5,0,5,36,10,15,1)

    key = 'latch'
    plate('foot',black,154,87,0,4,11)
    plate('shoe',iron,150,83,3,9,10)
    for s in (-1,1):
        rect('ear','blue',s*49,1,14,71,8,24,3)
        rect('land',steel,s*34,-4,13,57,8,20,3)
        for h in (-23,23):
            pin(rim,s*64,h,6.4,8,14)
            pin(iron,s*64,h,3,13,15,6)
        shaft(rim,59*s-5,16,8,17,10)
    shaft(steel,-59,16,6,17,118)
    rect('paddle',rim,0,-2,66,49,15,24,4)
    rect('inset',black,0,-3,46,23,23,25,0.7)
    for y in (-8,0):
        rect('grip','braid',0,y,42,4,24,26,.7)
    rect('hook','gold',0,-27,59,12,9,23,3)

    key = 'valve'
    plate('flange',black,250,87,0,5,14)
    plate('plate',iron,245,82,4,11,13)
    for s in (-1,1):
        x = s*55
        washer(steel,x,0,22,36,10,24,16)
        washer(rim,x,0,21,31,23,32,16)
        pin(black,x,0,23,10,14,16)
        pin('gold',x,0,7,13,26,10)
        for z in (-22,22):
            pin(rim,105*s,z,7,10,14,8)
            pin(iron,105*s,z,4,13,15,6)
    rect('socket',black,0,12,22,26,10,16,2)
    rect('led','cyan',0,15,11,5,15,18,1)
    rect('notch',steel,0,-13,13,6,10,14,1)

    import bpy
    from mathutils import Vector
    for name, objs in groups.items():
        k.adopt(objs)
        print('[report]', name, k.extent(objs), k.tris(objs))
        graph = bpy.context.evaluated_depsgraph_get()
        graph.update()
        inv = bpy.data.objects[ctx.P['root']].matrix_world.inverted()
        for obj in objs:
            ev = obj.evaluated_get(graph)
            mesh = ev.to_mesh()
            mw = inv @ ev.matrix_world
            pts = [Vector(tuple(round(t*18000) for t in mw@v.co - Vector(spec[name]['pivot'])))
                   for v in mesh.vertices]
            mesh.calc_loop_triangles()
            for tri in mesh.loop_triangles:
                a,b,c = (pts[i] for i in tri.vertices)
                assert (b-a).cross(c-a).length_squared, obj.name
            ev.to_mesh_clear()
    k.report(ctx.part)
