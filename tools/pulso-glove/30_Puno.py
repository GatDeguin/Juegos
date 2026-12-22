"""Vega wrist cuff. All distances are in millimetres before export."""
from math import copysign, cos, dist, hypot, pi, sin, sqrt

import bpy


def _mesh(ctx, name, color, points, faces):
    data = bpy.data.meshes.new(name)
    data.from_pydata(points, [], faces)
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    return ctx.finish(obj, color, True)


def _sew(ctx, color, paths):
    """A tapered thread with both ends sinking into the fabric."""
    points, faces = [], []
    for surface, length, radius, height in paths:
        k = len(points)
        points.append(surface(-length / 2, 0, -.38))
        for u in (-length * .33, length * .33):
            for v, z in ((radius, -.14), (0, height + .18), (-radius, -.14)):
                points.append(surface(u, v, z))
        points.append(surface(length / 2, 0, -.38))
        for i in range(3):
            a, b = k + 1 + i, k + 1 + (i + 1) % 3
            faces.extend(((k, b, a), (a, b, b + 3, a + 3), (a + 3, b + 3, k + 7)))
    _mesh(ctx, 'Thread', color, points, faces)


def _panel(ctx, color, surface, sections):
    """Sweep a bevelled strip across the curved backing, from left to right."""
    points, faces = [], []
    for u, center, half, base, top, bevel in sections:
        k = len(points)
        for v, z in ((half, base), (half, top - bevel),
                     (half - bevel, top), (-half + bevel, top),
                     (-half, top - bevel), (-half, base)):
            points.append(surface(u, center + v, z))
        if k:
            for i in range(6):
                a, b = k + i, k + (i + 1) % 6
                faces.append((a - 6, b - 6, b, a))
    faces.extend((tuple(reversed(range(6))), tuple(range(k, k + 6))))
    _mesh(ctx, 'Applique', color, points, faces)


def _rounded(ctx, color, surface, center, width, height, base, top, radius, bevel, spans):
    half = width * .5
    # More sections near the four rolled corners, with a lower outer lip.
    body = half - radius
    xs = [-body + 2 * body * i / spans for i in range(spans + 1)]
    for r in (.55, .91, 1):
        x = body + r * radius
        xs.extend((-x, x))
    sections = []
    for x in sorted(xs):
        q = max(0, abs(x) - body)
        dy = radius - sqrt(max(0, radius ** 2 - q ** 2))
        dz = min(bevel, max(0, abs(x) - half + bevel))
        sections.append((center + x, 0, height * .5 - dy, base, top - dz, bevel))
    _panel(ctx, color, surface, sections)


def _wrap(ctx):
    """Three overlapping cotton turns, flaring into the cuff lining."""
    cuff, end, rx, rz = ctx.items['wrap']
    step = (cuff - end) / 3
    n = 28
    for turn, pigment in enumerate((0xcfc4ae, 0xe0d7c3, 0xc4b8a4)):
        y = end + turn * step
        lift = 1.05 * turn
        # Roll the visible lower lip under the preceding turn. The final
        # turn runs two millimetres into the leather at the mouth of the cuff.
        rows = [(y - (1.1 if turn else 0), -1.6),
                (y + .55 if turn else y + 1.45, .6),
                (y + step - .8, .9 if turn == 2 else .2),
                (cuff, 2.1) if turn == 2 else (y + step + 1.7, -1.25)]
        strip = ctx.loft(pigment, [(v, 0, 0, rx + lift + r, rz + lift + r)
                                    for v, r in rows], n, .95)
        for i, vertex in enumerate(strip.data.vertices):
            a = 2 * pi * (i % n) / n
            ripple = .41 * sin(3*a + .35*turn) + .24 * cos(8*a + turn)
            vertex.co.x += ripple * cos(a)
            vertex.co.z += ripple * sin(a)
            vertex.co.y += 1.08 * sin(a + .6*turn) + .29 * sin(5*a - .3*turn)


