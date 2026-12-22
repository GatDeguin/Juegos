"""Pulso. Bota izquierda de boxeo, en mm alrededor del tobillo."""

from math import cos, pi, sin, sqrt


def _mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def _add(a, d, t):
    return tuple(x + y * t for x, y in zip(a, d))


def _unit(v):
    r = sqrt(sum(x*x for x in v))
    return tuple(x/r for x in v)


def _direction(a, b):
    return _unit(_add(b, a, -1))


def _cross(a, b):
    x, y, z = a
    u, v, w = b
    return _unit((y*w - z*v, z*u - x*w, x*v - y*u))


def _at(rows, y):
    for a, b in zip(rows, rows[1:]):
        if a[0] <= y <= b[0]:
            return _mix(a, b, (y - a[0]) / (b[0] - a[0]))
    raise ValueError(y)


def _loft(ctx, rings, color, foot=False):
    """Closed profile sweep. Nonconvex foot outlines get radial fans."""
    n = len(rings[0])
    verts = [v for row in rings for v in row]
    faces, colors = [], []
    for j in range(len(rings) - 1):
        for i in range(n):
            a, b = j*n + i, j*n + (i + 1) % n
            faces.append((a, b, b+n, a+n))
            colors.append(color(j, i))
    for cap, ring in ((-1, 0), (len(rings)-1, len(rings)-1)):
        rim = list(range(ring*n, ring*n+n))
        if cap == -1:
            rim.reverse()
        if foot:
            center = tuple(sum(axis) / n for axis in zip(*rings[ring]))
            for i in range(n):
                faces.append((rim[i-1], rim[i], len(verts)))
                colors.append(color(cap, i))
            verts.append(center)
        else:
            faces.append(tuple(rim))
            colors.append(color(cap, 0))
    ctx.mesh(colors, verts, faces)


def _ribbon(ctx, path, normals, width, depth, color, twist=None, welt=False):
    """Sweep a tape, rolled lace or seam along the upper."""
    section = ((-1, -1), (1, -1), (1, 1), (-1, 1))
    if welt:
        section = ((0, -1), (1, .55), (-1, .55))
    elif twist:
        section = ((-.67, -1), (.67, -1), (1, 0), (.67, 1), (-.67, 1), (-1, 0))
    rings = []
    for i, (p, normal) in enumerate(zip(path, normals)):
        along = _direction(path[max(0, i-1)], path[min(i+1, len(path)-1)])
        side = _cross(normal, along)
        up = _cross(along, side)
        w = width
        if twist:
            a = twist[i]
            side = _add(tuple(x*cos(a) for x in side), up, sin(a))
            up = _cross(along, side)
            w *= (.68, 1, 1.08, .96, .68)[i]
        rings.append([_add(_add(p, side, s*w/2), up, h*depth/2)
                      for s, h in section])
    _loft(ctx, rings, lambda j, i: color)


# Half last from the toe to the heel. The medial arch is cut in on -X.
_LAST = [(0, 1), (.225, .989), (.44, .955), (.65, .897),
         (.83, .789), (.955, .635), (1, .44), (.978, .23),
         (.927, .018), (.88, -.19), (.855, -.41), (.84, -.61),
         (.78, -.757), (.655, -.876), (.48, -.95), (.254, -.988), (0, -1)]


