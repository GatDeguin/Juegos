"""Rail hardware. Local elevations are in millimetres with depth toward the viewer."""
from math import pi, cos, sin, hypot, atan2


def build(ctx):
    k, col = ctx.kit, ctx.col()
    items = {i["id"]: i for i in ctx.P["parts"][ctx.part]["items"]}
    group = {key: [] for key in items}
    mats = {}
    dark, steel, rim, brass = 'paint_dark', 'steel_dark', 'steel_bare', 'gold'

    def args(material):
        if material not in mats:
            mats[material] = k.mat(material)
        return col, mats[material]

    def put(o, x, z, d, bevel=0, rotation=(0, 0, 0)):
        px, py, pz = items[key]["pivot"]
        o.location = px+x*.001, py-d*.001, pz+z*.001
        o.rotation_euler = rotation
        if bevel:
            k.bevel(o, bevel*.001, 1)
        group[key].append(o)

    def plate(name, m, x, z, d, w, h, depth, bevel=0, angle=0, pitch=0):
        box = k.box(key+'_'+name, (w*.001, depth*.001, h*.001), *args(m))
        put(box, x, z, d, bevel, (pitch, -angle, 0))

    def arm(name, m, a, b, d, width, depth, bevel=0):
        x, z = a
        u, v = b
        plate(name, m, (x+u)/2, (z+v)/2, d, hypot(u-x, v-z), width, depth,
              bevel, atan2(v-z, u-x))

    def turned(name, m, x, z, path, n=20, closed=False, across=0, roll=0):
        o = k.lathe(key+'_'+name, [(d*.001, r*.001) for d, r in path],
                    *args(m), seg=n, closed=closed)
        put(o, x, z, across, rotation=(0, pi/2, 0) if across else (pi/2, -roll, 0))

    def disc(m, x, z, d, f, r, n=16):
        turned('boss', m, x, z, [(d, 0), (d, r), (f, r), (f, 0)], n)

    def band(m, x, z, d, f, low, high, n=20):
        turned('rim', m, x, z, [(d, low), (d, high), (f, high), (f, low)], n, True)

    key = "truss"
    plate('top', dark, 0, 572, 133, 2800, 122, 266, 10)
    plate('cap', steel, 0, 619, 156, 2800, 42, 312, 7)
    plate('lip', brass, 0, 526, 155, 2796, 19, 286, 4)
    plate('post', dark, -1314, -38, 133, 142, 1204, 266, 13)
    plate('foot', steel, -1319, -597, 160, 162, 86, 320, 8)
    plate('shoe', brass, -1314, -530, 148, 154, 55, 296, 6)
    # Both quarter-ellipses spring from the wall and land on the top flange.
    def arc(s, t):
        return -1300 + 2590*s*sin(t), 560 - 1080*s*cos(t)

    def flange(s, thickness, d, front, mat):
        verts, faces = [], []
        for step in range(23):
            a = pi*step/44
            for scale, depth in ((s-thickness, d), (s+thickness, d),
                                 (s+thickness, front), (s-thickness, front)):
                x, z = arc(scale, a)
                verts.append((.001*x, -.001*depth, .001*z))
            if step:
                for i in range(4):
                    j, base = (i+1)%4, 4*step
                    faces.append((base+i-4, base+j-4, base+j, base+i))
        faces += [(0, 1, 2, 3), (88, 89, 90, 91)]
        put(k.mesh(key+'_arch', verts, faces, *args(mat), smooth=True), 0, 0, 0)

    for s, t in [(1, .038), (.69, .023)]:
        flange(s, t, 32, 251, steel)
        flange(s, t*.4, 247, 275, brass)
    for j in range(items[key]['count']):
        a = .145 + .24*j
        b = a+.20
        l, r = arc(.69, a), arc(1, b)
        arm('rib', dark, l, r, 132, 65, 198, 8)
        arm('web', brass, l, r, 234, 21, 19)
        for p in (l, r):
            disc(steel, *p, 222, 281, 48, 10)
            disc(rim, *p, 277, 309, 26, 6)
    arm('tie', brass, (-1300, -84), (645, 571), 130, 50, 123, 8)
    for x, z in ((-1301, -80), (-1301, 544), (635, 559), (1276, 559)):
        plate('gusset', steel, x, z, 263, 174, 136, 58, 10)
        for u in [-50, 50]:
            disc(brass, x+u, z, 284, 311, 24, 8)

    key = 'hoist'
    plate('web', steel, 0, 439, 95, 2398, 280, 132, 10)
    for z in [300, 574]:
        plate('flange', dark, 0, z, 178, 2400, 52, 356, 7)
    plate('stripe', brass, 0, 574, 356, 2368, 18, 5)
    for a in [-1, 1]:
        x = a*733
        disc('rubber', x, 436, 155, 347, 120, 20)
        disc(rim, x, 436, 337, 399, 107)
        band(dark, x, 436, 392, 414, 64, 93, 16)
        arm('hanger', brass, (x, 436), (496*a, 12), 428, 136, 90, 14)
        disc(steel, x, 436, 384, 488, 59, 12)
        disc(rim, x, 436, 484, 519, 36, 6)
        plate('bracket', brass, a*497, 35, 458, 115, 297, 360, 23)
        plate('rib', steel, a*497, 51, 638, 59, 189, 24, 8)
        for z in (-22, 122):
            disc(rim, a*497, z, 647, 677, 20, 6)
        plate('shoe', brass, a*1122, 388, 240, 102, 138, 175, 13)
        disc(steel, a*1122, 411, 316, 358, 31, 6)
    def drum(m, a, b, r, n=16):
        turned('spool', m, 0, 3, [(a, 0), (a, r), (b, r), (b, 0)], n, across=511)
    drum(steel, -618, 618, 117)
    drum('braid', -412, 412, 154)
    for j in range(12):
        x = (j-5.5)*66
        turned('winding', rim if j%4==0 else steel, 0, 3,
               [(x-26, 149), (x-18, 169), (x+18, 169), (x+26, 149)], 14, True, 511)
    for a in [-1, 1]:
        drum(brass, a*390, a*443, 209, 20)
        arm('rope', 'braid', (311*a, -45), (104*a, -472), 630, 36, 42, 5)
        arm('sling', brass, (111*a, -423), (56*a, -574), 658, 41, 30)
    disc(steel, 0, -454, 578, 669, 121, 20)
    band(brass, 0, -454, 659, 694, 69, 111)
    disc(rim, 0, -454, 663, 720, 47, 8)
    plate('stop', dark, 0, -573, 630, 146, 54, 96, 8)

    key = 'vent'
    def housing(m, w, h, d, f):
        u, v, r = w/2, h/2, 124
        loop = [(-u, v-r), (r-u, v), (u-r, v), (u, v-r),
                (u, r-v), (u-r, -v), (r-u, -v), (-u, r-v)]
        verts = [(x*.001, -y*.001, z*.001) for y in (d, f) for x, z in loop]
        faces = [tuple(range(8)), tuple(range(8, 16))]
        faces += [(j, (j+1)%8, (j+1)%8+8, j+8) for j in range(8)]
        put(k.mesh('vent_case', verts, faces, *args(m)), 0, 0, 0, 10)
    housing('rubber', 2180, 831, 0, 122)
    housing('pearl', 2200, 860, 104, 177)
    housing('blue', 2100, 766, 165, 199)
    for sign in [-1, 1]:
        x = sign*641
        disc('rubber', x, 0, 198, 213, 342, 28)
        band('pearl', x, 0, 193, 312, 310, 347, 28)
        band(steel, x, 0, 295, 320, 303, 326, 28)
        for j in range(6):
            a = j*pi/3 + .27
            plate('foil', steel, x+174*cos(a), 174*sin(a), 255,
                  224, 116, 20, 7, a, .52)
        disc(steel, x, 0, 207, 285, 96, 16)
        disc('pearl', x, 0, 284, 305, 71)
        disc(rim, x, 0, 301, 318, 32, 8)
        for z in [-316, 316]:
            disc(rim, x+sign*283, z, 193, 224, 19, 6)
    plate('intake', 'rubber', 0, 0, 200, 513, 655, 55, 14)
    for j in range(9):
        plate('vane', steel, 0, -258+j*58, 251, 464, 20, 94, angle=0, pitch=.29)
    for i in [-1, 0, 1]:
        plate('led', 'cyan' if i<1 else brass, 94*i, 283, 229, 66, 24, 15, 5)

    key = 'doglock'
    def octagon(mat, d, f, a, b):
        turned('yoke', mat, 0, 0, [(d, a), (d, b), (f, b), (f, a)], 8, True,
               roll=pi/8)
    octagon(dark, 0, 132, 543, 730/cos(pi/8))
    octagon(steel, 129, 146, 654, 766)
    octagon(brass, 143, 154, 681, 701)
    for j in range(items[key]['count']):
        a = j*pi/3
        def radial(name, m, r, d, length, width, depth, bevel=0):
            plate(name, m, r*cos(a), r*sin(a), d, length, width, depth, bevel, a)
        radial('ram', rim, 381, 113, 504, 86, 101, 8)
        radial('piston', dark, 562, 152, 251, 175, 140, 18)
        radial('catch', brass, 502, 183, 57, 188, 115, 9)
        radial('shoe', steel, 631, 214, 93, 136, 66, 9)
        radial('stem', steel, 268, 281, 298, 66, 62, 8)
        disc(rim, 631*cos(a), 631*sin(a), 241, 261, 32, 6)
        disc(brass, 382*cos(a), 382*sin(a), 299, 363, 32, 8)
    disc(dark, 0, 0, 0, 286, 207, 24)
    band(brass, 0, 0, 271, 330, 147, 195, 24)
    disc('gunmetal', 0, 0, 282, 341, 139, 16)
    disc(rim, 0, 0, 335, 380, 86, 6)
    turned('wheel', rim, 0, 0, [(251, 359), (251, 412), (273, 431),
        (329, 431), (347, 408), (347, 359), (325, 340), (272, 340)], 36, True)
    band(brass, 0, 0, 339, 351, 364, 406, 36)

    for prefix, objs in group.items():
        k.adopt(objs)
        print('[report]', prefix, k.extent(objs), k.tris(objs))
    k.report(ctx.part)
