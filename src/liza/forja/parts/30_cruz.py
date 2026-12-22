"""Guard of the Liza sword. The game attaches its blade at the root."""

from math import pi, radians


def loft(ctx, name, rings, material, bevel, angle=30, polish=False):
    """Closed parallel sections with a narrow highlight along each arris."""
    n = len(rings[0])
    verts = [v for ring in rings for v in ring]
    faces = [tuple(reversed(range(n))), tuple(range(len(verts) - n, len(verts)))]
    for start in range(0, len(verts) - n, n):
        for i in range(n):
            a, b = start + i, start + (i + 1) % n
            faces.append((a, b, b + n, a + n))
    kit = ctx.kit
    ob = kit.mesh(name, verts, faces, ctx.col(), kit.mat(material))
    kit.bevel(ob, bevel, segments=3)
    ob.modifiers[-1].angle_limit = radians(angle)
    if polish:
        # Average normals across the narrow bevels, keeping the actual forged
        # facets. A split normal on every bevel segment gives a banded glint.
        for poly in ob.data.polygons:
            poly.use_smooth = True
        ob.modifiers[-1].harden_normals = False
    return ob


def socket(ctx, core):
    # Octagonal shoulders, with an unbroken flat across the ferrule seat.
    x, y = core["x_half"], core["y_half"]
    bottom, top = core["z"]
    c = core["bevel"] * 2
    outline = [(-x+c, bottom), (x-c, bottom), (x, bottom+c), (x, top-c),
               (x-c, top), (-x+c, top), (-x, top-c), (-x, bottom+c)]
    # Roll the top into the outer edges. The central land for the blade and
    # the full underside of the grip remain flat.
    rings = []
    for v in (-y, -.72*y, -.5*y, .5*y, .72*y, y):
        fall = core["bevel"] * 1.5 * max(0, abs(v)/y - .5)**2
        rings.append([(u, v, w-fall if w == top else w) for u, w in outline])
    return loft(ctx, "Cruz_Asiento", rings, "steel_bare", core["bevel"], polish=True)


def quillon(ctx, spec, sign):
    # A low rib on both sides divides the web into two long planished facets.
    profile = [(.33, 1), (.77, .63), (1, .12), (1, -.12), (.77, -.63), (.33, -1),
               (-.33, -1), (-.77, -.63), (-1, -.12), (-1, .12), (-.77, .63), (-.33, 1)]
    stations = spec["stations_x_z_halfY_halfZ"]
    width = spec["bevel"]
    rings = []

    def section(station, dent=0):
        x, z, ry, rz = station
        row = []
        for i, (u, v) in enumerate(profile):
            # Small, local hammer flats. Preserve the silhouette and the centre rib.
            inset = dent * width if i in (1, 10) else 0
            row.append((sign*x, u*(ry-inset), z+v*rz))
        rings.append(row)

    for i, station in enumerate(stations):
        section(station)
        if i == 1:
            t = .36 if sign > 0 else .69
            for f, d in ((t-.1, 0), (t, .34), (t+.075, .21), (t+.16, 0)):
                section([a + (b-a)*f for a, b in zip(station, stations[i+1])], d)
    return loft(ctx, "Cruz_Gavilan_" + ("D" if sign > 0 else "I"), rings,
                "steel_bare", width, angle=26, polish=True)


def escutcheons(ctx, spec):
    kit = ctx.kit
    x, z = spec["width"]/2, spec["height"]/2
    center, face, h = spec["z_center"], spec["y_faces"][1], spec["relief"]
    r, rise = spec["pin_radius"], spec["pin_height"]

    def diamond(scale, depth):
        return [(u*scale, face+h*depth, center+v*scale)
                for u, v in ((x, 0), (0, z), (-x, 0), (0, -z))]

    bed = loft(ctx, "Cruz_Engaste", [diamond(1, -.25), diamond(1, .31)],
               "steel_dark", h*.12)
    plaque = loft(ctx, "Cruz_Losange",
                  [diamond(.91, .13), diamond(.91, .58), diamond(.73, 1)],
                  "brass", h*.10, angle=15)
    # A peened head on a dark witness ring, with the pin shank buried in the plaque.
    pin = kit.lathe("Cruz_Remache", [(rise*a, r*b) for a, b in (
        (-.32, 0), (-.32, .97), (.10, 1), (.34, .99), (.58, .89),
        (.80, .68), (.95, .4), (1, .19), (1, 0))], ctx.col(), kit.mat("steel_bare"), seg=24)
    collar = kit.lathe("Cruz_Cerco", [(rise*a, r*b) for a, b in (
        (-.18, .91), (-.18, 1.23), (.055, 1.23), (.15, 1.15), (.15, .91))],
        ctx.col(), kit.mat("steel_dark"), seg=24, closed=True)
    for ob in (pin, collar):
        ob.rotation_euler.x = -pi/2
        ob.location = (0, face+h, center)
    mirrored = []
    for ob in (bed, plaque, pin, collar):
        pair = kit.radial(ob, len(spec["y_faces"]))
        if ob.modifiers:
            pair[1].modifiers[-1].angle_limit = ob.modifiers[-1].angle_limit
        mirrored.extend(pair)
    return mirrored


def build(ctx):
    items = {item["id"]: item for item in ctx.P["parts"][ctx.part]["items"]}
    objects = [socket(ctx, items["core"])]
    arms = items["quillons"]
    objects.extend(quillon(ctx, arms, (-1)**i) for i in range(arms["count"]))
    objects.extend(escutcheons(ctx, items["inlay"]))
    ctx.kit.adopt(objects)
    ctx.kit.report(ctx.part)
