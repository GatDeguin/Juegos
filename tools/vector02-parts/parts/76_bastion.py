"""VZ02 shoulder stations, in mm from the elevation trunnion's front face."""
from math import cos, sin, pi
from mathutils import Vector


def build(ctx):
    k, col = ctx.kit, ctx.col()
    spec = ctx.P["parts"][ctx.part]
    batch = []

    def pos(x, d, z):
        return pivot + .001 * Vector((x, -d, z))

    def panel(mat, outline, back, face, bevel=0, label="case"):
        n = len(outline)
        pts = [pos(x, d, z) for d in (back, face) for x, z in outline]
        faces = [tuple(reversed(range(n))), tuple(range(n, n*2))]
        for i in range(n):
            j = (i+1) % n
            faces.append((i,j,n+j,n+i))
        obj = k.mesh(prefix+label, pts, faces, col, k.mat(mat))
        if bevel:
            k.bevel(obj, bevel*.001, 1)
        batch.append(obj)

    def pair(half):
        return half + [(-x, z) for x, z in reversed(half)]

    def lathe(mat, profile, x=0, z=0, n=24):
        obj = k.lathe(prefix+"die", [(d*.001, r*.001) for d,r in profile], col,
                      k.mat(mat), seg=n, closed=profile[0][1] > 0)
        obj.rotation_euler.x = pi/2
        obj.location = pos(x, 0, z)
        batch.append(obj)

    def screw(x, z, d, r=14):
        lathe("steel_bare", [(d-5,0),(d-5,r),(d+2,r),(d+5,r*.82),(d+5,0)], x,z,8)
        lathe("rubber", [(d+4,0),(d+4,r*.49),(d+6,r*.49),(d+6,0)], x,z,6)

    def loader(w, d, h):
        panel("steel_dark",pair([(214,-h),(w,-262),(w,250),(202,h)]),0,54,16)
        panel("rubber",pair([(194,-388),(343,-244),(343,239),(200,390)]),50,80,8)
        panel("paint_dark",pair([(185,-376),(334,-227),(334,228),(195,381)]),73,111,15)
        for s in (-1,1):
            panel("gold",[(s*x,z) for x,z in
                  [(105,-369),(189,-369),(331,-225),(331,225),(187,372),
                   (113,372),(233,189),(233,-186)]],96,148,12,"rail")
            for j in (-1,0,1):
                z = j*116
                panel("gunmetal",[(s*x,z+a) for x,a in
                      [(234,-76),(333,-8),(333,46),(234,-22)]],142,151,3,"stripe")
            for j in (-1,1):
                screw(s*218,j*268,147,22)
        # The load cell and ratchet remain visible when the arm is elevated.
        lathe("steel_dark",[(101,0),(101,218),(145,218),(154,205),(154,0)])
        lathe("steel_bare",[(147,158),(147,206),(160,206),(168,196),(168,163),(161,158)])
        lathe("rubber",[(151,0),(151,157),(164,157),(164,0)])
        lathe("gunmetal",[(154,0),(154,119),(175,119),(d-4,112),(d-4,0)],n=12)
        for i in range(12):
            a=i*pi/6
            x,z=cos(a),sin(a)
            screw(183*x,183*z,168,13)
            panel("steel_dark",[(r*x-t*z,r*z+t*x) for r,t in
                  [(114,-24),(147,-15),(147,24),(114,24)]],149,174,3,"tooth")
        panel("rubber",pair([(36,-71),(71,-36),(71,36),(36,71)]),180,d)
        panel("warm",pair([(94,290),(115,320),(115,340)]),98,129,6,"status")
        for j in range(4):
            z=-250-j*33
            panel("steel_bare",pair([(107,z),(110,z+15)]),101,143,3,"grille")

    def hive(w, d, h):
        panel("steel_dark",pair([(135,-h),(w,-234),(w,222),(152,h)]),0,65,17)
        panel("gunmetal",pair([(124,-402),(309,-223),(309,211),(140,404)]),59,109,15)
        panel("rubber",pair([(92,-380),(254,-199),(254,212),(120,375)]),99,127,7)
        for i in range(7):
            a=i*pi/3
            x,z=(182*cos(a),182*sin(a)) if i else (0,0)
            # Insulated contact recessed inside a hexagonal machined socket.
            lathe("steel_bare",[(108,72),(108,99),(145,99),(154,90),(154,72)],x,z,6)
            lathe("paint_dark",[(118,0),(118,76),(153,76),(153,0)],x,z,8)
            lathe("gold",[(150,34),(150,60),(161,60),(173,48),(173,34)],x,z,10)
            lathe("cyan" if i else "warm",[(150,0),(150,24),(163,24),(163,0)],x,z,10)
        for s in (-1,1):
            panel("pearl",[(s*x,z) for x,z in
                  [(36,-403),(128,-403),(308,-226),(308,211),(128,403),(52,403),
                   (192,222),(274,101),(274,-112),(164,-236)]],75,167,11,"arc")
            for j in (-1,1):
                screw(s*263,j*200,167,16)
                screw(s*132,j*346,167,13)
        panel("blue",pair([(102,-288),(131,-275),(146,-222)]),102,153,7,"clamp")
        panel("pearl",pair([(91,232),(116,256),(57,302)]),109,d,11,"clasp")

    def quench(w, d, h):
        panel("paint_dark",pair([(62,-h),(w,-203),(w,179),(75,h)]),0,73,14)
        panel("steel_dark",pair([(59,-420),(297,-192),(297,165),(69,417)]),67,100,13)
        panel("rubber",pair([(50,-385),(222,-180),(222,140),(63,384)]),95,128,8)
        for s in (-1,1):
            panel("carmine",[(s*x,z) for x,z in
                  [(80,-404),(291,-195),(291,156),(60,412),(177,141),(195,-171)]],
                  80,165,12,"spar")
            for j in (-1,1):
                screw(s*255,j*158,165,16)
            panel("steel_bare",[(s*x,z) for x,z in
                  [(257,-78),(283,-51),(283,95),(257,72)]],159,171,2,"guide")
        for i in range(-4,5):
            z=66*i
            w=186-34*max(0,abs(i)-1)
            panel("red",pair([(w-25,z-35),(w-21,z-18)]),122,140,2,"heat")
            panel("gunmetal",pair([(w-16,z-22),(w,z+13),(w-14,z+25)]),
                  118,176,6,"fin")
            panel("steel_dark",pair([(w-21,z+9),(w-19,z+20)]),173,180,2,"lip")
        panel("oxblood",pair([(20,-341),(48,-192),(48,235),(20,345)]),108,183,7,"collector")
        panel("steel_bare",pair([(13,-298),(26,-162),(26,174),(13,296)]),180,d,5,"rail")
        for j in (-1,1):
            screw(0,j*349,127,23)

    count = 0
    for item in spec["items"]:
        pivot = Vector(item["pivot"])
        prefix = item["prefix"]+"_"
        width, depth, height = [1000*x for x in item["size"]]
        {"loader":loader,"hive":hive,"quench":quench}[item["id"]](width/2,depth,height/2)
        ob = k.join(batch,prefix+"assembly")
        k.adopt(ob)
        batch.clear()
        ob.data.calc_loop_triangles()
        n = len(ob.data.loop_triangles)
        count += n
        bounds = k.extent([ob])
        print("[part]",prefix,n,"tris",bounds)
        for axis,size in enumerate(item["size"]):
            centre=spec["origin"][axis]+item["at"][axis]
            assert abs(bounds["min"][axis]-centre+size/2) < k.tolerance()
            assert abs(bounds["max"][axis]-centre-size/2) < k.tolerance()
    assert count<=spec["budget"], count
    k.report(ctx.part)
