"""Pulso. Facial layers for the impact insert, in Vega bind-space mm.

The rails below follow sections through the body triangles in ring.bin.
Y is up, +Z faces the viewer. X is reflected only when the part is emitted.
Each entry is a pair of margin points, then transverse bow, half thickness,
surface angle in XZ, jaw weights at the two margins, and arch height.
"""

from math import cos, dist, exp, pi, radians, sin, sqrt


def _section(edge_a, edge_b, bow, height, angle, jaw, crown=0):
    lo, hi = jaw if isinstance(jaw, tuple) else (jaw, jaw)
    return (*edge_a, *edge_b, bow, height, radians(angle), lo, hi, crown)


def _sample(rows, u):
    t = u * (len(rows) - 1)
    i = min(len(rows) - 2, int(t))
    t -= i
    a, b, c, d = rows[max(0, i-1)], rows[i], rows[i+1], rows[min(len(rows)-1, i+2)]
    return tuple(q + .5*t*(r-p + t*(2*p-5*q+4*r-s + t*(3*q-p-3*r+s)))
                 for p, q, r, s in zip(a, b, c, d))


def _cranial(u, v):
    """Two contours fitted between the registered calvaria and the scalp."""
    parietal = (12.7-9*u)*exp(-(u/.31)**2.8-((v-.214-.57*u)/(.178+.24*u))**2)
    frontal = 6.35*exp(-(u/.156)**2-((v-.884+.6*u)/.11)**2)
    rim = (1-v)**8+v**12
    return parietal+frontal-6.5*rim*exp(-(u/.19)**2)


def _surface(rows, ridges, contour=None):
    """Two continuous faces of a sheet, with a convex belly and a flatter bed."""
    def at(u, v, side):
        row = _sample(rows, u)
        bow, height, angle, lo, hi, crown = row[6:]
        normal = (cos(angle), 0, sin(angle))
        arch = 4*v*(1-v)
        # Subtle, slightly oblique fascicle boundaries on a single belly.
        # The shader uses arc-length UVs for the finer parallel striations.
        flow = ridges*v + .18*u + .038*sin(9*v+5*u)
        groove = (.5+.5*cos(2*pi*flow))**3
        relief = 1 - .076*groove*(.4+.6*sin(pi*u)) if side > 0 else .72
        bulge = bow*arch + side*height*sqrt(arch)*relief
        x, y, z = (row[j]*(1-v) + row[j+3]*v + normal[j]*bulge for j in range(3))
        if contour:
            x += contour(u, v)
        weight = min(1., max(0., lo*(1-v)+hi*v))
        return (x, y+crown*arch, z), weight, normal
    return at


def _lamina(belly, span, bands):
    """An attached aponeurosis. Its reverse face seats inside the muscle."""
    def at(u, v, side):
        t = span[0]+u*(span[1]-span[0])
        a, b, thickness = _sample(bands, u)
        p, weight, normal = belly(t, a*(1-v)+b*v, 1)
        h = -.055 + thickness*sqrt(4*v*(1-v))*(1. if side > 0 else -1.34)
        return tuple(x+h*n for x, n in zip(p, normal)), weight, normal
    return at


def _volume(points, faces):
    total = 0.
    for face in faces:
        x, y, z = points[face[0]]
        for j in range(1, len(face)-1):
            a, b, c = points[face[j]]
            d, e, f = points[face[j+1]]
            total += x*(b*f-c*e) + y*(c*d-a*f) + z*(a*e-b*d)
    return total/6


