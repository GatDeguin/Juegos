"""Padded glove shell, rolled edges and punched palm. Dimensions in mm."""

from math import atan2, cos, exp, pi, sin, tanh


def _stations(rows, extra):
    result = list(rows)
    for y in extra:
        left, right = next((a, b) for a, b in zip(rows, rows[1:]) if a[0] < y < b[0])
        t = (y - left[0]) / (right[0] - left[0])
        result.append([y] + [a + (b-a)*t for a, b in zip(left[1:], right[1:])])
    return sorted(result)


def _crease(t):
    # Leather pushed up on the two sides of a pinched valley.
    return .48*exp(-(t-1.26)**2) + .31*exp(-(t+1.45)**2) - exp(-1.42*t*t)


def _shell(ctx, rows, n):
    skin = ctx.loft(0x114174, rows, n, .85)
    # The folds fan out from separate stitch points. Each has its own length,
    # direction and shoulder width around the back of the hand.
    gathers = (
        (-92, .48, 29, 6, 1.2), (-76, .67, 41, 7, .96),
        (-50, .37, 32, 6, .88), (-37, .56, 23, 6, .74),
        (-15, .10, 19, 7, .83), (7, -.25, 28, 6, 1.03),
        (29, -.11, 19, 6, .65), (52, -.57, 39, 7, 1.14),
        (68, -.29, 24, 6, .81), (94, -.53, 35, 6, 1.05),
    )
    for k, vertex in enumerate(skin.data.vertices):
        a = 2*pi*(k % n)/n
        x, y, z = vertex.co
        u = 68*atan2(cos(a), sin(a))
        wrist = exp(-((y-2)/26)**2)
        fold = .31*wrist*(sin(16*a+.046*y) + .6*sin(23*a-.088*y))
        for start, slope, length, width, depth in gathers:
            v = (u-start-slope*(y+14)-1.4*sin(.08*y+start))/width
            fold += depth*exp(-((y-5)/length)**2)*_crease(v)
        # Two slack diagonal folds between the taut dorsal panel and thumb.
        fold += .93*exp(-((u+60)/34)**2)*_crease((y-19+.34*(u+64))/5.5)
        fold += .74*exp(-((u-52)/32)**2)*_crease((y-9-.28*(u-52))/4.4)
        # Pressed-in edges of the side panels and puckers along the welts.
        side = exp(-((abs(u)-94)/14)**2)*exp(-((y-42)/70)**2)
        fold += side*(.26*sin(.32*y+.21*u) - .34)
        # A broad, uneven pad over the metacarpals stays taut at the crown.
        pad = exp(-((y-90)/34)**2)
        fold += pad*(.73*exp(-((u+19)/32)**2) + .47*exp(-((u-38)/23)**2)
                     - .29*exp(-((u-13)/11)**2))
        push = ctx.items["fold_mm"]*tanh(fold)
        vertex.co.x += cos(a)*push
        vertex.co.z += sin(a)*push
        vertex.co.y += wrist*(3.6*sin(4*a+.028*y) + 1.7*sin(9*a-.04*y))
        vertex.co.y -= .107*x*max(0, (y-55)/108)
    skin.data.update()
    return skin


def _side(skin, rows, n, sign):
    centers = []
    for j, (y, *_) in enumerate(rows[:-1]):
        angle_index = 2.1 + .36*sin(.05*y+sign) + .42*sin(.026*y)
        index = angle_index if sign > 0 else n/2-angle_index
        i = int(index)
        k = j*n+i
        a = skin.data.vertices[k].co
        b = skin.data.vertices[k+1].co
        radius = 1.94 + .16*sin(.11*y+sign) + .09*sin(.49*y)
        centers.append((a.lerp(b, index-i), sign*(b-a), radius))
    return centers


