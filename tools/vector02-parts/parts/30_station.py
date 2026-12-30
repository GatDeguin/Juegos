"""Emergency egress terminal. Detail dimensions below are in millimetres."""
from math import pi


def build(ctx):
    k, col = ctx.kit, ctx.col()
    spec = ctx.P["parts"][ctx.part]
    items = {item["id"]: item for item in spec["items"]}
    origin = spec["origin"]
    objects = []

    def mm(v):
        return tuple(n * .001 for n in v)

    def centre(item, dx=0, dy=0, dz=0):
        return tuple(a + b + c for a, b, c in zip(origin, items[item]["at"], mm((dx, dy, dz))))

    def put(obj, loc, chamfer=0, steps=1):
        obj.location = loc
        if chamfer:
            k.bevel(obj, chamfer * .001, steps)
        objects.append(obj)
        return obj

    def plate(item, label, mat, at=(0, 0, 0), size=None, edge=None, steps=1):
        data = items[item]
        shape = mm(size) if size else data["size"]
        radius = 1000 * data.get("bevel", 0) if edge is None else edge
        ob = k.box("station_" + label, shape, col, k.mat(mat))
        return put(ob, centre(item, *at), radius, steps)

    def turn(item, label, mat, x, z, profile, sides, ring=False):
        # Turn a stepped XZ fitting. Depth is measured toward the player.
        ob = k.lathe("station_" + label, [mm(pair) for pair in profile], col, k.mat(mat),
                     seg=sides, closed=ring)
        ob.rotation_euler.x = pi / 2
        return put(ob, centre(item, x, 0, z))

    # Split casting, compression seal and contrasting cable channels on the flanks.
    plate("case", "rear", "steel_dark", (0, 43, 0), (494, 60, 718), 18, 3)
    plate("case", "gasket", "rubber", (0, 9, 0), (481, 12, 705), 5, 2)
    plate("case", "casting", "pearl", (0, -34, 0), (500, 78, 724), steps=4)
    for side in (-1, 1):
        plate("case", "channel", "gunmetal", (side * 251, -30, 0), (10, 39, 517), 4, 2)
        plate("case", "conduit", "blue", (side * 260, -30, 0), (10, 22, 462), 4, 2)
        for h in (-226, 0, 226):
            plate("case", "coupler", "gold", (side * 262, -30, h), (14, 32, 26), 4, 2)

    # Raised seal, smoked face, bezel tabs and an inset band of eight lamps.
    plate("frame", "bezel", "paint_dark", steps=3)
    plate("lcd", "surround", "blue", (0, .75, 0), (370, 10.5, 283), steps=2)
    plate("lcd", "glass", "lens", (0, -2.5, 0), (352, 7, 265), 3, 2)
    for side in (-1, 1):
        plate("frame", "visor", "gunmetal", (0, -25, side * 153), (378, 16, 21), 6, 2)
        for q in (-1, 1):
            plate("frame", "clasp", "steel_bare", (q * 159, -29, side * 153),
                  (27, 15, 28), 4, 2)
    lamps = 8
    for i in range(lamps):
        plate("lcd", "status", "cyan" if i < 6 else "warm",
              ((i - 3.5) * 40, -8, -101), (31, 4, 10), 1)

    def symbol(label, outline):
        # A single continuous perimeter keeps both symbols readable at distance.
        n = len(outline)
        verts = [mm((x, depth, z + 17)) for depth in (-6, -11) for x, z in outline]
        faces = [tuple(range(n)), tuple(range(n, 2*n))]
        for i in range(n):
            j = (i + 1) % n
            faces.append((i, j, j+n, i+n))
        put(k.mesh("station_" + label, verts, faces, col, k.mat("cyan")), centre("lcd"), 1.3)

    symbol("cross", [(-116, 76), (-64, 76), (-64, 26), (-14, 26), (-14, -26),
                     (-64, -26), (-64, -76), (-116, -76), (-116, -26), (-166, -26),
                     (-166, 26), (-116, 26)])
    symbol("exit", [(13, 22), (82, 22), (53, 51), (82, 80), (162, 0),
                    (82, -80), (53, -51), (82, -22), (13, -22)])

    # Three bulkhead sockets with a machined lip and triangular pin arrangements.
    socket = items["socket"]
    for i in range(socket["count"]):
        x = (i - 1) * socket["dx"] * 1000
        turn("socket", "flange", "gunmetal", x, 0,
             [(-23, 0), (-23, 42.5), (-15, 42.5), (-10, 38), (-10, 0)], socket["segments"])
        turn("socket", "lip", "gold" if i == 1 else "steel_bare", x, 0,
             [(-10, 35), (15, 35), (17, 32), (21, 32), (23, 30), (23, 27),
              (20, 25), (-10, 25)], socket["segments"], True)
        turn("socket", "insert", "rubber", x, 0,
             [(-10, 0), (-10, 25), (8, 25), (8, 0)], socket["segments"])
        for px, pz in ((-12, -7), (12, -7), (0, 13)):
            turn("socket", "pin", "gold" if i != 1 else "steel_bare", x+px, pz,
                 [(8, 0), (8, 5), (17, 5), (19, 3), (19, 0)], 8)

    # Inclined louvres. The rear edge of each blade enters the black cassette.
    grille = items["grille"]
    plate("grille", "plenum", "rubber", (0, 5, 0), (382, 8, 137), 3, 2)
    for i in range(grille["vents"]):
        louvre = plate("grille", "louvre", "gunmetal", (0, -3, (i - 3) * 18),
                       (365, 10, 10), 1)
        louvre.rotation_euler.x = .39
    for side in (-1, 1):
        plate("grille", "brace", "steel_dark", (side * 96, -4, 0), (11, 10, 137), 2)
        x = side * items["bumper"]["dx"] * 1000
        # The open space under each grip reveals the pearl backing.
        for end in (-1, 1):
            plate("bumper", "anchor", "gunmetal", (x, 0, end * 98),
                  (36, 42, 50), steps=2)
            plate("bumper", "collar", "steel_bare", (x, -7, end * 69),
                  (32, 28, 12), 3, 2)
        plate("bumper", "grip", "gold", (x, -8, 0), (29, 26, 130), steps=3)

    screw = items["screws"]
    for side in (-1, 1):
        for end in (-1, 1):
            x, z = side * screw["dx"] * 1000, end * screw["dz"] * 1000
            turn("screws", "washer", "rubber", x, z,
                 [(-6, 0), (-6, 9.5), (-2, 9.5), (0, 8), (0, 0)], 12)
            turn("screws", "hex", "steel_bare", x, z,
                 [(0, 7.5), (5, 7.5), (6, 6.5), (6, 3.6), (0, 3.6)], 6, True)

    k.adopt(objects)
    k.report(ctx.part)