def _shell(emit, name, surface, rings, count, kind='musculo'):
    """Closed, editable quad strips. The two margins are shared vertices."""
    points, faces, uv, pivot = [], [], [], []
    for j in range(rings):
        for i in range(count):
            v = .5-.5*cos(2*pi*i/count)
            side = 1 if i <= count//2 else -1
            p, weight, _ = surface(j/(rings-1), v, side)
            points.append(p)
            pivot.append(weight)
            uv.append((0., v))
            if j:
                a, b = (j-1)*count+i, (j-1)*count+(i+1)%count
                faces.append((a, a+count, b+count, b))
    for i in range(count//2):
        rim = (i, i+1, count-i-1, (-i) % count)
        end = tuple(dict.fromkeys(rim))
        faces.append(end)
        faces.append(tuple((rings-1)*count+k for k in reversed(end)))
    # A fan's radii differ. Map each fibre by its own actual length, leaving
    # a small UV return on the deep side for the two attachment caps.
    for i in range(count):
        path = range(i, len(points), count)
        lengths = [0.]
        for k in path[1:]:
            lengths.append(lengths[-1]+dist(points[k-count], points[k]))
        # Even at 36 samples the first nonzero return must survive 8-bit UVs.
        inset = .012*max(0., -sin(2*pi*i/count))
        for k, arc in zip(path, lengths):
            uv[k] = (inset+(1-2*inset)*arc/lengths[-1], uv[k][1])
    if _volume(points, faces) < 0:
        faces = [face[::-1] for face in faces]
    emit(name+'.L', kind, points, faces, uv, pivot)
    emit(name+'.R', kind, [(-x, y, z) for x, y, z in points],
         [face[::-1] for face in faces], uv.copy(), pivot.copy())


def build(emit):
    s = _section
    # Posterior to anterior margins. The broad superficial layer slopes
    # back to the mandibular angle. The deeper layer descends more vertically.
    jaw = _surface([
        s((91,1289,116), (78,1265,164), 3.8, 2.1, 5, 0, 3),
        s((94,1261,105), (81,1249,173), 2.7, 5.6, 6, .06),
        s((82,1233,99),  (76,1217,170), 4.0, 9.9, 7, .29),
        s((76,1207,102), (66,1190,165), 4.8, 9.4, 9, .68),
        s((67,1194,105), (58,1170,155), 4.7, 6.2, 9, .94),
        s((60,1183,110), (54,1161,147), 2.9, 3.1, 8, 1, -4),
    ], 5)
    deep = _surface([
        s((87,1297,94), (90,1285,132), 2.4, 2.0, 3, 0),
        s((82,1252,92), (74,1248,137), 2.3, 5.1, 3, .15),
        s((69,1212,97), (65,1212,140), 3.2, 6.1, 4, .66),
        s((59,1191,101),(58,1181,133), 2.0, 2.6, 4, 1),
    ], 3)
    _shell(emit, 'Masetero profundo', deep, 11, 20)
    _shell(emit, 'Masetero superficial', jaw, 17, 32)
    _shell(emit, 'Aponeurosis maseterina', _lamina(jaw, (.018, .64), [
        (.21,.86,.55), (.22,.81,.82), (.26,.69,.85), (.24,.52,.73),
        (.29,.46,.68), (.32,.39,.57), (.333,.345,.36)
    ]), 13, 18, 'tendon')
    _shell(emit, 'Insercion maseterina', _lamina(jaw, (.50, .985), [
        (.724,.746,.32), (.58,.80,.70), (.53,.85,.74), (.38,.82,.44)
    ]), 8, 12, 'tendon')

    # Radiating fan, then a turn medial to the arch towards the coronoid.
    temple = _surface([
        s((94,1338,5),  (81,1346,179), 2.0, 1.6, 0, 0, 77),
        s((99,1326,15), (85,1339,174), 1.9, 3.9, 1, 0, 64),
        s((103,1312,37),(86,1324,169), 2.0, 5.7, 3, 0, 43),
        s((96,1305,79), (82,1308,155), 1.7, 6.7, 4, .04, 18),
        s((74,1290,113),(66,1286,152), 1.6, 4.4, 7, .27, 6),
        s((65,1267,132),(62,1266,155), 1.2, 3.5, 8, .79, 2),
        s((62,1249,136),(63,1253,152), .8,  1.6, 8, 1),
    ], 6, _cranial)
    _shell(emit, 'Temporal', temple, 19, 36)
    _shell(emit, 'Tendon temporal', _lamina(temple, (.31,.992), [
        (.654,.670,.45), (.57,.69,.63), (.51,.74,.74), (.35,.765,.89),
        (.28,.82,.95), (.13,.84,.88), (.11,.93,.57)
    ]), 15, 18, 'tendon')

    # The buccinator crosses the cheek at depth, from the upper and lower
    # molar margins into the modiolus. The inferior edge follows the jaw.
    cheek = _surface([
        s((53,1229,144), (56,1179,138), 3.8, 1.7, 8,  (0,.96)),
        s((45,1223,164), (53,1173,158), 14, 4.9, 11, (.01,.89)),
        s((45,1221,182), (40,1176,179), 18, 5.2, 29, (.06,.82)),
        s((46,1211,205), (44,1177,204), 7.6, 4.0, 42, (.11,.69)),
        s((40,1197,220), (37,1177,221), 1.7, 2.8, 62, (.19,.47)),
        s((34,1191,228), (34,1180,228), .8,  1.4, 68, (.23,.40)),
    ], 4)
    _shell(emit, 'Buccinador', cheek, 16, 28)

    # Separate diagonal slips to the commissure and the upper lip. Their
    # deep edges merge into the cheek rather than spanning the dental window.
    major = _surface([
        s((77,1262,164), (66,1270,182), 1.8, 1.8, 48, 0),
        s((81,1241,190), (67,1251,206), 1.7, 3.6, 49, .035),
        s((68,1216,205), (54,1228,215), 1.4, 3.8, 57, .12),
        s((52,1195,217), (43,1203,225), 1.0, 2.8, 63, .24),
        s((39,1181,227), (34,1190,229), .5, 1.6, 71, .32),
    ], 2)
    minor = _surface([
        s((65,1265,181), (56,1270,189), 1.0, 1.2, 56, 0),
        s((60,1245,211), (48,1251,218), 1.1, 2.3, 60, .02),
        s((47,1224,220), (36,1230,225), 1.1, 2.6, 65, .06),
        s((32,1204,232), (24,1210,238), .5,  1.5, 70, .13),
    ], 2)
    _shell(emit, 'Cigomatico mayor', major, 14, 18)
    _shell(emit, 'Cigomatico menor', minor, 12, 14)
    _shell(emit, 'Origen cigomatico', _lamina(major, (.024,.42), [
        (.10,.86,.45), (.21,.77,.66), (.42,.51,.35)
    ]), 8, 10, 'tendon')

    # The triangular depressor spreads along the mandibular border. Its
    # tip and the risorius meet the distal fibres at the corner of the lips.
    lower = _surface([
        s((47,1151,165), (27,1140,189), 2.5, 1.7, 49, 1),
        s((54,1158,188), (28,1147,217), 4.4, 3.2, 54, .90),
        s((50,1167,207), (30,1160,224), 2.7, 3.6, 58, .68),
        s((43,1179,222), (31,1175,229), 1.8, 2.5, 66, .43),
        s((40,1186,226), (34,1184,230),  .5, 1.3, 69, .33),
    ], 3)
    smile = _surface([
        s((79,1211,163), (72,1194,161), .8, 1.0, 23, (.41,.62)),
        s((74,1206,189), (70,1193,188), 1.2, 1.7, 30, (.35,.53)),
        s((59,1198,211), (55,1187,212), .9, 1.8, 47, (.30,.43)),
        s((40,1188,226), (37,1182,228), .6, 1.1, 64, (.28,.36)),
    ], 2)
    _shell(emit, 'Depresor del angulo oral', lower, 11, 18)
    _shell(emit, 'Risorio', smile, 11, 12)

    # Only the lateral slip of the upper orbicularis, preserving the
    # central cutaway over the incisors. It receives the smaller zygomatic.
    lip = _surface([
        s((38,1187,227), (34,1183,228), .4, 1.2, 66, .32),
        s((38,1193,224), (30,1186,227), .6, 2.2, 68, (.25,.31)),
        s((35,1201,226), (26,1191,230), 1.0, 2.7, 70, (.19,.25)),
        s((30,1207,232), (23,1198,235), .9, 2.6, 72, (.14,.19)),
        s((24,1211,237), (22,1205,239), .5, 1.4, 74, (.12,.14)),
    ], 3)
    _shell(emit, 'Orbicular superior lateral', lip, 12, 16)

    # Close the deep hollow between the paired depressors and the chin.
    # The lower fibres travel with the symphysis. Near the corner of
    # the mouth their excursion must match the major zygomatic slip.
    mentalis = _surface([
        s((12,1163,204), (1.1,1165,207), .8, 1.6, 86, 1),
        s((14,1157,213), (.7,1158,213), 2.3, 3.7, 83, 1),
        s((16,1148,216), (.1,1149,217), 3.5, 4.7, 81, .99),
        s((17,1139,215), (.3,1139,218), 2.3, 3.8, 77, .98),
        s((15,1134,211), (.5,1131,214), 1.2, 2.1, 77, .99)
    ], 4)
    labial = _surface([
        s((35,1146,188), (17,1137,202), 2., 1.6, 66, 1),
        s((34,1151,205), (13,1145,215), 2.9, 3.7, 66, .98),
        s((32,1160,214), (8,1156,221), 3.1, 3.9, 74, .94),
        s((30,1170,220), (5,1167,227), 1.9, 3.0, 78, (.71,.82)),
        s((27,1177,226), (6,1177,231), .7, 1.3, 79, (.56,.73))
    ], 4)
    return_lip = _surface([
        s((39,1188,224), (35,1181,227), .5, 1.0, 63, (.29,.36)),
        s((36,1185,226), (32,1175,226), 1.1, 2.4, 67, (.36,.47)),
        s((29,1183,231), (24,1171,227), 1.3, 3.1, 73, (.50,.65)),
        s((19,1181,234), (14,1170,229), 1.3, 3.6, 79, (.63,.76)),
        s((.1,1180,235), (.1,1169,229), 1.3, 3.4, 89, (.70,.81))
    ], 3)
    _shell(emit, 'Mentoniano', mentalis, 11, 16)
    _shell(emit, 'Depresor del labio inferior', labial, 13, 18)
    _shell(emit, 'Orbicular inferior', return_lip, 14, 16)

    # Continue the upper fibres across the philtrum. The levator passes
    # along the ala to meet the upper band without closing the nasal fossa.
    elevator = _surface([
        s((43,1262,201), (25,1264,203), 1.7, 1.8, 64, 0),
        s((43,1247,215), (21,1249,221), 2.6, 3.2, 67, .01),
        s((41,1230,221), (21,1233,234), 2.8, 3.1, 70, .04),
        s((32,1215,232), (17,1217,239), 1.9, 2.4, 75, .09),
        s((25,1205,237), (12,1206,241), .9, 1.4, 79, .14)
    ], 4)
    cupid = _surface([
        s((26,1209,235), (28,1196,231), .5, 1.0, 74, (.08,.18)),
        s((20,1210,238), (21,1199,236), 1.6, 2.4, 80, (.09,.17)),
        s((11,1215,239), (13,1201,239), 1.6, 3.2, 83, (.08,.15), .4),
        s((5,1215,240), (6,1201,240), 1.2, 3.0, 85, (.08,.16)),
        s((.1,1213,240), (.1,1201,240), 1.1, 2.9, 88, (.09,.15))
    ], 3)
    _shell(emit, 'Elevador del labio superior', elevator, 13, 18)
    _shell(emit, 'Orbicular superior medial', cupid, 11, 14)