def _seam(ctx, skin, rows, n):
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree

    # One continuous welt from the cuff, around the cap and back. Match
    # both incoming slopes in XZ, then project onto the actual padded shell.
    right = _side(skin, rows, n, 1)
    left = _side(skin, rows, n, -1)
    a, _, ra = right[-1]
    b, _, rb = left[-1]
    da = a-right[-2][0]
    db = left[-2][0]-b
    surface = BVHTree.FromPolygons([v.co for v in skin.data.vertices],
                                   [p.vertices[:] for p in skin.data.polygons])
    centers = list(right)
    for t in (.25, .5, .75):
        x = a.x + t*(b.x-a.x)
        z = a.z + (b.z-a.z)*t*t*(3-2*t)
        z += (b.x-a.x)*t*(1-t)*((1-t)*da.z/da.x-t*db.z/db.x)
        p, normal, _, _ = surface.ray_cast(Vector((x, 168, z)), Vector((0, -1, 0)))
        centers.append((p, normal.cross(Vector((-1, 0, 0))), ra + t*(rb-ra)))
    centers.extend(reversed(left))

    # Only the two ends underneath the cuff turn into the leather.
    frames = []
    for j in range(2, len(centers)-2):
        center, around, radius = centers[j]
        along = (centers[j+1][0]-centers[j-1][0]).normalized()
        outward = along.cross(around).normalized()
        across = outward.cross(along)
        if j in (2, len(centers)-3):
            center = center-1.85*outward
        frames.append((center, outward, across, radius))
    profile = [(p.y, p.x, p.z, r, r) for p, _, _, r in frames]
    for pigment, count in ((0x081828, 8), (0x7290a4, 6)):
        obj = ctx.loft(pigment, profile, count, 1)
        for k, vertex in enumerate(obj.data.vertices):
            p, outward, across, r = frames[k//count]
            a = 2*pi*(k % count)/count
            if count == 6:
                p = p+r*(.82*outward+.38*across)
                r *= .31
            vertex.co = p + r*(cos(a)*outward + sin(a)*across)
        obj.data.update()


def _welt(ctx):
    y = ctx.items["welt_y"]
    base = ctx.loft(0x091c30, [(y-4, 0, 0, 70, 54), (y-2, 0, 0, 73, 56),
                              (y+2, 0, 0, 73, 56), (y+4, 0, 0, 71, 54)], 48)
    cord = ctx.loft(0xc18a45, [(y+3.4, 0, 0, 71, 54), (y+5, 0, 0, 73.3, 56.5),
                              (y+6.4, 0, 0, 71, 54)], 48)
    for obj in (base, cord):
        for k, vertex in enumerate(obj.data.vertices):
            a = 2*pi*(k % 48)/48
            thickness = .43*sin(5*a) + .14*sin(17*a)
            vertex.co.x += thickness*cos(a)
            vertex.co.z += thickness*sin(a)
            # Keep the rear cap coplanar when triangulated for WebGL.
            if obj is not base or k >= 48:
                vertex.co.y += .92*sin(4*a-.56) + .41*sin(9*a+.7)
        obj.data.update()
    return base.data.materials[0]


def _palm(ctx, marine):
    # Rebuild six 2x2 patches of the palm loft with a rolled entry, a dark
    # throat and a recessed floor. Share all boundary vertices with the palm.
    rows = _stations(ctx.items["palm"], (37, 44, 51))
    n = 48
    mesh = ctx.loft(0x020a13, rows, n).data
    vertices = [tuple(v.co) for v in mesh.vertices]
    faces = []
    dark = set()
    for j, (y, cx, cz, w, d) in enumerate(rows):
        if 31 <= y <= 54:
            for i in range(30, 43):
                x = -36.5 + 7.5*(i-30)
                z = cz-d*(1-abs((x-cx)/w)**(2/.87))**(.87/2)
                vertices[j*n+i] = (x, y, z)
        if j:
            for i in range(n):
                if 37 < y <= 51 and 30 <= i < 42:
                    continue
                a, b = j*n+i, j*n+(i+1)%n
                faces.append((a-n, a, b, b-n))
    faces.extend((tuple(range(n)), tuple(reversed(range(len(vertices)-n, len(vertices))))))
    for i in range(ctx.items["vents"]):
        x, y, z = -29+15*i, 44, ctx.items["vent_center_z"][i]
        k = 4*n+31+2*i
        outside = [k-n-1, k-1, k+n-1, k+n, k+n+1, k+1, k-n+1, k-n]
        dx = (vertices[k+1][2]-vertices[k-1][2])/15
        dy = (vertices[k+n][2]-vertices[k-n][2])/14
        for radius, depth in ((3.9, .03), (2.9, -.45), (2.1, -.22), (1.8, 2.6)):
            inside = list(range(len(vertices), len(vertices)+8))
            for t in range(8):
                a = -(3+t)*pi/4
                u, v = radius*cos(a), radius*sin(a)
                vertices.append((x+u, y+v, z+u*dx+v*dy+depth))
                if depth > 0.5:
                    dark.add(len(faces))
                faces.append((outside[t-1], outside[t], inside[t], inside[t-1]))
            outside = inside
        dark.add(len(faces))
        faces.append(tuple(outside))
    # Discard the replaced patch centers.
    used = sorted({v for face in faces for v in face})
    indices = {v: i for i, v in enumerate(used)}
    mesh.clear_geometry()
    mesh.from_pydata([vertices[i] for i in used], [], [tuple(indices[v] for v in f) for f in faces])
    mesh.materials.append(marine)
    for face in mesh.polygons:
        face.material_index = 0 if face.index in dark else 1
        face.use_smooth = face.index not in dark
    mesh.update()


def build(ctx):
    rows = _stations(ctx.items["shell"], (-11.5, -1, 4.5))
    skin = _shell(ctx, rows, 80)
    _seam(ctx, skin, rows, 80)
    _palm(ctx, _welt(ctx))
