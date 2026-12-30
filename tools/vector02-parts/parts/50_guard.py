"""Escort armour. Drawings in mm, positive depth faces the viewer."""
from math import cos, sin, radians, pi
from mathutils import Vector


def build(ctx):
    k, col = ctx.kit, ctx.col()
    spec = k.P["parts"][ctx.part]
    batch = []

    def xyz(x, d, z):
        return (pivot.x + x*.001, pivot.y - d*.001, pivot.z + z*.001)

    def plate(label, mat, path, back, face, edge=0, steps=1, side=1, rake=0):
        # Rake follows the curved carrier. Each cap stays planar.
        vs = [xyz(side*x, d - x*rake, z) for d in (back, face) for x,z in path]
        n = len(path)
        fs = [tuple(range(n)), tuple(reversed(range(n, 2*n)))]
        for i in range(n):
            j = (i+1) % n
            fs.append((i, j, j+n, i+n))
        ob = k.mesh(prefix+label, vs, fs, col, k.mat(mat))
        if edge:
            k.bevel(ob, edge*.001, steps)
        batch.append(ob)

    def bar(label, mat, x, z, w, h, back, face, edge=0, angle=0):
        a = radians(angle)
        plate(label, mat, [(x+u*cos(a)-v*sin(a), z+u*sin(a)+v*cos(a))
                           for u,v in [(-w/2,-h/2),(w/2,-h/2),(w/2,h/2),(-w/2,h/2)]],
              back, face, edge)

    def turn(label, mat, profile, x=0, z=0, n=24, shaft=False):
        ob = k.lathe(prefix+label, [(d*.001, r*.001) for d,r in profile],
                     col, k.mat(mat), seg=n, closed=profile[0][1] > 0)
        if shaft:
            ob.location = xyz(0, x, z)
        else:
            ob.rotation_euler.x = pi/2
            ob.location = xyz(x, 0, z)
        batch.append(ob)

    def arc(label, mat, ri, ro, a, b, back, face, edge, n, x=0):
        # Closed end faces and chamfers along both edges of a partial ring.
        profile = [(back,ri),(back,ro),(face-edge,ro),(face,ro-edge),
                   (face,ri+edge),(face-edge,ri)]
        vs, fs = [], []
        m = len(profile)
        for i in range(n+1):
            t = radians(a+(b-a)*i/n)
            vs.extend(xyz(x+r*cos(t),d,r*sin(t)) for d,r in profile)
            if i:
                for j in range(m):
                    u, v = (i-1)*m+j, (i-1)*m+(j+1)%m
                    fs.append((u,v,v+m,u+m))
        fs.extend([tuple(range(m)), tuple(reversed(range(n*m, (n+1)*m)))])
        batch.append(k.mesh(prefix+label, vs, fs, col, k.mat(mat), smooth=True))

    def bolt(x,z,d,r=5):
        turn("socket", "rubber", [(d-3,0),(d-3,r),(d+.5,r),(d+.5,0)], x,z,12)
        turn("head", "steel_bare", [(d,0),(d,r*.77),(d+1.1,r*.77),
             (d+1.7,r*.65),(d+1.7,0)], x,z,10)
        turn("hex", "paint_dark", [(d+1.4,0),(d+1.4,r*.36),(d+1.9,r*.36),
             (d+1.9,0)], x,z,6)

    def both(path):
        return path + [(-x,z) for x,z in reversed(path)]

    def cuirass(w,d,h):
        plate("seal","rubber",both([(43,-h),(122,-49),(w,-2),(w,26),
              (144,58),(100,h),(74,h),(14,47)]),0,20,3.4,2)
        plate("keel","steel_dark",both([(39,-67),(84,-54),(94,33),(27,49)]),
              17,30,3,2)
        for s in (-1,1):
            def wing(label, mat, pts, rear, front, edge, steps=1):
                plate(label,mat,pts,rear,front,edge,steps,s,.102)
            wing("cradle","gunmetal",[(5,-56),(41,-64),(124,-39),(163,5),(163,28),
                 (143,51),(92,70),(34,48),(5,38)],17,36,4,2)
            wing("mantle","pearl",[(6,-17),(20,-34),(56,-26),(133,5),(150,6),
                 (159,28),(137,51),(94,67),(27,41),(6,24)],31,46,5.2,3)
            wing("duct","rubber",[(32,-43),(52,-55),(117,-37),(146,-5),
                 (134,1),(61,-29)],32,38,1.5)
            for i in range(5):
                x, z = 56+14*i, -41+4.9*i
                wing("vane","steel_dark",[(x-8,z-9),(x+1,z-7),(x+15,z+12),
                     (x+6,z+9)],35,42,1)
                wing("lip","steel_bare",[(x-7,z-8),(x-3,z-7),(x+10,z+10),
                     (x+6,z+8)],41,43,.6)
            wing("brow","steel_dark",[(16,17),(31,30),(92,54),(110,49),
                 (36,20)],43,47,1.2)
            wing("edge","steel_bare",[(35,25),(90,48),(96,47),(36,22)],46,48,.6)
            bolt(s*132,28,46-132*.102,6)
        plate("keeper","rubber",both([(11,-62),(22,-47),(22,-35),(9,-20)]),
              26,44,2,2)
        plate("clamp","gold",both([(7,-56),(17,-46),(17,-37),(8,-30)]),
              42,d-1.2,1.8,2)
        bar("key","steel_dark",0,-43,20,7,46,d,.4)

    def greave(w,d,h):
        plate("seal","rubber",both([(19,-h),(34,-97),(w,60),(w,91),
              (34,h),(24,h),(13,110)]),0,20,3.2,2)
        plate("rack","steel_dark",both([(17,-115),(31,-89),(46,87),
              (33,111),(15,106)]),16,27,2,2)
        for s in (-1,1):
            plate("cheek","pearl",[(8,-98),(18,-112),(30,-90),(49,72),
                  (46,94),(33,113),(16,102),(12,52),(18,39),(18,-25),
                  (11,-42)],20,42,3.2,3,s,.28)
            plate("runner","gunmetal",[(23,-93),(28,-85),(43,53),(40,61),
                  (36,47)],39,44,1.1,1,s,.28)
            bolt(30*s,88,33.6)
            bolt(17*s,-83,37)
        for i in range(7):
            bar("tooth","gunmetal",0,-101+7*i,20,4,25,32,1)
        # The large collars seat against the backing. The piston runs
        # through the lower ferrule into the sleeve under the kneecap.
        turn("ram","steel_bare",[(-59,0),(-59,5.6),(29,5.6),(29,0)],
             31,n=16,shaft=True)
        turn("sleeve","gunmetal",[(14,0),(14,8),(18,9),(87,9),(92,7),(92,0)],
             31,n=16,shaft=True)
        for z in (-54,18,77):
            turn("ferrule","steel_dark",[(-7,0),(-7,9),(-5,10.3),(6,10.3),(8,9),(8,0)],
                 d-11,z,16,True)
            turn("lock","gold",[(-3,9),(-3,11),(2,11),(2,9)],31,z,16,True)

    def clutch(w,d,h):
        turn("gasket","rubber",[(0,0),(0,64),(5,w),(14,w),(18,64),(18,0)],n=32)
        turn("drum","gunmetal",[(15,0),(15,63),(21,63),(25,59),(25,0)],n=32)
        for a in range(0,360,15):
            bar("tooth","steel_bare",61*cos(radians(a)),61*sin(radians(a)),
                13,8,15,24,1.2,a)
        turn("race","rubber",[(23,27),(23,54),(29,54),(31,51),(31,27)],n=32)
        arc("shroud","pearl",37,59,29,331,24,37,3,32)
        turn("journal","steel_bare",[(24,21),(24,33),(34,33),(36,31),
             (36,24),(34,21)])
        turn("plug","paint_dark",[(23,0),(23,23),(36,23),(d-1,18),(d-1,0)],n=12)
        turn("core","gunmetal",[(39,0),(39,14),(d,14),(d,0)],n=6)
        for a in (60,180,300):
            bolt(48*cos(radians(a)),48*sin(radians(a)),37,6.5)
        bar("index","red",43,0,16,6,29,34,1)

    def aural(w,d,h):
        plate("flange","rubber",both([(24,-h),(42,-44),(w,-19),(w,18),
              (39,46),(18,h)]),0,15,4,2)
        turn("mount","gunmetal",[(12,0),(12,52),(18,52),(22,48),(22,0)],n=32)
        arc("cowl","pearl",40,57,72,288,12,30,3.5,24,4)
        turn("receiver","steel_dark",[(19,0),(19,35),(28,35),(32,32),(32,0)],6)
        turn("rim","steel_bare",[(29,25),(29,31),(34,31),(d,29),(d,25)],6)
        turn("screen","rubber",[(31,0),(31,26),(33,26),(33,0)],6)
        for i in range(-3,4):
            bar("grille","gunmetal",6-2*i,6*i,(24**2-40*i*i)**.5*2,
                3.4,32,35.5,.7,18.435)
        arc("pilot","warm",42,46,-31,31,20,24,.8,8)
        for s in (-1,1):
            bolt(-31,s*33,30,4.7)

    for item in spec["items"]:
        pivot = Vector(item["pivot"])
        prefix = item["prefix"]+"_"
        width, depth, height = [v*1000 for v in item["size"]]
        make = dict(cuirass=cuirass,greave=greave,clutch=clutch,aural=aural)[item["id"]]
        make(width/2,depth,height/2)
        ob = k.join(batch, prefix+"assembly")
        batch.clear()
        k.adopt(ob)
        me = ob.data
        me.calc_loop_triangles()
        grid = [Vector(tuple(round(c*60000) for c in v.co-pivot)) for v in me.vertices]
        for tri in me.loop_triangles:
            a,b,c = (grid[i] for i in tri.vertices)
            assert (b-a).cross(c-a).length_squared, (prefix,tri.index,a,b,c)
        bounds = k.extent([ob])
        print("[part]",prefix,len(me.loop_triangles),bounds)
        for axis in range(3):
            center = spec["origin"][axis] + item["at"][axis]
            half = item["size"][axis]/2
            assert abs(bounds["min"][axis]-(center-half)) < k.tolerance()
            assert abs(bounds["max"][axis]-(center+half)) < k.tolerance()
    assert k.report(ctx.part)["tris"] <= 14000
