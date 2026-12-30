"""Vector Zero 0.2, face-mounted optical unit. Profiles look along -Y."""
from math import pi

from mathutils import Vector


def build(ctx):
    k, col = ctx.kit, ctx.col()
    spec = ctx.P["parts"][ctx.part]
    parts = {p["id"]: p for p in spec["items"]}
    origin = Vector(spec["origin"])
    prefix = spec["prefix"] + "_"

    def centre(p, x=0, z=0):
        return origin + Vector(p["at"]) + Vector((x, 0, z))

    def plate(key, colour, steps):
        p = parts[key]
        w, d, h = (n / 2 for n in p["size"])
        b = p["bevel"]
        # The shell shoulders meet the mounting plate at a shallow angle.
        a = 2.7 * b
        section = [(-w+a, h), (w-a, h), (w, h-a), (w, -h+a),
                   (w-a, -h), (-w+a, -h), (-w, -h+a), (-w, h-a)]
        vertices = [(x, y, z) for y in (-d, d) for x, z in section]
        faces = [(i, (i+1) % 8, 8+(i+1) % 8, 8+i) for i in range(8)]
        faces.extend([tuple(range(8)), tuple(range(8, 16))])
        ob = k.mesh(prefix+key, vertices, faces, col, k.mat(colour))
        ob.location = centre(p)
        if key == "shell":
            ob.data.materials.append(k.mat("steel_dark"))
            for face in ob.data.polygons:
                if abs(face.normal.x) > .9:
                    face.material_index = 1
        k.bevel(ob, b, steps)
        k.adopt(ob)

    def optic(p, label, x, z, profile):
        # Each row gives outer radius, fraction of depth, and the material
        # up to the next row. A common surface avoids stacked hidden flanges.
        depth = p["size"][1]
        n = p.get("segments", 12)
        coords = [(depth * (t - .5), r) for r, t, _ in profile]
        names = list(dict.fromkeys(key for _, _, key in profile[:-1]))
        ob = k.lathe(prefix+label, coords, col, k.mat(names[0]), seg=n)
        for name in names[1:]:
            ob.data.materials.append(k.mat(name))
        for face in ob.data.polygons:
            face.material_index = names.index(profile[face.index // n][2])
        ob.rotation_euler.x = pi / 2
        ob.location = centre(p, x, z)
        return ob

    plate("shell", "pearl", 4)
    plate("mask", "paint_dark", 3)
    eye = parts["eye"]
    a, b, c, d, e = eye["rings"]
    k.adopt(optic(eye, "eye", 0, 0, [
        (0, 0, "rubber"), (a, 0, "rubber"), (a, .20, "gunmetal"),
        (a*.95, .33, "gunmetal"), (a*.95, .69, "steel_bare"),
        (a*.90, .80, "steel_dark"), (b, .80, "steel_bare"),
        (b*.94, .69, "rubber"), (b*.94, .54, "rubber"),
        (c, .54, "steel_bare"), (c, .74, "steel_bare"),
        (c*.93, .81, "gunmetal"), (d, .81, "lens"),
        (d*.96, .73, "red"), (e, .78, "lens"),
        (e*.81, .88, "lens"), (e*.47, .96, "lens"), (0, 1, None)
    ]))

    pair, vent, bolt = (parts[key] for key in ("pair", "vents", "screws"))
    screws, slats = [], []
    for sign, side in ((-1, "L"), (1, "R")):
        # Common machined collars, two different focal lengths and coatings.
        r = pair["size"][0] / 2
        pupil = .59 if sign < 0 else .38
        k.adopt(optic(pair, "sensor_"+side, sign * pair["dx"], 0, [
            (0, 0, "gunmetal"), (r, 0, "gunmetal"),
            (r, .50, "steel_bare"), (r*.88, .75, "steel_dark"),
            (r*.79, .75, "rubber"), (r*.75, .55, "rubber"),
            (r*(pupil+.12), .55, "blue" if sign < 0 else "gold"),
            (r*pupil, .66, "lens"), (r*pupil*.78, .81, "lens"),
            (r*pupil*.42, .95, "lens"), (0, 1, None)
        ]))
        for up in (-1, 1):
            r = bolt["size"][0] / 2
            screw = optic(bolt, "socket", sign * bolt["dx"], up * bolt["dz"], [
                (0, 0, "gunmetal"), (r, 0, "gunmetal"),
                (r, .77, "steel_bare"), (.79*r, 1, "steel_bare"),
                (.50*r, 1, "steel_dark"), (.50*r, .63, "rubber"), (0, .63, None)
            ])
            # Two vertices per side of a broached hexagonal recess.
            for v in screw.data.vertices:
                if abs(v.co.xy.length - .5*r) < 1e-7 and v.index % 2:
                    v.co.x *= .8660254
                    v.co.y *= .8660254
            screws.append(screw)

        w, depth, h = vent["size"]
        pt = centre(vent, sign * vent["dx"])
        base = k.box(prefix+"pocket", (w, depth*.44, h), col, k.mat("rubber"),
                     pt + Vector((0, depth*.28, 0)))
        slats.append(k.bevel(base, depth*.17, 1))
        pitch = w / vent["slats"]
        for i in range(vent["slats"]):
            blade = k.box(prefix+"fin", (pitch*.53, depth*.56, h*.86),
                          col, k.mat("gunmetal"))
            blade.location = pt + Vector((pitch*(i+.5)-w/2, -depth*.22, 0))
            blade.rotation_euler.y = sign*.21
            slats.append(k.bevel(blade, depth*.19, 1))
    k.adopt(k.join(slats, prefix+"vents"))
    k.adopt(k.join(screws, prefix+"screws"))
    k.report(ctx.part)