def _profile(row, sweep=0, tongue=False):
    y, cx, cz, rx, rz = row
    foot = max(0, min(1, (56 - y) / 114))
    if tongue:
        # The two stays draw together under tension at the ankle. The tongue
        # drifts outwards a little as it passes over the instep.
        _, gap, drift = _at([(-94, .45, 0), (-24, .45, 0), (10, .405, 1.5),
                             (35, .39, 2.8), (56, .365, 2), (80, .397, 0),
                             (114, .39, -1), (152, .428, 1.5), (193, .41, 0),
                             (223, .41, 0)], y)
    ring = []
    for i in range(-16, 16):
        k = abs(i)
        sign = -1 if i < 0 else 1
        u, v = _LAST[k]
        if sign < 0:
            u -= {7: .03, 8: .087, 9: .117, 10: .08, 11: .035}.get(k, 0)
        else:
            v -= {1: .006, 2: .014, 3: .034, 4: .04, 5: .024}.get(k, 0)
        # Sweep the quarter seams toward the heel as they climb the shaft.
        phi = k + (sweep * sin(pi*(k-3)/12) if k > 3 else 0)
        a = phi*pi/16
        x, z = _mix((sin(a), cos(a)), (u, v), foot)
        height = y
        if tongue:
            if k <= 3:
                t = max(0, min(1, (y+58) / 34, (223-y) / 10))
                x, z = _mix((x, z), ((0, .59*gap, gap, gap+.146)[k] + sign*drift/rx,
                            1 - (0, 3, 5, 15)[k]/rz), t)
            else:
                # Pare back the quarters between the prescribed stations.
                # Small alternating folds gather behind the flexing ankle.
                waist = max(0, min(1, (y+24)/59, (223-y)/30))
                pinch = {35: 3.5, 80: 4.5, 152: 1.7}.get(y, 0)
                x *= 1 - waist*.105*abs(z) - pinch/rx
                z *= 1 - waist*.07*abs(x) - pinch/rz
                if y in (35, 56, 80):
                    height += sign*sin(a)*cos(a)*{35: 9, 56: 14, 80: -8}[y]
            # A lower Achilles notch, swept down from the padded side wings.
            height -= _notch(k) * max(0, min(1, (y-114)/70))
        ring.append((cx + sign*x*rx, height, cz + z*rz))
    return ring[16:] + ring[:16]


def _notch(k):
    return max(0, (k-2)*.8) + 14 * max(0, (k-10)/6)**2


def _eyelet(ctx, p, tangent, normal):
    up = _cross(normal, tangent)
    rings = []
    for r, h in ((8.4, -5), (8.4, 2), (4.8, 2.7)):
        c = _add(p, normal, h)
        rings.append([_add(_add(c, tangent, r*cos(a*pi/3)), up, r*sin(a*pi/3))
                      for a in range(6)])
    _loft(ctx, rings, lambda j, i: 'gold' if j in (0, 1) else 'ink')


