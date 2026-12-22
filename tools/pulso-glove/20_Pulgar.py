"""Padded thumb with a recessed welt and individual saddle stitches."""
from bisect import bisect_left
from math import cos, dist, exp, pi, sin


def _profile(stations):
    # Interpolate the centreline and radii without overshooting the knuckle.
    def slope(j, k):
        a, b = stations[j:j + 2]
        return (b[k] - a[k]) / (b[0] - a[0])

    def tangent(j, k):
        if j == 0 or j == len(stations) - 1:
            return slope(max(0, j - 1), k)
        left, right = slope(j - 1, k), slope(j, k)
        return 2 * left * right / (left + right) if left * right > 0 else 0

    rows = []
    for j, (a, b) in enumerate(zip(stations, stations[1:])):
        dy = b[0] - a[0]
        steps = 3 if dy >= 14 else 2 if dy >= 8 else 1
        for i in range(steps):
            t = i / steps
            row = [a[0] + dy * t]
            for k in range(1, 5):
                row.append(a[k] + (b[k] - a[k]) * t**2 * (3 - 2*t)
                           + dy*t*(1-t)*((1-t)*tangent(j, k) - t*tangent(j+1, k)))
            rows.append(row)
    return rows + [stations[-1]]


def build(ctx):
    spec = ctx.items
    rows = _profile(spec['thumb'])
    n = 28
    leather = ctx.loft(0x0f3764, rows, n, .87)
    welt, thread = [], []
    for j, (y, x, z, w, d) in enumerate(rows):
        ring = leather.data.vertices[j*n:(j+1)*n]
        # Seat the padding in the palm, tapering the compression at both ends.
        # Keep the buried +X edge fixed so the base still overlaps the shell.
        seat = 4.6*(1 - exp(-(w/15)**2))
        for i, vertex in enumerate(ring):
            angle = 2*pi*i/n
            c, s = cos(angle), sin(angle)
            # Short puckers at the base fan out towards the stretched tip.
            base = exp(-((y - 8)/25)**2)
            ripple = base*(.58*sin(8*angle + .09*y) + .4*cos(.46*y - 4*s))
            # Compression on the inside of the bend, rolling off at the welt.
            u = y - 55 - 13*c
            pinch = max(0, -s)*(exp(-(u/5)**2) + .65*exp(-((u-12)/4)**2))
            groove = .68 if i == n//2+1 else 0
            f = spec['fold_mm']*(ripple - pinch - groove)
            vertex.co.x += c*f + .5*seat*(1-c)
            vertex.co.z += s*f - seat*(.34 + .56*s)

        # Sample the deformed skin so the cord and stitches follow its folds.
        edge = ring[n//2+1].co
        radius = spec['welt_mm'] * min(1, w/12)
        welt.append((y, edge.x - .4, edge.z, radius, radius))
        if -10 <= y <= 96:
            top = ring[n//2].co
            mix = 3.6/(top.z - edge.z)
            thread.append((y, edge.x + mix*(top.x - edge.x), edge.z + 3.6))
    ctx.loft(0x091c30, welt, 8, 1)

    # Equal pitch along the curved seam. Each end pierces the leather.
    lengths = [0.]
    for a, b in zip(thread, thread[1:]):
        lengths.append(lengths[-1] + dist(a, b))
    pitch = lengths[-1]/24
    for i in range(24):
        stitch = []
        for t, lift, scale in ((.1, -.35, .5), (.5, .44, 1), (.9, -.35, .5)):
            distance = (i+t)*pitch
            j = bisect_left(lengths, distance)
            u = (distance - lengths[j-1])/(lengths[j] - lengths[j-1])
            y, x, z = (a + u*(b-a) for a, b in zip(thread[j-1], thread[j]))
            r = spec['stitch_mm']*scale
            stitch.append((y, x - lift, z, r, r))
        ctx.loft(0xd9b98c, stitch, 5, 1)
