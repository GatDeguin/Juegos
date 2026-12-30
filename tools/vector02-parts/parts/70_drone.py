"""Interceptor fittings. Local dimensions in mm, increasing depth out of the seat."""
from math import radians, sin, cos, pi

from mathutils import Vector


def build(ctx):
    k, col = ctx.kit, ctx.col()
    spec = ctx.P["parts"][ctx.part]
    batch = []

    def point(x, depth, z):
        return pivot + Vector((x, -depth, z)) * .001

    def solid(name, material, verts, faces, edge=0, steps=1, smooth=False):
        obj = k.mesh(prefix+name, verts, faces, col, k.mat(material), smooth)
        if edge:
            k.bevel(obj, edge*.001, steps)
        batch.append(obj)

    def plate(name, material, outline, back, front, edge=0, steps=1):
        n = len(outline)
        verts = [point(x, d, z) for d in (back, front) for x,z in outline]
        faces = [tuple(reversed(range(n))), tuple(range(n,2*n))]
        for i in range(n):
            j = (i+1)%n
            faces.append((i,j,j+n,i+n))
        solid(name, material, verts, faces, edge, steps)

    def turn(name, material, section, sides=32, x=0, z=0):
        obj = k.lathe(prefix+name, [(d*.001,r*.001) for d,r in section],
                      col, k.mat(material), seg=sides, closed=section[0][1]>0)
        obj.rotation_euler.x = pi/2
        obj.location = point(x,0,z)
        batch.append(obj)

    def polar(angle, r):
        a = radians(angle)
        return r*cos(a), r*sin(a)

    def arc(name, material, centre, sweep, section, sides=5):
        # Sweep the full machined profile, including the end caps of each sector.
        n = len(section)
        verts = []
        for i in range(sides+1):
            angle = centre + sweep*(i/sides-.5)
            for d,r in section:
                x,z = polar(angle,r)
                verts.append(point(x,d,z))
        faces = [tuple(reversed(range(n))), tuple(range(n*sides,n*(sides+1)))]
        for i in range(sides):
            for j in range(n):
                a,b = i*n+j,i*n+(j+1)%n
                faces.append((a,b,b+n,a+n))
        solid(name, material, verts, faces, smooth=True)

    def fastener(x,z,d,r,sides=10):
        turn("retainer", "steel_bare",
             [(d-3,r*.39),(d-3,r),(d+.65,r),(d+1.65,r*.81),
              (d+1.65,r*.49),(d+1.1,r*.39)], sides, x,z)
        turn("socket", "rubber", [(d-2,0),(d-2,r*.49),(d+.6,r*.49),(d+.6,0)],6,x,z)

    def stator(w, depth, h):
        # The case stays open between the eight vanes down to the lacquered windings.
        turn("body","steel_dark",[(0,0),(0,71),(9,81),(17,81),(19,76),
              (29,76),(34,69),(34,0)],24)
        turn("lip","gunmetal",[(13,78),(13,85),(17,w),(27,w),(30,86),(30,78)],24)
        turn("coil","gold",[(30,45),(30,72),(39,72),(44,65),(44,48),(41,45)],24)
        for r in (52,60):
            turn("winding","gold",[(42,r-3),(42,r+3),(45,r+3),
                 (47,r+1),(47,r-1),(45,r-3)],24)
        turn("bearing","gunmetal",[(31,0),(31,43),(51,43),(63,34),(63,0)],24)
        turn("bezel","steel_bare",[(60,20),(60,33),(66,33),(70,29),(70,20)],20)
        turn("seal","rubber",[(62,0),(62,22),(72,22),(72,0)],20)
        turn("pilot","warm",[(70,0),(70,17),(74,17),(depth,12),(depth,0)],16)
        for i in range(8):
            a = i*45
            arc("shroud","paint_dark",a,34,[(26,74),(26,83),(41,83),
                (50,76),(50,69),(47,66),(38,68)],3)
            arc("vane","steel_bare" if i%2==0 else "gunmetal",a,15,
                [(40,39),(40,73),(49,78),(54,75),(62,43),(60,38)],2)
            if i%2==0:
                fastener(*polar(a,72),54,6,8)

    def gimbal(w, depth, h):
        # At the narrowest bore, 125*cos(pi/16/2) leaves 124.39 mm clear.
        turn("carrier","steel_dark",[(0,125),(0,153),(15,164),(25,164),
             (32,158),(32,130),(28,125)])
        turn("guide","steel_bare",[(24,125),(24,134),(42,134),(45,131),
             (45,128),(42,125)])
        turn("dust_seal","rubber",[(29,133),(29,159),(37,159),(40,156),
             (40,135),(38,133)],48)
        turn("outer_track","steel_bare",[(19,161),(19,166),(22,w),(29,w),
             (32,166),(32,160)],48)
        for i in range(4):
            a = i*90
            # Break the circular silhouette at the four trunnions.
            seat = depth-1.65
            arc("stop","gunmetal",a,19 if i%2 else 23,
                [(27,133),(27,165),(31,w),(47,w),(seat,161),
                 (seat,138),(50,132),(43,132)],4)
            fastener(*polar(a,150),seat,8,12)
            for sign in (-1,1):
                arc("shoe","steel_bare" if i%2 else "gunmetal",a+sign*28.5,30,
                    [(35,139),(35,158),(39,164),(45,164),(49,160),
                     (49,144),(45,139)],5)
                fastener(*polar(a+sign*19,152),49,6,10)
            arc("signal","red",a+45,63,
                [(38,134),(38,140),(45,140),(47,138),(47,134)],9)
            for j in (-1,0,1):
                d = 50.5 if j else 44
                arc("index","paint_dark",a+45+j*4,1.6,
                    [(d-6,146),(d-6,157),(d,157),(d,146)],1)

    def spine(w, depth, h):
        def outline(side):
            return side + [(x,-z) for x,z in reversed(side)]

        plate("foundation","steel_dark",outline([(-w,46),(-149,h),(124,h),
              (w,47)]),0,27,5,2)
        plate("seal","rubber",outline([(-188,43),(-147,85),(122,85),(189,43)]),
              23,32,2)
        plate("radiator","gunmetal",outline([(-184,40),(-145,81),(-14,81),
              (-38,39)]),30,39,3,2)
        plate("well","rubber",outline([(-171,31),(-142,63),(-39,63),(-51,31)]),
              37,41,1.4)
        for i in range(-4,5):
            z = 13*i
            a,b = -165+max(0,abs(i)-2)*13,-57+abs(i)*3
            plate("fin","steel_bare" if abs(i)==4 else "gunmetal",
                  [(a,z-3.6),(a+6,z+3.6),(b,z+3.6),(b-4,z-3.6)],
                  40,depth-abs(i),1.5,2)
        plate("hatch","paint_dark",outline([(-32,38),(-8,81),(120,81),
              (183,41)]),30,48,6,3)
        plate("inlay","pearl",[(72,74),(92,74),(78,11),(78,-11),
              (92,-74),(72,-74),(58,-11),(58,11)],46,49.5,1.35)
        plate("lamp_rim","steel_dark",outline([(100,16),(110,26),(144,26),
              (154,16)]),46,52,2.2,2)
        plate("marker","warm",outline([(113,13),(118,18),(132,18),(138,13)]),
              50,depth,1.5)
        for side in (-1,1):
            for x,z,d in ((-135,72,39),(8,62,48),(111,62,48),(162,29,48)):
                fastener(x,side*z,d,6,10)
            plate("lock","gunmetal",[(x,side*z) for x,z in
                  [(-15,19),(-15,30),(20,30),(28,19)]],46,51,1.6)
            plate("bail","steel_bare",[(x,side*z) for x,z in
                  [(-8,22),(-8,27),(13,27),(17,22)]],50,52.5,.8)

    total = 0
    for item in spec["items"]:
        pivot = Vector(item["pivot"])
        prefix = item["prefix"]+"_"
        width, depth, height = (s*1000 for s in item["size"])
        {"stator":stator, "gimbal":gimbal, "spine":spine}[item["id"]](width/2,depth,height/2)
        module = k.join(batch, prefix+"assembly")
        k.adopt(module)
        batch.clear()
        mesh = module.data
        mesh.calc_loop_triangles()
        grid = [Vector(tuple(round(c*60000) for c in v.co-pivot)) for v in mesh.vertices]
        for tri in mesh.loop_triangles:
            a,b,c = (grid[i] for i in tri.vertices)
            assert (b-a).cross(c-a).length_squared, (prefix, tri.index, a,b,c)
        count = len(mesh.loop_triangles)
        total += count
        bounds = k.extent([module])
        print("[part]",prefix,count,"tris",bounds)
        for axis in range(3):
            centre = spec["origin"][axis] + item["at"][axis]
            half = item["size"][axis]/2
            assert abs(bounds["min"][axis] - (centre-half)) < k.tolerance()
            assert abs(bounds["max"][axis] - (centre+half)) < k.tolerance()
        if item["id"]=="stator":
            assert count<=3300, count
    k.report(ctx.part)
    assert total<=14000, total
