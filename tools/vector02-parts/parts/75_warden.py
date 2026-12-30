"""Siege Warden. All profiles in mm from the rear mounting plane."""
from math import cos, sin, radians, pi
from mathutils import Vector


def build(ctx):
    k, col = ctx.kit, ctx.col()
    spec = ctx.P["parts"][ctx.part]
    batch = []

    def point(x, d, z):
        return pivot + .001 * Vector((x, -d, z))

    def loft(label, mat, rows, edge=0, steps=1, smooth=False):
        n, end = len(rows[0]), len(rows[-1])*(len(rows)-1)
        faces = [tuple(reversed(range(n))), tuple(range(end,end+n))]
        for off in range(0,end,n):
            for j in range(n):
                a,b = off+j, off+(j+1)%n
                faces.append((a,b,b+n,a+n))
        verts = [point(*xyz) for row in rows for xyz in row]
        ob = k.mesh(prefix+label, verts, faces, col, k.mat(mat), smooth)
        if edge:
            k.bevel(ob, edge*.001, steps)
        batch.append(ob)

    def panel(label, mat, outline, back, front, edge=0, steps=1):
        loft(label,mat,[[(x,d,z) for x,z in outline] for d in (back,front)],edge,steps)

    def pair(side):
        return side + [(-x,z) for x,z in reversed(side)]

    def turned(label, mat, profile, n=32, x=0, z=0):
        ob = k.lathe(prefix+label,[(d*.001,r*.001) for d,r in profile],col,
                     k.mat(mat),seg=n,closed=profile[0][1]>0)
        ob.rotation_euler.x = pi/2
        ob.location = point(x,0,z)
        batch.append(ob)

    def sector(label, mat, angle, width, profile, n):
        angles = [radians(angle+width*(i/n-.5)) for i in range(n+1)]
        loft(label,mat,[[(r*cos(a),d,r*sin(a)) for d,r in profile] for a in angles],
             smooth=True)

    def bolt(x, z, d, r, n=10):
        turned("bolt","steel_bare",[(d-4,r*.36),(d-4,r),(d+1.5,r),(d+3,r*.82),
               (d+3,r*.49),(d+2,r*.36)],n,x,z)
        turned("socket","rubber",[(d-2,0),(d-2,r*.46),(d+1,r*.46),(d+1,0)],6,x,z)

    def mantlet(w, depth, h):
        # Minimum clear apothem 191*cos(pi/32) = 190.08 mm.
        turned("barrel","steel_dark",[(0,191),(0,246),(12,253),(57,253),
               (66,241),(111,241),(128,226),(128,191)])
        turned("collar","gunmetal",[(39,250),(39,259),(46,w),(63,w),
               (69,260),(69,237)],48)
        turned("seal","rubber",[(65,239),(65,249),(73,249),(78,244),(78,236)],48)
        turned("warning","gold",[(76,238),(76,253),(80,257),(99,257),
               (103,253),(103,236)],48)
        turned("throat","steel_bare",[(118,192),(118,210),(137,210),
               (143,205),(143,197),(137,192)],48)
        turned("gasket","rubber",[(121,209),(121,226),(130,226),(134,209)],48)
        for i in range(8):
            a = i*45
            # The channels between the fins are open down to the dark well.
            sector("well","rubber",a+22.5,31,[(101,230),(101,253),(112,253),
                   (128,244),(132,217),(124,216)],5)
            for t in (-10,-5,0,5,10):
                sector("fin","gunmetal",a+22.5+t,2.5,[(108,241),(108,256),
                       (120,256),(139,244),(144,218),(129,218)],1)
            sector("heel","gunmetal",a,12,[(63,243),(63,259),(69,263),
                   (113,263),(122,250),(104,242)],2)
            seat = depth-3
            sector("bridge","steel_bare" if i%2==0 else "gunmetal",a,14,
                   [(102,225),(102,258),(111,w),(126,w),(seat,244),
                    (seat,218),(146,208),(126,208)],4)
            bolt(231*cos(radians(a)),231*sin(radians(a)),seat,13,12)
            sector("trim","gold",a+22.5,29,[(132,206),(132,216),(143,216),
                   (147,212),(147,207)],5)
            if i%2==0:
                sector("index","warm",a+22.5,9,[(145,208),(145,212),
                       (149,212),(149,208)],2)

    def scute(w, depth, h):
        panel("shoe","steel_dark",pair([(86,-h),(111,-64),(w,38),(w,61),(104,h)]),
              0,31,5,2)
        panel("seat","rubber",pair([(84,-81),(105,-58),(126,54),(98,82)]),
              28,45,3)
        panel("apron","gunmetal",pair([(77,-80),(101,-55),(109,-15),(94,-7)]),
              41,65,5,2)
        panel("crown","paint_dark",pair([(96,-1),(111,-9),(125,50),(100,82)]),
              40,74,10,2)
        for side in (-1,1):
            bolt(73*side,-40,65,13)
            panel("shoulder","gold",[(x*side,z) for x,z in
                  [(91,4),(105,1),(117,48),(99,69),(89,69),(103,45)]],66,76,2)
        panel("track","steel_dark",pair([(24,-67),(35,-53),(35,45),(23,59)]),
              59,78,4)
        panel("latch","steel_bare",pair([(17,-59),(24,-51),(24,38),(13,49)]),
              75,depth,3)
        for side in (-1,1):
            panel("signal","red",[(x*side,z) for x,z in
                  [(41,11),(67,11),(79,21),(71,25),(41,25)]],71,80,2)

    def yoke(w, depth, h):
        panel("bed","steel_dark",pair([(96,-h),(w,-143),(w,147),(112,h)]),
              0,25,11,3)
        panel("seal","rubber",pair([(94,-197),(146,-141),(146,141),(108,197)]),
              20,31,4,2)
        panel("intake","gunmetal",pair([(80,-130),(129,-98),(129,98),(97,127)]),
              27,39,5,2)
        panel("plenum","rubber",pair([(84,-119),(119,-94),(119,90),(93,116)]),
              36,42,2)
        # Folded steel louvers, with their lower lips proud of the plenum.
        for j in range(-2,3):
            z = 43*j
            length = 107-10*(abs(j)==2)
            fold = [(40,-14),(48,-14),(55,-9),(55,-4),(47,10),(40,10)]
            loft("blade","steel_bare", [[(s*length,d,z+t) for d,t in fold]
                 for s in (-1,1)],2,2)
        for side in (-1,1):
            panel("cheek","pearl",[(side*x,z) for x,z in [(72,-179),
                  (98,-179),(151,-132),(151,135),(115,181),(84,181),
                  (84,124),(114,95),(114,-99),(72,-136)]],26,54,6,2)
            panel("rib","gunmetal",[(side*x,z) for x,z in [(124,-72),
                  (141,-60),(141,65),(124,78)]],51,57,2)
            for z in (-100,100):
                bolt(130*side,z,54,10,12)
        panel("brow","paint_dark",pair([(87,113),(102,132),(102,175),(83,196)]),
              28,50,6,2)
        panel("caution","gold",pair([(72,129),(85,144),(85,178),(76,183)]),
              46,55,3)
        for j in range(-2,3):
            panel("stripe","steel_dark",[(x+j*30,z) for x,z in
                  [(-15,131),(-2,131),(15,181),(2,181)]],52,57,1.4)
        panel("saddle","gunmetal",pair([(78,-195),(91,-182),(91,-132),(79,-116)]),
              29,46,5,2)
        # Interleaved knuckles and an exposed bronze pivot pin.
        for x, length, radius, mat in [(-106,212,11,"gold"),(-49,98,19,"steel_bare"),
                                      (-98,42,18,"steel_dark"),(56,42,18,"steel_dark")]:
            ob = k.cyl(prefix+"hinge",radius*.001,length*.001,col,k.mat(mat),
                       seg=16,axis="X")
            ob.location = point(x,depth-19,-157)
            k.bevel(ob,.002,2)
            batch.append(ob)
        panel("leaf","steel_bare",pair([(45,-190),(50,-181),(50,-159)]),42,52,3)
        for s in (-1,1):
            bolt(s*30,-182,52,6,8)

    total = 0
    for item in spec["items"]:
        pivot = Vector(item["pivot"])
        prefix = item["prefix"]+"_"
        width, depth, height = (v*1000 for v in item["size"])
        {"mantlet":mantlet,"scute":scute,"yoke":yoke}[item["id"]](width/2,depth,height/2)
        obj = k.join(batch,prefix+"assembly")
        k.adopt(obj)
        batch.clear()
        mesh = obj.data
        mesh.calc_loop_triangles()
        count = len(mesh.loop_triangles)
        total += count
        bounds = k.extent([obj])
        print("[part]",prefix,count,"tris",bounds)
        for axis in range(3):
            centre = spec["origin"][axis]+item["at"][axis]
            half = item["size"][axis]/2
            assert abs(bounds["min"][axis]-centre+half) < k.tolerance()
            assert abs(bounds["max"][axis]-centre-half) < k.tolerance()
        grid = [Vector(tuple(round(u*60000) for u in v.co-pivot)) for v in mesh.vertices]
        for tri in mesh.loop_triangles:
            a,b,c = (grid[i] for i in tri.vertices)
            assert (b-a).cross(c-a).length_squared, (prefix, tri.index, a,b,c)
        if item["id"]=="mantlet":
            # Reject triangles spanning the axis, then measure projected
            # distance to each edge, including the chords between vertices.
            bore = 265
            for tri in mesh.loop_triangles:
                p = [grid[i].xz for i in tri.vertices]
                axis = (p[0]+p[1]+p[2]).normalized()
                for i in range(3):
                    a,b = p[i],p[(i+1)%3]
                    if a == b:
                        continue
                    delta = b-a
                    foot = a + max(0,min(1,-a.dot(delta)/delta.length_squared))*delta
                    bore = min(bore,foot.length/60)
                assert all(v.dot(axis)>0 for v in p)
            print("[part] mantlet bore radius mm",bore)
            assert bore >= 190
        if item["id"]=="scute":
            assert count <= 1600, count
    k.report(ctx.part)
    assert total <= 14000, total
