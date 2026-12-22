"""Left boxing trunk, in the local frame of the thigh. The game mirrors it."""

from math import asin, cos, pi, sin


def _ease(t):
    t = min(1, max(0, t))
    return t * t * (3 - 2 * t)


def _profile(panel, y):
    for a, b in zip(panel, panel[1:]):
        if y <= b[0]:
            t = max(0, (y - a[0]) / (b[0] - a[0]))
            return tuple(u + t * (v - u) for u, v in zip(a[1:], b[1:]))
    return panel[-1][1:]


def build(ctx):
    spec = ctx.items
    panel = spec["panel"]
    bottom, top = panel[0][0], panel[-1][0]
    hem, band = spec["hem"], spec["outer_band_mm"] / 2
    n = 80

    # Height, allowance at the rolled edge, pull across the bias, and the
    # facing to the next ring. First two rows turn back inside the opening.
    rows = [
        (bottom, -58, 0, "shadow"),
        (bottom, -8, 0, "dark"),
        (bottom, -2, 0, "gold"),
        (bottom + 2, 1.2, 0, "gold"),
        (bottom + 10, 1.6, 0, "dark"),
        (bottom + 13, -0.5, 0, "dark"),
        (bottom + 16, 1.3, 0, "gold"),
        (bottom + hem, 1.7, 0, "shadow"),
        (bottom + hem + 3, -0.6, 0, None),
        (-397, 0, 1, None),
        (-360, 0, 0, None),
        (-328, 0, -2, None),
        (-301, 0, 5, None),
        (-280, 0, -4, None),
        (-264, 0, -7, None),
        (-239, 0, 6, None),
        (-216, 0, 3, None),
        (-192, 0, -5, None),
        (-168, 0, 4, None),
        (-150, 0, 1, None),
        (-127, 0, -4, None),
        (-110, 0, 3, None),
        (-88, 0, 1, None),
        (-66, 0, 0, None),
        (3, 0, 0, None),
        (top, 0, 0, None),
    ]

    vertices, faces, colors = [], [], []
    for k, (height, welt, pull, facing) in enumerate(rows):
        for i in range(n):
            # Give the six strips of the braid their own columns. Its width
            # stays fixed as the radius of the thigh changes.
            j = min(i, n - i)
            sign = 1 if i <= n // 2 else -1
            u = max(0, j - 3) / (n // 2 - 3)
            a = sign * pi * u
            q = (height - bottom) / (top - bottom)
            lift = 13 * cos(a) ** 8 + 3 * sin(3 * a + 0.6) + 2 * cos(7 * a)
            bias = -77 * cos(a) + 14 * sin(2 * a + 0.6)
            y = height + lift * (1 - _ease((q - 0.05) / 0.28))
            y += bias * sin(pi * _ease((q - 0.06) / 0.91)) ** 2
            cx, cz, rx, rz = _profile(panel, y)

            if j <= 3:
                angle = sign * asin((0, 0.50, 0.76, 1)[j] * band / rz)
            else:
                edge = asin(band / rz)
                angle = sign * (edge + u * (pi - edge))
            x, z = cos(angle), sin(angle)

            # Vary the spacing, depth and drift of the gathers independently.
            # A narrower trough than crest gives a soft roll to the satin.
            phase = spec["folds"] * angle + 1.9 * q + 1.13 * sin(3 * angle + 1.4 * q)
            phase += 0.63 * cos(5 * angle - 2 * q) + 0.62 * sin(2 * angle + 5 * q)
            fullness = 0.76 + 0.19 * cos(4 * angle + 5 * q) + 0.14 * sin(7 * angle - 4 * q)
            flute = spec["flute_mm"] * fullness * (cos(phase) - 0.16 * cos(2 * phase)) / 1.16
            tension = pull * z * z * (0.88 + 0.34 * sin(3 * angle - 5 * q))
            free = _ease((top - y) / 153)
            # Flatten only the inside seam where both legs enter the seat.
            free *= 1 - _ease((-x - 0.72) / 0.22) * _ease((y + 205) / 70)
            fold = free * (flute * (0.28 + 0.72 * _ease((j - 2) / 4)) + tension)
            braid = (1.6, 1.8, 0.3, 1.4)[j] * free if j <= 3 and k >= 7 else 0
            radial = fold + welt + braid
            if k < 2:
                y += (68, 9)[k]
            # Pin only the outward face of the braid to its nominal width.
            # On the inside the columns must contract with the lining.
            depth = rz if j <= 3 and k >= 2 else rz + radial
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
