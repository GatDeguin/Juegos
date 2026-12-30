"""Field fittings. Dimensions in mm about each mounting pivot, depth toward -Y."""
from math import cos, sin, radians, pi

from mathutils import Vector


def build(ctx):
    kit, col = ctx.kit, ctx.col()
    spec = kit.P["parts"][ctx.part]
    items = {item["id"]: item for item in spec["items"]}
    batch = []

    def xyz(x, depth, z):
        return (pivot.x + x * .001, pivot.y - depth * .001, pivot.z + z * .001)

    def plate(name, material, contour, back, front, bevel=0, steps=1):
        n = len(contour)
        vertices = [xyz(x, d, z) for d in (back, front) for x, z in contour]
        faces = [tuple(reversed(range(n))), tuple(range(n, n*2))]
        for i in range(n):
            j = (i+1) % n
            faces.append((i, j, j+n, i+n))
        obj = kit.mesh(prefix + name, vertices, faces, col, kit.mat(material))
        if bevel:
            kit.bevel(obj, bevel * .001, steps)
        batch.append(obj)

    def bar(name, material, x, z, width, height, back, front, bevel=0, angle=0):
        w, h, a = width/2, height/2, radians(angle)
        plate(name, material, [(x + u*cos(a) - v*sin(a), z + u*sin(a) + v*cos(a))
                               for u, v in ((-w,-h), (w,-h), (w,h), (-w,h))],
              back, front, bevel)

    def turn(name, material, profile, x=0, z=0, segments=28):
        obj = kit.lathe(prefix + name, [(d*.001, r*.001) for d, r in profile],
                        col, kit.mat(material), seg=segments, closed=profile[0][1] > 0)
        obj.rotation_euler.x = pi/2
        obj.location = xyz(x, 0, z)
        batch.append(obj)

    def mirror(side):
        return side + [(-x, z) for x, z in reversed(side)]

    def keel(w, depth, h):
        # The waist pinches around the core. The two shells stop short of
        # the central seal and overlap their elastomer backing.
        plate("seat", "rubber", mirror([(17,-h), (33,-h), (65,-18), (w,-5),
              (w,10), (62,23), (30,h), (16,h), (11,25)]), 0, 9.2, 2, 2)
        plate("bridge", "steel_dark", mirror([(14,-26), (26,-19), (30,11),
              (17,25)]), 8, 13.8, 1.4, 2)
        for side in (-1, 1):
            def wing(name, mat, outline, back, front, edge, steps=2):
                plate(name, mat, [(x*side, z) for x,z in outline], back, front, edge, steps)

            wing("ceramic", "pearl",
                 [(14,-25), (32,-25), (63,-15), (73,-4), (73,8), (60,20),
                  (30,25), (14,25), (14,20), (23,11), (23,-11), (14,-20)],
                 7.8, 16.2, 2.3, 3)
            # Steel retaining bands in rubber liners. The studs are socketed.
            wing("liner", "rubber", [(36,-22), (47,-18), (59,19), (48,21)],
                 15.1, 17.2, .7)
            wing("tensioner", "steel_dark", [(37.6,-21), (46,-18), (57.6,18),
                 (49.2,19.5)], 16.6, 19.4, 1)
            bar("spine", "steel_bare", side*47.7, 0, 3.5, 21, 19, 20.1, .5, -side*17.5)
            for x,z in ((42.8,-14.6), (52.3,14.6)):
                turn("bolt", "steel_bare", [(18.9,1.4),(18.9,3),(20,3),
                     (20.55,2.47),(20.55,1.55),(20.2,1.4)], side*x,z,12)
                turn("socket", "rubber", [(19,0),(19,1.55),(20.1,1.55),(20.1,0)],
                     side*x,z,6)
            for i in range(3):
                bar("vent", "paint_dark", side*(59+3.7*i), .8+i, 2.1, 14-i*2,
                    15.75, 16.85, .36, -side*18)
            wing("lower_lip", "gunmetal", [(26,-18), (34,-18), (33,-15), (26,-15)],
                 15.8, 17, .4, 1)

        # Concentric seals, machined inner chamfer, curved crystal and iris.
        turn("boot", "rubber", [(12,11),(12,21),(15.7,21),(17,19.8),(17,11)])
        turn("bezel", "gunmetal", [(15,12),(15,18.7),(18.5,18.7),(20,17.3),
             (20,14),(19,12)])
        turn("lip", "steel_bare", [(19,13),(19,15.3),(20.1,15.3),
             (20.6,14.8),(20.6,13.8),(20,13)])
        turn("iris", "warm", [(17.9,9.1),(17.9,13.3),(19.9,13.3),
             (20.4,12.8),(20.4,10.2),(19.95,9.1)])
        turn("crystal", "lens", [(13,0),(13,9.9),(19.8,9.9),(20.68,8),
             (21.32,5),(21.6,2),(21.66,0)])
        turn("pilot", "warm", [(21,0),(21,2.2),(21.8,2.2),(depth,1.8),(depth,0)],
             segments=16)

    def brake(w, depth, h):
        plate("frame", "gunmetal", [(-w,-6),(-42,-h),(40,-h),(w,-6),
              (w,7),(44,12),(-42,12),(-w,6)], 0, 4.3, 1.1, 2)
        plate("channel", "rubber", [(-37,-10),(23,-10),(31,10),(-29,10)],
              3.8, 4.9, .5)
        # Each blade extends above the carrier, with the milled leading
        # edge wrapping onto the face. Open gaps let the fins read in profile.
        for j in range(8):
            x = -34 + 7.5*j
            top = h if j in range(1,7) else h-1.4
            plate("fin", "steel_dark", [(x,-9),(x+4.8,-9),(x+12.4,top-2),
                  (x+12.4,top),(x+8.3,top),(x,-6)], 3.1, 7.2, .57, 2)
            plate("land", "steel_bare", [(x+2.7,-8),(x+4.2,-8),(x+11.9,top-1.65),
                  (x+11.9,top-.6),(x+10.5,top-.6)], 6.8, depth, .26)
        bar("rail", "steel_dark", -5,-11.2, 58,3.3, 4,5.9,.55)
        bar("seal", "gold", 30,0, 5.4,24, 3.8,7.6,.74,-20)
        bar("clasp", "steel_bare", 30,0, 6.4,5.6, 6.9,7.8,.34,-20)
        bar("keeper", "gunmetal", 30,0, 3.4,1.55, 7.55,depth,.12,-20)
        turn("boss", "paint_dark", [(4,0),(4,7.4),(5.7,7.4),(6.6,6.5),(6.6,0)],
             -42,0,20)
        turn("pin", "steel_bare", [(6,2.7),(6,5.6),(7.1,5.6),(depth,4.7),
             (depth,2.85),(7.6,2.7)], -42,0,20)
        turn("hex", "rubber", [(6.4,0),(6.4,3),(7.4,3),(7.4,0)], -42,0,6)
        plate("end", "paint_dark", [(30,-11),(39,-11),(49,-5),(49,6),
              (43,10),(38,10)], 4,6.6,.8,2)
        for i in range(3):
            bar("lamp", "cyan", 40.7+1.15*i, -4.4+4.1*i, 7.4-i,2.1, 6,7.2,.31)

    def knuckle(w, depth, h):
        # A continuous hide follows the knuckle line. The two outer lobes
        # sit lower to follow the arch of the hand.
        plate("hide", "rubber", mirror([(23,-h),(31,-14),(w,-8),(w,5),
              (30,12),(23,13),(17,10),(11,h),(5,h),(0.8,15)]),
              0, 4.65, 1.35, 2)
        plate("welt", "braid", mirror([(21,-16), (30,-12), (32,-6), (32,5),
              (29,9), (23,11), (17,7), (11,13), (5,14), (1,12)]),
              4, 5.3, .5)
        plate("palm", "rubber", mirror([(20,-14.5), (29,-10), (31,-6),
              (31,4),(26,8), (19,6), (11,10), (2,11)]), 4.9, 6.1, .54)
        for side in (-1,1):
            for i in range(2):
                x, z = side*(8.05+15.8*i), 3.65-3.2*i
                cap = [(x+side*u,z+v) for u,v in
                       [(-6,-7), (-3.2,-10), (3,-10), (6.4,-6),
                        (7,3), (4.1,8.4), (-2.7,9.6), (-7,6)]]
                plate("pad", "paint_dark", cap, 4.15, depth-2.7, 1.8, 2)
                shield = [(x+side*u,z+v) for u,v in
                          [(-5.6,-5), (-2.4,-8), (2,-8), (5.4,-5),
                           (6,2), (3.2,7), (-2.1,8), (-6,5)]]
                plate("shield", "gunmetal", shield, 7.4, depth-.86, 1.2, 3)
                for j in (-1,0,1):
                    bar("rib", "paint_dark", x+j*side*2.8, z+.35, 1.48,
                        11.3-3*abs(j), depth-1.2,depth, .42, -side*(4-6*j))
            for j in range(8):
                x = (j+.5)*3.2
                z = -12.55+max(0,x-17)*.47
                bar("thread", "gold", side*x, z, 2.25, .74,
                    5.8, 6.56, .2, side*(24 if x>17 else 0))

    total = 0
    for name, make in (("keel", keel), ("brake", brake), ("knuckle", knuckle)):
        item = items[name]
        pivot, prefix = Vector(item["pivot"]), item["prefix"] + "_"
        width, thickness, height = (1000*v for v in item["size"])
        make(width/2, thickness, height/2)
        module = kit.join(batch, prefix + "assembly")
        kit.adopt(module)
        batch.clear()
        # Test the same grid as the web packer, including narrow bevel faces.
        mesh = module.data
        mesh.calc_loop_triangles()
        grid = [Vector(tuple(round(c*60000) for c in v.co-pivot)) for v in mesh.vertices]
        for tri in mesh.loop_triangles:
            a, b, c = (grid[i] for i in tri.vertices)
            assert (b-a).cross(c-a).length_squared, (name, tri.index, a,b,c)
        bounds = kit.extent([module])
        total += len(mesh.loop_triangles)
        print("[part]", name, len(mesh.loop_triangles), "tris", bounds)
        for axis in range(3):
            centre = spec["origin"][axis] + item["at"][axis]
            half = item["size"][axis] / 2
            assert abs(bounds["min"][axis] - (centre-half)) < kit.tolerance()
            assert abs(bounds["max"][axis] - (centre+half)) < kit.tolerance()
    kit.report(ctx.part)
    assert total <= 13000, total
