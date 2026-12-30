"""Platform display and cargo door cam gear. Sections in mm, depth toward -Y."""
from math import pi, cos, sin


def build(ctx):
    k, col = ctx.kit, ctx.col()
    section = ctx.P["parts"][ctx.part]
    spec = {item["prefix"]: item for item in section["items"]}
    groups = {key: [] for key in spec}
    mats = {}
    paint, gasket, cast, iron, bright = "paint_dark", "rubber", "gunmetal", "steel_dark", "steel_bare"

    def args(m):
        if m not in mats:
            mats[m] = k.mat(m)
        return col, mats[m]

    def place(ob, x=0, z=0, d=0):
        u, v, w = spec[key]["pivot"]
        ob.location = (u + x*.001, v - d*.001, w + z*.001)
        groups[key].append(ob)

    def loft(name, mat, loops, closed=False):
        """Run a section through matching contours. A closed run leaves a real aperture."""
        n, count = len(loops[0]), len(loops)
        verts = [(x*.001, -d*.001, z*.001) for ring in loops for x,z,d in ring]
        faces = []
        for t in range(count if closed else count-1):
            a, b = t*n, ((t+1) % count)*n
            for i in range(n):
                j = (i+1) % n
                faces.append((a+i, a+j, b+j, b+i))
        if not closed:
            faces.extend((tuple(range(n)), tuple(range(n*(count-1), n*count))))
        place(k.mesh(key+"_"+name, verts, faces, *args(mat), smooth=True))

    def outline(x, z, w, h, c, d):
        # The flat between the clipped corners must survive the final bevel.
        assert 0 < c < min(w,h), (w,h,c)
        return [(x+i, z+j, d) for i,j in (
            (w,h-c), (w-c,h), (c-w,h), (-w,h-c),
            (-w,c-h), (c-w,-h), (w-c,-h), (w,c-h))]

    def plate(name, mat, x, z, w, h, c, back, front, edge=0):
        rings = [outline(x,z,w/2,h/2,c,d) for d in (back,front-edge)]
        if edge:
            rings.append(outline(x,z,w/2-edge,h/2-edge,c-edge*.58,front))
        loft(name, mat, rings)

    def pressed(name, mat, points, back, front):
        loft(name, mat, [[(x,z,d) for x,z in points] for d in (back,front)])

    def pin(name, mat, x, z, r, a, b, n=8):
        place(k.cyl(key+"_"+name, r*.001, (b-a)*.001, *args(mat), seg=n, axis="Y"), x,z,b)

    def bolt(x, z, d, r=12):
        pin("seat", gasket, x,z, r*1.38, d-2,d+3)
        head = [(d+2,r), (d+8,r), (d+10,r-2)]
        loft("hex", bright, [[(x+t*cos(i*pi/3), z+t*sin(i*pi/3), depth)
                              for i in range(6)] for depth,t in head])

    key = "board"
    # The rear die casting carries the heat sinks. The lid's shadow line and
    # EPDM glass seal are separate returns, allowing an uninterrupted display.
    def case(name, mat, profile, hollow=False):
        loft(name, mat, [outline(0,0,w,h,c,d) for d,w,h,c in profile], hollow)

    case("pan", paint, [(0,1256,708,48), (23,1284,736,65), (121,1292,748,73),
                        (135,1300,754,80), (147,1300,754,80)])
    case("glass", "lens", [(146,1226,663,16), (160,1226,663,16)])
    case("reveal", gasket, [(145,1306,759,78), (154,1306,759,78), (154,1220,660,8),
                            (174,1212,652,6), (170,1207,647,4), (149,1207,647,4)], True)
    # Lower the top of the main casting locally under the folded cap.
    profile = [(152,1304,758,79), (158,1316,770,86), (179,1316,770,86),
               (191,1304,758,79), (191,1235,675,24),
               (173,1214,654,7), (151,1214,654,7)]
    loft("bezel", cast, [outline(0,-8,w,h-8,c,d) if w>1300 else outline(0,0,w,h,c,d)
                         for d,w,h,c in profile], True)

    # A folded rain hood falls toward the drip lip and tapers at both ends.
    hood = [(99,737,1195), (98,757,1195), (126,770,1228), (201,770,1228),
            (220,751,1209), (220,738,1209), (208,732,1201), (194,744,1195)]
    loft("hood", iron, [[(side*w,z,d) for d,z,w in hood] for side in (-1,1)])
    for s in (-1,1):
        # Each fin has a clipped leading and trailing edge in plan.
        fin = [(1282,39), (1306,39), (1320,57), (1320,121), (1310,135), (1282,135)]
        for i in range(10):
            z = 49*i - 220
            loft("fin", cast, [[(s*x,z+t,d) for x,d in fin] for t in (-7,7)])
        # Slotted side keys and captive fasteners.
        for z in (-491,491):
            x = s*1268
            slot = [(189,30,117,18), (203,30,117,18), (207,26,113,15),
                    (207,19,99,12), (204,16,96,10), (189,16,96,10)]
            loft("slide", iron, [outline(x,z,w,h,c,d) for d,w,h,c in slot], True)
            plate("slot", gasket, x,z, 37,201,13, 190,194)
            pin("stud", iron, x,z-46, 11,193,209)
            bolt(x,z-46,208,14)
        # The two service covers have a recessed pull with a bright lower edge.
        plate("seam", gasket, s*768,-717, 787,68,14, 189,195)
        plate("hatch", paint, s*768,-717, 777,60,12, 194,203,4)
        plate("pull", iron, s*768,-715, 175,25,8, 201,207)
        plate("flange", bright, s*768,-726, 160,7,3, 205,211)
        for x in (422,1114):
            bolt(s*x,-717,203,10)
        plate("edge_inlay", "gold", s*1268,0, 14,202,5, 189,196,2)
        plate("drip", "gold", s*1060,746, 225,9,3, 218,220)
        bolt(s*1172,706,191)
    plate("intake", gasket, 0,-715, 647,60,17, 189,197)
    for i in range(-8,9):
        x = 35*i
        pressed("grille", cast, [(x-16,-738),(x-6,-738),(x+16,-692),(x+6,-692)],196,206)

    key = "camlock"
    shaft, stand = -178, 62

    def turned(name, mat, z, profile, n=12, closed=False):
        place(k.lathe(key+"_"+name, [(v*.001,r*.001) for v,r in profile],
                      *args(mat), seg=n, closed=closed), shaft,z,stand)

    turned("torque_tube", bright, 0, [(-935,0),(-935,26),(935,26),(935,0)],16)
    # Rolled liners stand proud of the saddle. The saddle returns to the
    # door on two flat feet and clears the spindle through its full arc.
    for z in (-721,76,721):
        plate("packing", gasket, shaft,z, 198,104,18, 0,7)
        plate("shoe", iron, shaft,z, 194,99,16, 5,17,4)
        turned("liner", gasket, z, [(-58,0),(-58,32),(-55,36),(55,36),(58,32),(58,0)])
        for s in (-1,1):
            turned("ferrule", bright, z+s*50, [(-5,34),(-5,38),(5,38),(5,34)],10,True)
        arch = [(86,16),(86,30),(54,30),(47,39)]
        arch += [(47*cos(i*pi/10), stand+47*sin(i*pi/10)) for i in range(11)]
        arch += [(-47,39),(-54,30),(-86,30),(-86,16),(-40,16),(-35,32)]
        arch += [(35*cos(i*pi/10), stand+35*sin(i*pi/10)) for i in range(10,-1,-1)]
        arch += [(35,32),(40,16)]
        loft("strap", cast, [[(shaft+x,z+t,d) for x,d in arch] for t in (-41,41)])
        for s in (-1,1):
            bolt(shaft+s*67,z,30,13)

    # Opposed forged noses rotate behind the keeper posts. Each post is
    # seated on the door, leaving the hook and its stop visible from the side.
    for s in (-1,1):
        plate("keeper", iron, shaft,s*926, 204,132,23, 0,22,5)
        for x in (-73,73):
            bolt(shaft+x,s*888,22)
        turned("thrust", cast, s*843, [(-23,0),(-23,33),(-18,39),(17,39),(23,33),(23,0)])
        turned("cam", iron, s*918, [(-41,0),(-41,30),(-32,38),(34,38),(41,31),(41,0)])
        nose = [(-26,897),(18,897),(60,927),(85,925),(93,947),
                (70,962),(41,962),(10,944),(-26,944)]
        pressed("hook", bright, [(shaft+s*x,s*z) for x,z in nose], 39,90)
        plate("stop", cast, shaft+s*52,s*969, 58,38,7, 20,106,6)
        plate("jaw", cast, shaft+s*52,s*944, 46,67,9, 89,112,5)
        pin("dog", bright, shaft+s*52,s*938, 11,110,116)

    # Folded lever with a fork over the pivot and a swaged grip at the tip.
    h = -468
    turned("hub", cast, h, [(-52,0),(-52,36),(-44,43),(44,43),(52,36),(52,0)],16)
    plate("fork", iron, -144,h, 132,85,19, 41,93,7)
    plate("web", cast, -177,h, 57,76,10, 89,114,3)
    plate("heel", cast, -144,h, 132,80,18, 109,124,5)
    pin("hinge", bright, -114,h, 19,88,132,12)
    pin("axle", iron, -114,h, 9,131,136,6)
    lever = [(-139,-17),(-121,-35),(-90,-35),(-27,-24),(256,-24),
             (275,-13),(275,13),(256,24),(-27,24),(-90,35),(-121,35),(-139,17)]
    pressed("lever", bright, [(x,h+y) for x,y in lever], 91,111)
    plate("swage", cast, 11,h, 158,27,11, 109,116,3)
    plate("rib", bright, 11,h, 135,12,4, 115,119,3)
    plate("grip", iron, 225,h, 110,61,13, 86,119,6)
    for x in (187,210,233,256):
        plate("knurl", cast, x,h, 9,46,3, 117,123,2)

    # A rotating catch bridges the folded lever. The wire seal closes around
    # the lower lug, with a hanging, crimped brass tail.
    plate("hasp_pad", gasket, 134,h, 117,227,19, 0,6)
    plate("hasp_plate", iron, 134,h, 113,222,18, 5,20,5)
    for s in (-1,1):
        for x in (102,166):
            bolt(x,h+85*s,20,10)
        # The closed handle rests on the lower stop under the spring catch.
        plate("lug", cast, 134,h+(50 if s>0 else -46.5), 54,47,8, 19,121,5)
    plate("hasp", bright, 134,h, 44,151,14, 118,136,4)
    pin("rivet", iron, 134,h+51, 15,135,144,12)
    pin("seal_eye", iron, 134,h-50, 12,134,146)
    wire = [(123,-48),(129,-40),(141,-40),(147,-48),(147,-68),(160,-101),(147,-103),(121,-66)]
    path = [(x*.001,-.140,(h+z)*.001) for x,z in wire]
    place(k.pipe("camlock_wire", path,.003,*args("gold"),seg=8,smooth=False,cyclic=True))
    pressed("seal", "gold", [(134,h-97),(166,h-88),(185,h-154),
                             (177,h-166),(154,h-160)],131,145)
    for z in (112,123):
        pin("crimp", iron, 156+(z-112)*.3,h-z, 3.5,144,146,6)

    for name, objects in groups.items():
        k.adopt(objects)
        print("[report]", name, k.extent(objects), k.tris(objects))
    k.report(ctx.part)
