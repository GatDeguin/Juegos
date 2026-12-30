"""Search unit. Dimensions in mm from each independent mounting face."""
from math import pi
from mathutils import Vector


def build(ctx):
    kit, col = ctx.kit, ctx.col()
    spec = kit.P["parts"][ctx.part]
    batch = []

    def point(x, d, z):
        return pivot + Vector((x, -d, z)) * .001

    def plate(name, mat, outline, back, front, bevel=0, steps=1):
        n = len(outline)
        verts = [point(x, d, z) for d in (back, front) for x,z in outline]
        faces = [tuple(reversed(range(n))), tuple(range(n, 2*n))]
        for i in range(n):
            j = (i+1) % n
            faces.append((i, j, j+n, i+n))
        obj = kit.mesh(prefix+name, verts, faces, col, kit.mat(mat))
        if bevel:
            kit.bevel(obj, min(bevel, (front-back)*.42)*.001, steps)
        batch.append(obj)

    def bar(name, mat, x, z, width, height, back, front, bevel=0, rake=0):
        a,b = width/2,height/2
        plate(name, mat, [(x-a-rake,z-b),(x+a-rake,z-b),
            (x+a+rake,z+b),(x-a+rake,z+b)], back, front, bevel)

    def turned(name, mat, x, z, profile, n=16, depth=None):
        # Axis through the front for bearings and along the leg for hydraulics.
        obj = kit.lathe(prefix+name, [(a*.001, r*.001) for a,r in profile],
                        col, kit.mat(mat), seg=n, closed=profile[0][1] > 0)
        if depth is None:
            obj.rotation_euler.x = pi/2
        obj.location = point(x, depth or 0, z)
        batch.append(obj)

    def socket(x,z,d,r):
        turned("cap","steel_bare",x,z,[(d-1,0),(d-1,r),(d+1,r),
            (d+2,.82*r),(d+2,0)],12)
        turned("key","rubber",x,z,[(d+1.6,0),(d+1.6,r*.49),
            (d+2.2,r*.49),(d+2.2,0)],6)

    def pair(points):
        return points + [(-x,z) for x,z in reversed(points)]

    def side(s,points):
        return [(s*x,z) for x,z in points]

    def tendon(w,d,h):
        # A tapered fork carries both eyes. The lower clevis is narrower
        # to follow the taper of the thigh as it approaches the knee.
        plate("bed","rubber",pair([(15,-h),(30,-122),(30,-86),(35,-44),
            (w,50),(w,109),(24,h)]),0,10,3,2)
        plate("channel","steel_dark",pair([(16,-129),(24,-109),(27,-25),
            (36,35),(35,102),(19,124)]),7,13.5,2)
        for s in (-1,1):
            plate("guard","gold",side(s,[(16,11),(28,-11),(41,52),(41,98),
                (32,116),(26,109),(27,87),(17,74)]),8,26,3,2)
            plate("runner","gunmetal",side(s,[(19,-78),(23,-86),(32,-37),
                (32,0),(25,5),(20,-15)]),8,20,1.7)
            plate("shoe","gold",side(s,[(19,-110),(27,-114),(30,-70),
                (25,-48),(19,-53)]),9,25,1.8,2)
            bar("wear","steel_bare",s*32,46,4,51,25,27.6,.75,s*3)
            socket(s*32,81,26,4.7)
            socket(s*24,-84,25,4.2)
            turned("guide","steel_bare",s*17.8,0,
                [(-90,0),(-90,3),(-54,3),(-50,2.6),(18,2.6),(18,0)],10,17)
            for z in (-59,-10):
                turned("ferrule","gunmetal",s*17.8,0,
                    [(z,2.5),(z,4.8),(z+7,4.8),(z+9,3.8),(z+9,2.5)],10,17)
        # Turned piston, retaining gland and telescopic dust seal.
        def shaft(name,mat,profile,n=16):
            turned(name,mat,0,0,profile,n,18)
        shaft("rod","steel_bare",[(-99,0),(-99,10.5),(-80,10.5),(-76,9),
              (-72,9),(-71,10.2),(14,10.2),(14,0)],20)
        shaft("sleeve","paint_dark",[(0,0),(0,14.5),(4,15),(57,15),
              (62,14.8),(82,14.8),(82,0)],20)
        shaft("scraper","rubber",[(-16,9.8),(-16,12),(-13,13.7),
              (-6,13.7),(-6,9.8)])
        for z in (-10,65):
            shaft("lock","steel_bare",[(z,9.7),(z,15),(z+2,17),
                  (z+9,17),(z+11,15),(z+11,9.7)])
        shaft("crimp","gold",[(6,14.7),(6,17),(15,17),(15,14.7)])
        for z in (21,29,37,45):
            shaft("fin","gunmetal",[(z,14.6),(z,16),(z+1.2,17),
                  (z+4.1,17),(z+5.3,15.8),(z+5.3,14.6)])
        shaft("shoulder","steel_bare",[(55,14.5),(55,16.3),(59,16.3),
              (61,15.6),(61,14.5)])
        shaft("boot","rubber",[(-90,10),(-90,14.8),(-82,15),(-79,13),
            (-77,15),(-74,15),(-72,13),(-69,14.6),(-66,14.6),(-64,12),
            (-64,10)])
        for z,r in ((103,35),(-112,27)):
            turned("seat","gunmetal",0,z,[(7,0),(7,r-2),(12,r),(21,r),
                (25,r-4),(25,0)],24)
            turned("race","steel_bare",0,z,[(23,r-12),(23,r-4),
                (28,r-4),(30,r-6),(30,r-10),(28,r-12)],24)
            turned("bush","rubber",0,z,[(24,0),(24,r-11),(29,r-11),
                (31,r-14),(31,0)],20)
            turned("nut","gold",0,z,[(30,0),(30,r*.45),(33,r*.45),
                (d-.7,r*.38),(d-.7,0)],8)
            turned("axle","steel_dark",0,z,[(34,0),(34,r*.23),
                (d,r*.23),(d,0)],6)

    def radiator(w,d,h):
        plate("seal","rubber",pair([(175,-h),(208,-39),(w,32),(w,42),
            (193,h)]),0,15,4,2)
        plate("casting","gunmetal",pair([(173,-69),(200,-38),(216,42),
            (190,69)]),11,24,3.5,2)
        # The throat is raked between end caps. Each blade hooks over its
        # upper support and has a narrow machined lip on the pressure side.
        plate("throat","rubber",[(-151,-49),(126,-49),(155,39),
            (-124,39)],21,26,2)
        for i in range(10):
            x = -122+27*i
            plate("blade","steel_dark",[(x-19,-46),(x-6,-46),(x+19,33),
                (x+17,41),(x+6,41),(x-19,-37)],23,37,1.8)
            bar("lip","steel_bare",x+1,-3,7,76,35,39,1,12)
        bar("sill","steel_dark",-7,-54,305,15,21,33,2)
        bar("runner","steel_bare",-25,-54,219,4,32,34,1)
        bar("rail","paint_dark",4,48,310,33,21,35,3)
        bar("bus","steel_bare",-40,49,182,9,33,37,1.5)
        for i in range(3):
            x = 74+28*i
            turned("port","steel_bare",x,48,[(34,7),(34,11.5),
                (38,11.5),(40,10),(40,8),(39,7)],14)
            turned("insert","lens",x,48,[(34,0),(34,7.5),(38,7.5),(38,0)],12)
            if i==0:
                turned("pilot","warm",x,48,[(37,0),(37,5),(40,5),(41,3),(41,0)],12)
            else:
                for dx,dz in ((-3,-2),(3,-2),(0,3)):
                    turned("pin","gold",x+dx,48+dz,
                           [(37,0),(37,1.5),(39,1.5),(39,0)],6)
        plate("cap","gold",[(-184,-48),(-151,-48),(-123,29),(-144,29),
              (-150,64),(-188,64),(-212,41),(-201,-26)],16,37,4,2)
        plate("cap","gold",[(125,-47),(163,-60),(192,-39),(213,38),
              (189,65),(158,65),(152,31)],16,37,4,2)
        for s in (-1,1):
            x=s*176
            for z in (-28,44):
                socket(x,z,37,7.8)
            bar("catch","rubber",x,8,38,39,36,39,1.4,s*3)
            bar("lever","steel_bare",x,9,26,31,38,d-1,1.3,s*2)
            bar("keeper","gunmetal",x,13,29,9,40,d,.8)
        for i in range(3):
            bar("index","gold",102+i*11,-54,6,12,32,35,.6,2)

    def brow(w,d,h):
        # Retain the rectangular optical field at every depth. The lower
        # bridge steps up over the emitter and sits behind the cheek tips.
        plate("gasket","rubber",pair([(126,67),(155,80),(113,117),
              (46,117),(27,110)]),0,33,3,2)
        plate("bridge","gunmetal",pair([(23,-88),(58,-110),(112,-110),
              (139,-89),(137,-68),(80,-68),(31,-74)]),0,31,3,2)
        plate("blade","gold",pair([(24,68),(67,76),(127,76),(150,87),
              (113,h),(56,h),(35,113)]),22,56,4,2)
        plate("peak","steel_dark",pair([(25,69),(116,79),(137,92),
              (94,95),(74,89),(31,89)]),50,d-3,2.5,2)
        plate("edge","steel_bare",pair([(18,71),(107,80),(116,86),
              (100,86),(20,77)]),61,64,1.2)
        plate("latch","gold",pair([(18,72),(26,86),(26,99),
              (16,109)]),53,63,2,2)
        bar("slot","rubber",0,94,31,10,62,d-1,.6)
        bar("light","warm",0,94,20,4,63.5,d,.3)
        for s in (-1,1):
            plate("pad","rubber",side(s,[(125,-78),(141,-83),(w,48),
                  (w,79),(145,92),(125,83)]),0,39,3,2)
            plate("cheek","gold",side(s,[(126,-69),(141,-57),(160,42),
                  (160,72),(145,85),(130,69)]),31,53,3.2,2)
            plate("skid","gunmetal",side(s,[(128,-46),(139,-40),
                  (154,43),(148,62),(133,49)]),50,60,2,2)
            bar("rail","steel_bare",s*140,8,6,60,58,62,1,s*5)
            socket(s*143,44,60,6)
            socket(s*105,105,56,7.5)
            for i in range(4):
                bar("vent","steel_dark",s*(43+i*13),103,7,15,55,57,1,s*4)
            plate("jaw","rubber",side(s,[(68,-h),(107,-h),(141,-85),
                  (146,-56),(129,-43),(128,-70),(65,-87)]),12,44,3,2)
            plate("chin","gold",side(s,[(64,-109),(102,-109),(133,-83),
                  (123,-72),(86,-76),(55,-92)]),36,55,3,2)
            plate("rest","paint_dark",side(s,[(81,-115),(103,-115),
                  (130,-93),(125,-84),(95,-94),(81,-95)]),40,60,2.5,2)
            socket(75*s,-93,55,7)

    for item in spec["items"]:
        name = item["id"]
        prefix = item["prefix"] + "_"
        pivot = Vector(item["pivot"])
        width, depth, height = (v*1000 for v in item["size"])
        {"tendon":tendon, "radiator":radiator, "brow":brow}[name](width/2,depth,height/2)
        module = kit.join(batch, prefix+"assembly")
        kit.adopt(module)
        batch.clear()
        mesh = module.data
        mesh.calc_loop_triangles()
        grid = [Vector(tuple(round(c*60000) for c in v.co-pivot)) for v in mesh.vertices]
        for tri in mesh.loop_triangles:
            a,b,c = (grid[i] for i in tri.vertices)
            assert (b-a).cross(c-a).length_squared, (name,tri.index)
            if name == "brow":
                # Test the projected triangle against the full 250 x 134
                # aperture, including diagonal corners, on the packer's grid.
                axes = [(1,0),(0,1)] + [(u.z-v.z,v.x-u.x)
                       for u,v in ((a,b),(b,c),(c,a)) if u.x!=v.x or u.z!=v.z]
                def outside(x,z):
                    lo,_,hi = sorted(v.x*x+v.z*z for v in (a,b,c))
                    return max(lo,-hi) >= 60*(125*abs(x)+67*abs(z))
                assert any(outside(*axis) for axis in axes), (name,tri.index,a,b,c)
        bounds = kit.extent([module])
        print("[part]",name,len(mesh.loop_triangles),"tris",bounds)
        for i in range(3):
            centre = spec["origin"][i] + item["at"][i]
            half = item["size"][i]/2
            assert abs(bounds["min"][i]-centre+half) < kit.tolerance()
            assert abs(bounds["max"][i]-centre-half) < kit.tolerance()
    assert kit.report(ctx.part)["tris"] <= 14000
