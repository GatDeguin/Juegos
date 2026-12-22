"""Pulso trunks. Closed seat, gathered elastic and embroidered patches, in mm."""
from math import cos, sin, sqrt, tau


def _between(a, b, y):
    t = (y - a[0]) / (b[0] - a[0])
    return tuple(u + (v - u) * t for u, v in zip(a, b))


def _cloth(ctx):
    spec = ctx.items
    seat, belt = spec['seat'], spec['belt']
    n = spec['pleats']
    vertices, faces, colors = [], [], []
    previous = []

    def face(color, *indices):
        colors.append(color)
        faces.append(indices)

    def row(profile, color, folds=0, lift=0, rib=None):
        """Three samples per gather at each crest, one at each line of stitching."""
        y, cx, cz, rx, rz = profile
        count = n if rib is None else 3 * n
        current = list(range(len(vertices), len(vertices) + count))
        for i in range(count):
            a = tau * i / count
            r, h = lift, y
            if folds:
                # Keep the four pattern marks on each station at the nominal
                # radius, and gather the loose satin between those marks.
                phase = a * (n // 4) + .014 * y + .65 * sin(3*a + .018*y)
                ease = min(1, 3*abs(sin(2*a)))
                r += ease * folds * (.73 * sin(phase) + .27 * sin(8*a + y*.043))
            if rib is not None:
                # Draw the fabric tight under the badge. Offset neighbouring
                # peaks a little so folds wander across the six elastic rows.
                badge = spec['badge_front' if cos(a) >= 0 else 'badge_back']
                pull = min(1, max(0, (abs(rx*sin(a)) - badge[3]*.5) / 28))
                phase = 7*a + .73*rib
                a += (0, -.012, -.007)[i % 3]
                a += .006 * sin(phase) + .003 * cos(16*a - .41*rib)
                pleat = (-6.5, 4.5, 2.0)[i % 3]
                r += 1.3 + pull * (1.3 + pleat*(1 + .21*sin(phase) + .13*cos(17*a)))
                h += .85 * sin(8*a + .48*rib) + .58 * cos(15*a - .54*rib)
            elif belt[1][0] < y < belt[2][0]:
                h += .71 * sin(9*a + y*.04) + .45 * cos(13*a + y*.02)
            vertices.append((cx + (rx + r)*sin(a), h, cz + (rz + r)*cos(a)))

        if not previous:
            face(color, *reversed(current))
        elif count == len(previous):
            for j in range(count):
                face(color, previous[j-1], previous[j], current[j], current[j-1])
        else:
            # Each wide stitch interval meets two flanks and a crown.
            rising = count > len(previous)
            seam, crest = (previous, current) if rising else (current, previous)
            for j in range(n):
                a, b = seam[j-1], seam[j]
                c, d, e, f = (crest[3*j + k] for k in (-3, -2, -1, 0))
                for strip in ((a, d, c), (a, b, e, d), (b, f, e)):
                    face(color, *(strip if rising else strip[::-1]))
        previous[:] = current

    # Finish the gathers before the hidden seam. Turn back under the elastic
    # without splitting either the vertex loop or the normals at the join.
    row(seat[0], 'club')
    row(seat[1], 'club', folds=5)
    row(seat[2], 'club', folds=11)
    row(_between(*seat[-2:], -38), 'club', folds=10)
    row(_between(*seat[-2:], belt[0][0]), 'club')
    row(seat[-1], 'shadow')
    row(seat[-1], 'shadow', lift=1.2)
    row(belt[0], 'ink')
    low, high = spec['trimY']
    row(_between(*belt[:2], 2*low - belt[1][0]), 'dark', lift=1.1)
    row(belt[1], 'gold')

    ribs = spec['ribs']
    pitch = (belt[2][0] - belt[1][0]) / ribs
    for i in range(ribs):
        y = belt[1][0] + pitch*i
        row(_between(*belt[1:3], y + pitch*.48), 'dark', rib=i)
        if i < ribs - 1:
            row(_between(*belt[1:3], y + pitch - 1.1), 'dark', lift=-1.4)
            row(_between(*belt[1:3], y + pitch + 1.1), 'ink', lift=-1.4)
    row(belt[2], 'dark')
    row(_between(*belt[2:4], high-3), 'ink', lift=1.2)
    row(_between(*belt[2:4], high+3), 'gold', lift=1.2)
    row(belt[3], 'dark')
    row(belt[4], 'dark')
    row(belt[5], 'ink')
    face('ink', *previous)
    ctx.mesh(colors, vertices, faces)


def _patch(ctx, badge, side):
    cx, cy, cz, width, height = badge
    belt = ctx.items['belt']
    _, _, _, rx, rz = _between(*belt[1:3], cy)

    def point(x, y, lift):
        # Rotate the back patch 180 degrees about Y to preserve the winding.
        drop = rz * (1 - sqrt(1 - (x/rx)**2))
        taper = (belt[2][4] - belt[1][4]) / (belt[2][0] - belt[1][0])
        return cx + side*x, cy + y, cz + side*(lift + taper*y - drop)

    # Carry the curve across the front and the back of the appliqué. The
    # rolled edge is bound with narrow gold braid over a dark welt.
    points, faces, colors = [], [], []
    for inset, lift, pigment in ((0, -4, 'ink'), (0, 3, 'ink'), (2, 5, 'dark'),
                                 (5, 5.4, 'gold'), (6, 4.8, 'ink')):
        w, h = width*.5 - inset, height*.5 - inset
        xs = [-w] + [(w-7)*i/3 for i in range(-3, 4)] + [w]
        edge = [(x, -h + (6 if abs(x) == w else 0)) for x in xs]
        loop = edge + [(-x, -y) for x, y in edge]
        start, size = len(points), len(loop)
        points.extend(point(x, y, lift) for x, y in loop)
        if start:
            for i in range(size):
                a, b = start + (i-1) % size, start + i
                faces.append((a-size, b-size, b, a))
                colors.append(pigment)
    for i in range(len(xs)-1):
        a, b = size-1-i, size-2-i
        faces.extend(((a, b, i+1, i), (start+i, start+i+1, start+b, start+a)))
        colors.extend(('ink', 'dark'))
    ctx.mesh(colors, points, faces)

    # Tapered stitches, with their lower edges buried in the cloth.
    points, faces = [], []
    for vertical in (False, True):
        length, span = (height, width) if vertical else (width, height)
        count = round((length - 26) / 10.5)
        pitch = (length - 26) / count
        for sign in (-1, 1):
            for i in range(count):
                x, y = (i + .5 - count*.5)*pitch, sign*(span*.5 - 9)
                k = len(points)
                for du, dv, lift in ((-pitch*.35, 0, 4.35), (0, -1.45, 4.35),
                                     (pitch*.35, 0, 4.35), (0, 1.45, 4.35),
                                     (0, 0, 6.3)):
                    u, v = x + du, y + dv + .04*du
                    points.append(point(-v, u, lift) if vertical else point(u, v, lift))
                faces.append((k+3, k+2, k+1, k))
                for j in range(4):
                    faces.append((k+j, k+(j+1)%4, k+4))
    ctx.mesh('gold', points, faces)

    # Each chevron has a continuous mitred ridge with a raised upper thread.
    for offset in (-.11, .11):
        points, colors, faces = [], [], []
        for i in range(-2, 3):
            x = width*.145*i
            y = height*(offset + .125*(1-abs(i)))
            k = len(points)
            for v, z in ((-.067, 3), (.067, 3), (.067, 7), (.036, 8.5), (-.067, 7)):
                points.append(point(x, y + height*v, z))
            if k:
                for j in range(5):
                    a, b = k+j, k+(j+1)%5
                    faces.append((a-5, b-5, b, a))
                    colors.append('cream' if j == 2 else 'gold')
        faces.extend((tuple(reversed(range(5))), tuple(range(k, k+5))))
        colors.extend(('gold', 'gold'))
        ctx.mesh(colors, points, faces)


def build(ctx):
    _cloth(ctx)
    _patch(ctx, ctx.items['badge_front'], 1)
    _patch(ctx, ctx.items['badge_back'], -1)
