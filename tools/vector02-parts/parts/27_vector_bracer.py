"""Vector's forearm. Depth in mm from the wrist, azimuth from the back of the hand."""
from collections import Counter
from math import cos, sin, radians

from mathutils import Vector


def build(ctx):
    k, col = ctx.kit, ctx.col()
    item, = ctx.P["parts"][ctx.part]["items"]
    prefix = item["prefix"] + "_"
    stations = [(-1000*z, 1000*x, 1000*y) for z, x, y in item["stations_z_rx_ry"]]
    parts = []

    def surface(a, depth, lift):
        # Every seal and plate follows the same oval cross sections as the sleeve.
        for (d0, x0, y0), (d1, x1, y1) in zip(stations, stations[1:]):
            if d0 <= depth <= d1:
                t = (depth-d0)/(d1-d0)
                x = x0 + (x1-x0)*t + lift
                y = y0 + (y1-y0)*t + lift
                return Vector((x*sin(radians(a)), -y*cos(radians(a)), -depth)) * .001
        raise ValueError(depth)

    def finish(obj, colors):
        keys = list(dict.fromkeys(colors))
        for key in keys:
            obj.data.materials.append(k.mat(key))
        assert len(colors) == len(obj.data.polygons)
        for poly, key in zip(obj.data.polygons, colors):
            poly.material_index = keys.index(key)
        parts.append(obj)

    def liner():
        # Soft compression ribs, wrist ferrule and stretch fabric share one skin.
        # Each material runs from the given station to the next one.
        rows = [(-5,0,"rubber"), (-2,1,"rubber"), (0,1,"steel_dark"),
                (1,0,"rubber"), (2,1.2,"rubber"), (3.5,1.2,"steel_dark"),
                (4.5,0,"rubber"), (6,2,"gunmetal"), (7,3,"steel_bare"),
                (7.8,3,"gunmetal"), (14,3,"steel_dark"), (15.6,2,"rubber"),
                (17,0,"rubber"), (18,0,"rubber"), (45,0,"rubber"), (72,0,"rubber"),
                (119,0,"steel_dark"), (155,0,"paint_dark"), (217,0,"rubber"),
                (233,0,"steel_dark"), (235,1.5,"gunmetal"), (240,1.5,"rubber"),
                (243,0,"rubber"), (247,0,"rubber")]
        for i in range(5):
            d = 249+10*i
            rows.extend([(d,1.6,"paint_dark"), (d+4,1.4,"rubber"), (d+7,-.4,"rubber")])
        rows.append((302,0,"rubber"))
        n = 24
        verts, faces, colors = [], [], []
        for i, (depth, rise, material) in enumerate(rows):
            for j in range(n):
                angle = j*360/n
                fold = 1.5*sin(radians(2*angle+depth*4)) if 247 < depth < 302 else 0
                verts.append(surface(angle, depth+fold, rise))
                if i:
                    v = (i-1)*n + j
                    w = (i-1)*n + (j+1)%n
                    faces.append((v, w, w+n, v+n))
                    seam = 248 < depth < 302 and j in (5,17) and material == "rubber"
                    colors.append("braid" if seam else rows[i-1][2])
        faces.extend((tuple(range(n)), tuple(range(len(verts)-n,len(verts)))))
        finish(k.mesh(prefix+"liner", verts, faces, col, smooth=True),
               colors + ["rubber", "rubber"])

    def grille(vertices, faces, colors, quad, count):
        # Sink the louvres into a single bay between adjacent ribs.
        # Shared edges retain the exact contour of the surrounding ceramic.
        p, q, r, s = [vertices[i] for i in quad]
        normal = (q-p).cross(p-s).normalized()
        def inside(outside, u, v, w, h, recess, key):
            ring = []
            for x, y in ((u,v),(w,v),(w,h),(u,h)):
                ring.append(len(vertices))
                vertices.append(p.lerp(q,x).lerp(s.lerp(r,x),y) - normal*(recess*.001))
            for j in range(4):
                m = (j+1)%4
                faces.append((outside[j], outside[m], ring[m], ring[j]))
                colors.append(key)
            return ring

        # Split the frame all the way to each vane, without T-junctions.
        margin = []
        step = .84/count
        for i in range(count+1):
            v = .08 + i*step
            margin.append((len(vertices),len(vertices)+1))
            for u in (.07,.93):
                vertices.append(p.lerp(q,u).lerp(s.lerp(r,u),v))
        a,b,c,d = quad
        faces.extend([(a,b,margin[0][1],margin[0][0]), (d,c,margin[-1][1],margin[-1][0]),
                      (a,d,margin[-1][0]), (b,c,margin[-1][1])])
        colors.extend(["pearl"]*4)
        for index in range(count):
            start = .08 + index*step
            l0,r0 = margin[index]
            l1,r1 = margin[index+1]
            faces.extend([(a,l0,l1), (b,r0,r1)])
            colors.extend(["pearl"]*2)
            panel = (l0,r0,r1,l1)
            rim = inside(panel,.10,start+.13*step,.90,start+.89*step,0,"pearl")
            lip = inside(rim,.14,start+.19*step,.86,start+.78*step,.55,"gunmetal")
            floor = inside(lip,.17,start+.26*step,.83,start+.67*step,2.2,"steel_dark")
            faces.append(tuple(floor))
            colors.append("rubber")

    def shell(name, angles, profile, slots=(), edge="steel_dark"):
        # Closed radial extrusion. The first and last columns form return
        # bevels, the last edge of each section is embedded in the liner.
        verts, faces, colors = [], [], []
        for j, a in enumerate(angles):
            rows = profile(a, j == 0 or j == len(angles)-1)
            n = len(rows)
            for i, (d, h, mat) in enumerate(rows):
                verts.append(surface(a,d,h))
                if j == len(angles)-1:
                    continue
                x = j*n+i
                y = j*n+(i+1)%n
                faces.append((x,x+n,y+n,y))
                colors.append(mat)
        faces.extend((tuple(range(n)), tuple(range(len(verts)-n,len(verts)))))
        colors.extend((edge,edge))
        for column,row,count in sorted(slots,reverse=True):
            faces_at = n * column + row
            colors.pop(faces_at)
            grille(verts,faces,colors,faces.pop(faces_at),count)
        finish(k.mesh(prefix+name, verts, faces, col, smooth=True),colors)

    def stud(a,d,lift,r=2.3,large=False):
        point = surface(a,d,lift)
        tangent = surface(a+.1,d,lift)-surface(a-.1,d,lift)
        up = surface(a,d-1,lift)-surface(a,d+1,lift)
        normal = tangent.cross(up).normalized()
        if large:
            steps = [(-8,0,None),(-8,r,"rubber"),(-.4,r,"steel_dark"),
                     (.5,r-.9,"gunmetal"),(.5,r-2,"steel_bare"),(-.4,r-2.3,"rubber"),
                     (-.4,r-3,"steel_dark"),(.4,r-3.7,"gunmetal"),(.4,2.2,"steel_dark"),
                     (-.7,0,"rubber")]
        else:
            steps = [(-4,0,None),(-4,r,"rubber"),(.4,r,"steel_dark"),
                     (.7,r*.8,"steel_bare"),(.7,r*.42,"gunmetal"),(.15,0,"rubber")]
        n = 16 if large else 6
        obj = k.lathe(prefix+"pin", [(z*.001,rad*.001) for z,rad,_ in steps], col, seg=n)
        obj.location = point
        obj.rotation_euler = normal.to_track_quat("Z","Y").to_euler()
        finish(obj, [key for _,_,key in steps[1:] for _ in range(n)])

    def clasp(a, span):
        # Shallow enamelled latch, bright steel trim and narrow light pipe.
        def sections(angle,end):
            chamfer = 1.7 if end else 0
            return [(4+chamfer,1,"steel_dark"),(4+chamfer,4.2,"steel_bare"),
                    (5.4+chamfer,5.6,"gunmetal"),(8+chamfer*.5,5.6,"lens"),
                    (9+chamfer*.4,5.2,"cyan" if -.64*span < angle-a < .54*span else "lens"),
                    (11.4-chamfer*.4,5.2,"lens"),(12.4-chamfer*.5,5.6,"gunmetal"),
                    (15.2-chamfer,5.6,"steel_bare"),(16.6-chamfer,4.2,"steel_dark"),
                    (16.6-chamfer,1,"rubber")]
        shell("latch",[a+i*span for i in (-1,-.85,-.6,-.3,0,.3,.6,.85,1)],sections)

    def wrist(a,b,rising):
        # A diagonal changes direction across the split shell. The paint
        # boundary shares the actual armour vertices all the way around.
        def profile(angle,end):
            u = (angle-a)/(b-a)
            cut = max(0,1-6*min(u,1-u))
            top = 17.8+4*cut
            v = u if rising else 1-u
            center = 38 + 33*v + 4*max(0,1-abs(v-.6)*5)
            tail = 116-10*cut-8*max(0,1-abs(u-.3)*10)
            rise = 6.3-1.8*abs(2*u-1) - (1.3 if end else 0)
            return [(top,-1,"rubber"),(top,2,"steel_dark"),(top+.9,rise-1.3,"pearl"),
                    (top+2.3,rise,"pearl"),(center-12,rise+1.1,"carmine"),
                    (center+5,rise+2.2,"carmine"),(center+14,rise+.1,"oxblood"),
                    (center+15.6,rise,"pearl"),(tail-4,rise-.85,"pearl"),
                    (tail-2,rise-1.2,"steel_bare"),(tail,2,"gunmetal"),
                    (tail,-1,"rubber")]
        columns = [a+(b-a)*j for j in (0,.022,.12,.217,.30,.38,.62,.70,.783,.90,.978,1)]
        vents = [(5,7,3),(7 if rising else 3,3,2)] if b-a>60 else []
        shell("shield",columns,profile,vents)
        for t in (.12,.9):
            stud(a+(b-a)*t,26,5.52)
            stud(a+(b-a)*t,99,4.25)

    def elbow(a,b,base):
        # The forearm shell clears a recessed webbing channel on each side.
        def plate(angle,end):
            u = (angle-a)/(b-a)
            corner = max(0,1-4*min(u,1-u))
            top = 119-10*max(0,1-6*min(u,1-u))-8*max(0,1-abs(u-.3)*10)
            tail = 232-20*corner-8*max(0,1-abs(u-.68)*10)
            h = 5.6-1.7*corner-(1.6 if end else 0)
            return [(top,-1,"rubber"),(top,2,"steel_dark"),(top+2,h,"pearl"),
                    (top+22,h,"pearl"),(top+24,h-1.2,"steel_dark"),
                    (top+26,h-1.2,"steel_bare"),(top+27,h-.2,base),
                    (tail-14,h+.2,base),(tail-12,h,"carmine"),(tail-6,h,"oxblood"),
                    (tail-4,h-.8,"steel_dark"),(tail,1,"rubber"),(tail,-1,"rubber")]
        span = b-a
        shell("vambrace",[a+span*t for t in (0,.022,.12,.217,.30,.42,.55,.68,.78,.90,.978,1)],plate)
        for u in (.12,.90):
            stud(a+span*u,125,5.1,2.8)

    def backplate():
        # Splice the long dorsal shell with a sunken release key flanked
        # by raised steel shoulders. The split red enamel faces the wearer.
        def catch(angle,end):
            shift = 6*max(0,(abs(angle)-9)/8)
            height = 8 if end else 9
            key = "carmine" if -6 <= angle < 6 else "steel_dark"
            return [(151+shift,3,"steel_dark"),(151+shift,6,"gunmetal"),
                    (154+shift,height,"steel_dark"),(163+shift,height,"gunmetal"),
                    (165+shift,7.9,key),(195-shift,7.9,"steel_dark"),
                    (197-shift,height,"gunmetal"),(205-shift,height,"steel_bare"),
                    (208-shift,6,"steel_dark"),(208-shift,3,"rubber")]
        shell("release",[-17,-15,-9,-6,0,6,9,15,17],catch)
        for d in (158,201):
            stud(0,d,9,2.4)

        def rail(angle,end):
            x = abs(angle)
            step = 6*max(0,(x-76)/10)
            top = 147+step+(3 if end else 0)
            bottom = 202-step-(4 if end else 0)
            h = 6.1 if end else 7.5
            return [(top,2,"steel_dark"),(top,5.9,"gunmetal"),
                    (top+2,h,"pearl"),(top+9,h,"steel_bare"),
                    (top+11,h-.55,"steel_dark"),(bottom-8,h-.55,"gunmetal"),
                    (bottom-6,h,"pearl"),(bottom-2,h,"gunmetal"),
                    (bottom,5,"steel_dark"),(bottom,2,"rubber")]
        for s in (-1,1):
            shell("rail",[s*a for a in (61,63,69,76,83,85)],rail)
            shell("rail",[s*a for a in (121,123,129,136,143,145)],
                  lambda a,edge: rail(abs(a)-60,edge))

    liner()
    for angle in (0,180,90,-90):
        clasp(angle,35 if angle%180==0 else 29)
    for a,b,up,base in [(-51,51,True,"pearl"), (53,153,False,"gunmetal"),
                        (155,205,True,"paint_dark"), (-153,-53,False,"gunmetal")]:
        wrist(a,b,up)
        elbow(a,b,base)
    for sign in (-1,1):
        stud(sign*104,165,6,10,True)
    backplate()
    module = k.join(parts,prefix+"assembly")
    module.location = item["pivot"]
    k.adopt(module)
    mesh = module.data
    mesh.calc_loop_triangles()
    edges = Counter(edge for tri in mesh.loop_triangles for edge in tri.edge_keys)
    assert set(edges.values()) == {2}, Counter(edges.values())
    coords = [Vector(tuple(round(x*60000) for x in v.co)) for v in mesh.vertices]
    for tri in mesh.loop_triangles:
        p,q,r = (coords[i] for i in tri.vertices)
        normal = (q-p).cross(r-p)
        assert normal.length_squared, (prefix,tri.index,p,q,r)
        assert normal.dot(tri.normal) > 0, (prefix,tri.index,p,q,r,tri.normal)
    assert k.report(ctx.part)["tris"] <= 8200
