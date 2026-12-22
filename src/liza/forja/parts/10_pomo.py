"""Forged wheel with a flat ferrule seat and two chased brass rosettes."""
from math import acos, cos, pi, sin, tau


def wheel(ctx, spec):
    """Offset the arc and its chord together to round the cut edge, too."""
    radius, half, edge = spec["r"], spec["half_thickness"], spec["bevel"]
    z0 = spec["z_center"]
    height = spec["clip_flat_top"] - z0
    arc_steps, flat_steps = 56, 8
    n = arc_steps + flat_steps
    verts, faces = [], []
    # Sample a quarter round, with a short land to protect the flat face normal.
    lip = [(half, edge * 1.07)]
    for i in range(6):
        t = pi * i / 10
        lip.append((half - edge * (1 - cos(t)), edge * (1 - sin(t))))
    profile = [(-y, offset) for y, offset in lip] + [(0, 0)] + lip[::-1]
    for y, offset in profile:
        r, h = radius - offset, height - offset
        angle = acos(h / r)
        start = len(verts)
        for i in range(arc_steps + 1):
            a = angle + (tau - 2 * angle) * i / arc_steps
            # Subtle unevenness of the polished rim left by the hammer.
            ripple = sin(9 * a + y / edge) + 0.5 * sin(17 * a - y / edge)
            rr = r + edge * 0.021 * ripple * sin(pi * i / arc_steps) * (1 - offset / edge)
            verts.append((rr * sin(a), y, z0 + rr * cos(a)))
        for i in range(1, flat_steps):
            verts.append((r * sin(angle) * (2 * i / flat_steps - 1), y, z0 + h))
        if start:
            for i in range(n):
                j = (i + 1) % n
                faces.append((start - n + i, start - n + j, start + j, start + i))
    faces.extend([tuple(range(n)), tuple(range(start, start + n))])
    return ctx.kit.mesh("10_Wheel", verts, faces, ctx.col(), ctx.kit.mat("steel_bare"), smooth=True)


def leaves(ctx, spec, face):
    """A die-formed leaf, crowned along its centre and sunk into the backing."""
    root = spec["center_boss_r"]
    tip = spec["r"] - 1.6 * spec["brass_border"]
    rise = spec["relief"]
    verts, faces = [], []
    # Section along the stem, relative width, height of the central ridge.
    stations = [(-0.1, 0.18, 0.53), (0.10, 0.39, 0.78), (0.46, 0.86, 1),
                (0.67, 1, 0.94), (0.84, 0.81, 0.73), (1, 0.05, 0.28)]
    section = [(-1, -0.28), (-1, 0.16), (-0.85, 0.41), (0, 1),
               (0.85, 0.41), (1, 0.16), (1, -0.28)]
    n = len(section)
    for t, width, crown in stations:
        start = len(verts)
        for lateral, lift in section:
            verts.append((root + t * (tip - root), lateral * width * 0.77 * root,
                          face + rise * crown * lift))
        if start:
            for i in range(n):
                j = (i + 1) % n
                faces.append((start - n + i, start - n + j, start + j, start + i))
    faces.extend([tuple(range(n)), tuple(range(start, start + n))])
    k = ctx.kit
    leaf = k.mesh("10_Leaf", verts, faces, ctx.col(), k.mat("brass"), smooth=True)
    return k.join(k.radial(leaf, spec["petals"]), "10_Rosette")


def build(ctx):
    k = ctx.kit
    items = {obj["id"]: obj for obj in ctx.P["parts"][ctx.part]["items"]}
    body, medallion, groove = items["wheel"], items["roundels"], items["incision"]
    objs = [wheel(ctx, body)]
    radius = medallion["r"]
    border = medallion["brass_border"]
    inner = radius - border
    face = medallion["depth"] / 2
    boss, height = medallion["center_boss_r"], medallion["center_boss_height"]
    wire = groove["thickness"] / 2
    circle = [(wire * sin(tau * i / 8), groove["r"] + wire * cos(tau * i / 8)) for i in range(8)]
    for y in medallion["centersY"]:
        side = 1 if y > 0 else -1
        # Each insert overlaps its backing below the visible seam.
        dark = k.lathe("10_Field", [(-face * .75, 0), (-face * .75, inner + .2 * border),
                                    (face, inner + .2 * border), (face, 0)],
                       ctx.col(), k.mat("steel_dark"), seg=48)
        rim = k.lathe("10_Bezel", [(-face, inner), (-face, radius), (.60 * face, radius),
                                  (.91 * face, radius - .15 * border), (face, radius - .40 * border),
                                  (face, inner + .27 * border), (.87 * face, inner), (.52 * face, inner)],
                      ctx.col(), k.mat("brass"), seg=48, closed=True)
        peen = k.lathe("10_Peen", [(face + height * h, boss * r) for h, r in
                                [(-.3, 0), (-.3, .90), (.36, 1), (.55, 1), (.77, .88),
                                 (.94, .59), (1, .36), (1, 0)]], ctx.col(), k.mat("steel_bare"), seg=32)
        line = k.lathe("10_Incision", circle, ctx.col(), k.mat("steel_dark"), seg=64, closed=True)
        for ob in (dark, rim, peen, leaves(ctx, medallion, face), line):
            ob.rotation_euler.x = -side * pi / 2
            ob.location = (0, side * groove["seat_Y"] if ob == line else y, body["z_center"])
            objs.append(ob)
    k.adopt(objs)
    ctx.kit.report(ctx.part)