def build(ctx):
    sole, upper = ctx.items['sole'], ctx.items['upper']
    ys = [ctx.items['sole_y'], -116, -107, -97, -93, -86]
    edge = ['rubber', 'rubber', 'ink', 'gold', 'dark']
    _loft(ctx, [_profile(_at(sole, y)) for y in ys],
          lambda j, i: edge[j] if 0 <= j < len(edge) else 'rubber', foot=True)

    # The tongue shares the shell's front vertices, so it deforms with the shaft.
    ys = [-94, -58, -36, -24, 10, 35, 56, 80, 114, 152,
          184, 189, 193, 213, 223]
    sweep = [0, 0, -.3, -.7, -1.25, -1.1, -.8, -.25, .48, 1.2,
             1.5, 1.5, 1.5, 1.3, .6]
    shell = [_profile(_at(upper, y), s, True) for y, s in zip(ys, sweep)]
    # Roll the cuff into a 67 mm circular throat centered on the shin axis.
    collar = [[(x, y - _notch(min(i, 32-i)), z)
               for i, (x, y, z) in enumerate(_profile((h, 0, 0, r, r)))]
              for h, r in ((222, 67), (178, 61))]

    def leather(j, i):
        if j < 0 or j >= len(ys)-1:
            return 'ink'
        y, k = ys[j], min(i, 31-i)
        if y >= 184:
            return {184: 'gold', 189: 'ink', 193: 'shadow', 213: 'ink'}[y]
        if y < -58:
            return 'dark' if k >= 11 else 'ink'
        if k >= 14:
            return 'shadow' if k == 15 else 'dark'
        if k >= 9:
            return 'ink' if k < 12 else 'dark'
        if k < 4:
            if y < -36:
                return 'ink'
            return ('dark', 'ink', 'ink', 'shadow')[k]
        return 'club' if k < 8 else 'shadow'

    _loft(ctx, shell + collar, leather, foot=True)

    def point(i, y):
        return _at([(h, *row[i]) for h, row in zip(ys, shell)], y)[1:]

    def frame(i, y):
        across = _direction(point(i-1, y), point(i+1, y))
        up = _direction(point(i, y-1), point(i, y+1))
        return point(i, y), across, _cross(across, up)

    # Lace rows are farther apart vertically once the vamp turns up the ankle.
    heights = [(-21, -20), (-7, -5), (10, 12), (33, 35),
               (64, 62), (97, 101), (135, 132), (173, 176)]
    assert len(heights) == ctx.items['laces'] + 1
    for pair in heights:
        for side, y in zip((-1, 1), pair):
            _eyelet(ctx, *frame(side*2, y))
    for j, (lower, upper_pair) in enumerate(zip(heights, heights[1:])):
        for side, low, high in zip((-1, 1), lower, upper_pair[::-1]):
            over = (side == 1) == (j % 2 == 0)
            path, normals = [], []
            slack = sin(j*1.9 + side)
            for i in range(5):
                y = low + i*(high-low)/4 + (0, 1, 1.7, .7, 0)[i]*slack
                p, _, normal = frame(side*(2-i), y)
                lift = (1, 8.5, 12+slack, 9, 1) if over else (.4, 3.6, 3.7, 3.5, .4)
                path.append(_add(p, normal, lift[i]))
                normals.append(normal)
            twist = (.3*side, -.24*slack, .12*slack, .23*slack, -.36*side)
            _ribbon(ctx, path, normals, 9.4 + slack*.55, 5.2, 'cream', twist)

    # The bottom bar sits further toward the toe than the first cross.
    path, normals = [], []
    for i, y in zip(range(-2, 3), (-21, -23, -23.5, -22, -20)):
        p, _, n = frame(i, y)
        path.append(_add(p, n, 1 if abs(i) == 2 else 4))
        normals.append(n)
    _ribbon(ctx, path, normals, 8, 4, 'cream')

    def trim(samples, width):
        path, normals = [], []
        for i, y in samples:
            p, _, n = frame(i, y)
            path.append(p)
            normals.append(n)
        _ribbon(ctx, path, normals, width, 5, 'gold', welt=width <= 4)

    for side in (-1, 1):
        trim([(side*8, y) for y in ys[1:11]], 4)
        for y in (96, 112):
            trim([(side*5, y), (side*6, y+13), (side*7, y)], 8)
    trim([(i, -36) for i in range(-4, 5)], 3)

    # Padded end of the tongue, free above the top pair of eyelets.
    tab = []
    for y, width, front, back in [(174, 24, 84, 72), (190, 28, 94, 72),
                                  (220, 29, 95, 72), (228, 28, 93, 73),
                                  (233, 24, 89, 77)]:
        tab.append([(x*width, y, z) for x, z in
                    [(0, front), (.82, front-2), (1, front-4), (1, back+3),
                     (.82, back), (0, back-1), (-.82, back), (-1, back+3),
                     (-1, front-4), (-.82, front-2)]])
    _loft(ctx, tab, lambda j, i: 'ink' if i in (0, 9) else 'dark')
    for y in (195, 206):
        _ribbon(ctx, [(-17, y, 93), (0, y+9, 95), (17, y, 93)],
                [(0, 0, 1)]*3, 6, 4, 'gold')

    # The top pair ties into a short, asymmetric bow against the tongue.
    def tie(points, width):
        _ribbon(ctx, points, [(0, 0, 1)]*len(points), width, 5, 'cream')

    tie([point(-2, heights[-1][0]), (-16, 171, 90), (4, 171, 97),
         (20, 174, 91), point(2, heights[-1][1])], 8)
    tie([(8, 172, 96), (21, 178, 96), (38, 178, 96), (46, 170, 94),
         (39, 162, 97), (22, 163, 102), (4, 171, 106), (-14, 177, 101),
         (-31, 176, 92), (-37, 168, 88), (-27, 161, 94), (-12, 163, 96),
         (0, 170, 95)], 7)
    tie([(1, 162, 94), (2, 164, 104), (4, 170, 108), (6, 178, 104),
         (7, 180, 93)], 12)

    # Short lockstitches, each buried into the rolled cuff at both ends.
    for i in range(-16, 16):
        if -2 <= i < 2:
            continue
        a, b = point(i, 204), point(i+1, 204)
        normal = _cross(_direction(a, b), (0, 1, 0))
        p, q = _mix(a, b, .19), _mix(a, b, .81)
        _ribbon(ctx, [p, q], [normal, normal], 2, 3, 'gold', welt=True)
