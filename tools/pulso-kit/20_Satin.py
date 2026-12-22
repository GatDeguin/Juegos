"""Left boxing trunk, in the local frame of the thigh. The game mirrors it."""

from math import asin, cos, exp, pi, sin


# From the side braid towards the inseam. Each crease has a cloth column,
# angles at the cuff and hip, relative depth, height of greatest tension
# and a falloff length in mm. The two panels share one final inside crease.
_FRONT = (
    (6, .48, .32, .60, -354, 105),
    (11, .94, .60, .89, -235, 151),
    (18, 1.59, .97, .56, -381, 130),
    (24, 2.03, 1.42, 1.00, -284, 163),
    (30, 2.59, 2.14, .67, -177, 97),
    (35, 2.86, 2.69, .55, -349, 110),
)
_BACK = (
    (6, .40, .35, .40, -215, 97),
    (11, .91, .72, .67, -375, 138),
    (18, 1.47, 1.09, 1.00, -238, 116),
    (24, 1.92, 1.44, .43, -345, 102),
    (30, 2.55, 1.86, .93, -299, 149),
    (35, 2.90, 2.59, .67, -206, 124),
)


def _ease(t):
    t = min(1, max(0, t))
    return t * t * (3 - 2 * t)


def _profile(panel, y):
    for a, b in zip(panel, panel[1:]):
        if y <= b[0]:
            t = max(0, (y - a[0]) / (b[0] - a[0]))
            return tuple(u + t * (v - u) for u, v in zip(a[1:], b[1:]))
    return panel[-1][1:]


def _drape(creases, column, edge, y):
    # Follow the diagonal grain with the topology. Troughs stay on the same
    # columns as the leg moves. A broad shoulder eases into a tighter return.
    rise = _ease((y + 433) / 316)
    start, left, depth = 3, edge, 0
    for end, foot, waist, strength, peak, length in creases:
        right = foot + rise * (waist - foot)
        next_depth = strength * exp(-((y - peak) / length) ** 2)
        if column <= end:
            u = (column - start) / (end - start)
            crest = .37 + .17 * (depth - next_depth)
            roll = .57 * depth + .19 * next_depth
            if u < crest:
                fold = -depth + (roll + depth) * _ease(u / crest)
            else:
                fold = roll - (roll + next_depth) * _ease((u - crest) / (1 - crest))
            return left + (right - left) * u, fold
        start, left, depth = end, right, next_depth


def _seat(x, y):
    # Shear the upper cross-section into the seat. Fill out the inner
    # quadrant and draw in the outer one without moving the side seam.
    weight = _ease((y + 206) / 97) * _ease((50 - y) / 63)
    if x < 0:
        return weight * -x * (58 - 140 * x) / (1 + (x / .54) ** 4)
    return weight * (19 * (exp(-3 * x) - 1) + 8 * _ease((x - .18) / .58)) * _ease((1 - x) / .12)


def build(ctx):
    spec = ctx.items
    panel = spec["panel"]
    bottom, top = panel[0][0], panel[-1][0]
    hem, band = spec["hem"], spec["outer_band_mm"] / 2
    assert spec["folds"] == len(_FRONT) + len(_BACK) + 1
    half = 40
    n = 2 * half
    inseam = (half, pi, pi, .69, -253, 141)
    panels = {-1: _BACK + (inseam,), 1: _FRONT + (inseam,)}

    # Height, allowance at the rolled edge and facing to the next ring.
    # First two rows turn back inside the opening.
    rows = [
        (bottom, -58, "shadow"),
        (bottom, -8, "dark"),
        (bottom, -2, "gold"),
        (bottom + 2, 1.2, "gold"),
        (bottom + 9, 1.6, "dark"),
        (bottom + 13, -0.5, "gold"),
        (bottom + hem, 1.7, "shadow"),
        (bottom + hem + 3, -0.6, None),
        *((y, 0, None) for y in (-400, -360, -330, -306, -284, -262, -239,
                                  -213, -190, -170, -150, -129, -110, -88,
                                  -66, -40, 3, top)),
    ]

    vertices, faces, colors = [], [], []
    for k, (height, welt, facing) in enumerate(rows):
        for i in range(n):
            # Give the six strips of the braid their own columns. Its width
            # stays fixed as the radius of the thigh changes.
            j = min(i, n - i)
            sign = 1 if i <= half else -1
            a = sign * pi * j / half
            lift = 11 * cos(a) ** 8 + 4 * sin(3 * a - .45) + 2 * cos(5 * a + .2)
            y = height + lift * _ease((-350 - height) / 75)
            cx, cz, rx, rz = _profile(panel, y)

            if j <= 3:
                angle, fold = asin((0, 0.50, 0.76, 1)[j] * band / rz), 0
            else:
                angle, fold = _drape(panels[sign], j, asin(band / rz), y)
            x, z = cos(angle), sign * sin(angle)
            free = _ease((-74 - y) / 108)
            braid = (1.6, 1.8, 0.3, 1.4)[j] if j <= 3 and k >= 6 else 0
            radial = free * fold * spec["flute_mm"] + welt + braid
            if k < 2:
                y += (68, 9)[k]
            # Pin only the outward face of the braid to its nominal width.
            # On the inside the columns must contract with the lining.
            depth = rz if j <= 3 and k >= 2 else rz + radial + _seat(x, y)
            vertices.append((cx + x * (rx + radial), y, cz + z * depth))

            if k + 1 < len(rows):
                p, r = k * n + i, k * n + (i + 1) % n
                faces.append((p, p + n, r + n, r))
                strip = min(i, n - i - 1)
                colors.append(facing or (("cream", "dark", "gold")[strip] if strip < 3 else "club"))

    # Recess the underside into the thigh. A fan at either end keeps the
    # non-convex perimeter closed without a planar face across the folds.
    base = (len(rows) - 1) * n
    low, high = len(vertices), len(vertices) + 1
    vertices.extend([(0, bottom + 83, 0), (panel[-1][1], top + 3, panel[-1][2])])
    for i in range(n):
        j = (i + 1) % n
        faces.extend(((low, i, j), (high, base + j, base + i)))
        colors.extend(("dark", "club"))
    ctx.mesh(colors, vertices, faces)