def build(ctx):
    spec = ctx.items
    ctx.loft(0x091c30, spec['sleeve'], 36)
    ctx.loft(0x09131d, [(-121, 0, 0, 59, 48), (-118, 0, 0, 69, 56),
                        (-116, 0, 0, 70, 57), (-114, 0, 0, 68, 55)], 32)
    _wrap(ctx)

    def profile(y):
        for a, b in zip(spec['strap'], spec['strap'][1:]):
            if a[0] <= y <= b[0]:
                t = (y - a[0]) / (b[0] - a[0])
                return [u + t * (v - u) for u, v in zip(a, b)]
        raise ValueError(y)

    # Press the seam lines in and let the binding swell just to either side.
    seams = spec['seams_y']
    rows = list(spec['strap'])
    for y, pressure in ((seams[0], -.45), (seams[0] + 2, .24), (-85, 0),
                        (-62, 0), (seams[1] - 2, .24), (seams[1], -.45)):
        row = profile(y)
        row[3] += pressure
        row[4] += pressure
        rows.append(row)
    rows.sort()
    n = 48
    strap = ctx.loft(0x102942, rows, n)
    for index, vertex in enumerate(strap.data.vertices):
        a = 2 * pi * (index % n) / n
        y = rows[index // n][0]
        # Bias wrinkles towards the side where the closure pulls the leather.
        pull = (.35 + .65 * cos(a) ** 2) * sin(pi * (y + 111) / 76)
        fold = pull * (.68 * sin(9 * a + y * .085) + .34 * cos(15 * a - y * .14))
        vertex.co.x += cos(a) * fold
        vertex.co.z += sin(a) * fold
        vertex.co.y += pull * (1.15 * sin(4 * a) + .46 * cos(11 * a + y * .06))
    for edge in ([(-113, 0, 0, 68, 55), (-111, 0, 0, 72.4, 59.8),
                  (-109, 0, 0, 71.2, 58.2)],
                 [(-37, 0, 1, 71, 57), (-35.5, 0, 1, 72.5, 58.5),
                  (-34, 0, 1, 69, 54)]):
        ctx.loft(0x84613d, edge, 40)

    # Space stitches by arc length on the two deformed rows. Their local X
    # follows the binding, Y spans the seam and Z points out of the glove.
    stitches = []
    for seam in seams:
        start = next(i for i, r in enumerate(rows) if r[0] == seam) * n
        ring = [tuple(strap.data.vertices[start + (-i % n)].co) for i in range(n + 1)]
        lengths = [dist(a, b) for a, b in zip(ring, ring[1:])]
        pitch = sum(lengths) / 68
        j, offset = 0, 0
        for i in range(68):
            s = (i + .5) * pitch - offset
            while s > lengths[j]:
                s -= lengths[j]
                offset += lengths[j]
                j += 1
            p, q = ring[j:j + 2]
            x, y, z = (a + (b - a) * s / lengths[j] for a, b in zip(p, q))
            dx, dz = q[0] - p[0], q[2] - p[2]
            norm = hypot(dx, dz)
            tx, tz = dx / norm, dz / norm

            def local(u, v, h, x=x, y=y, z=z, tx=tx, tz=tz):
                return x + tx*u - tz*h, y + v + .06*u, z + tz*u + tx*h

            stitches.append((local, pitch * (.71 + .025 * sin(i * 7)), .76,
                             spec['stitch_offset_mm']))
    _sew(ctx, 0xd9b98c, stitches)

    # Three layers of the badge share the curvature of the superellipse.
    cx, cy, cz, w, h, d = spec['crest']
    _, _, _, rx, rz = profile(cy)

    def badge(x, y, lift):
        drop = rz * (1 - (1 - abs(x / rx) ** (2 / .87)) ** (.87 / 2))
        return cx + x, cy + y, cz + lift - drop - .019 * y

    _rounded(ctx, 0x030e19, badge, 0, w, h, -d/2, d/2, 5.5, 1.15, 8)
    _rounded(ctx, 0xc18a45, badge, 0, w-5, h-5, 1.1, 3.6, 4.3, .78, 8)
    _rounded(ctx, 0x121c26, badge, 0, w-9, h-9, 2, 4.6, 3.2, .72, 8)

    def line(surface, x, y, level, vertical=False):
        def point(u, v, z):
            if vertical:
                return surface(x - v, y + u, level + z)
            return surface(x + u, y + v, level + z)
        return point

    hem = []
    for sign in (-1, 1):
        for i in range(14):
            hem.append((line(badge, (i - 6.5)*4.35, sign*18.8, 4.6), 3, .58, .38))
        for i in range(8):
            hem.append((line(badge, sign*31.6, (i - 3.5)*4.4, 4.6, True), 3, .58, .38))
    _sew(ctx, 0xc18a45, hem)

    # Joined chevron arms. Small changes in height break up the satin highlight.
    for y in (-6.5, 6.5):
        sections = []
        for i in range(-10, 11):
            x = 22 * i / 10
            height = 6.36 + .13 * (-1) ** i - (.85 if abs(i) == 10 else 0)
            sections.append((x, y + 6.3 - .575 * abs(x), 3.23, 4, height, .64))
        _panel(ctx, 0xe9c481, badge, sections)

    # Hook-and-loop tape peeks out from underneath the end of the strap.
    def closure(u, y, lift):
        a = .52 - u / 65
        _, _, z, rx, rz = profile(cy + y)
        x = rx * cos(a) ** .87
        z += rz * copysign(abs(sin(a)) ** .87, sin(a))
        return x + lift*cos(a), cy + y, z + lift*sin(a)

    _rounded(ctx, 0x030e19, closure, 0, 32, 57, -1.6, 1.38, 3, .65, 4)
    _rounded(ctx, 0x102942, closure, 10, 24, 60, -.95, 3.38, 4.7, 1, 4)
    loops = []
    for i in range(11):
        for x in (-12, -6.5):
            loops.append((line(closure, x, (i - 5)*4.8 + .3*sin(x), 1.38),
                          4.1, 1.03, .83))
    _sew(ctx, 0x27394c, loops)
    _sew(ctx, 0xd9b98c, [(line(closure, 1.4, i*4.75, 3.38, True), 3.5, .68, .5)
                         for i in range(-5, 6)])
