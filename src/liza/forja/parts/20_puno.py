"""Tapered oval leather grip, hand-wound seam and inset brass ferrule wires."""
from math import sin, cos, tau


def build(ctx):
    kit, col = ctx.kit, ctx.col()
    items = {i["id"]: i for i in ctx.P["parts"][ctx.part]["items"]}
    grip, seam, ferrules = (items[k] for k in ("grip", "seam", "ferrules"))
    n = 28
    objects = []

    def radii(z):
        u = (z - grip["z"][0]) / (grip["z"][1] - grip["z"][0])
        return tuple(grip[k][0] * (1-u) + grip[k][1] * u for k in ("rx", "ry"))

    def oval(z, x, y):
        return [(x*cos(tau*j/n), y*sin(tau*j/n), z) for j in range(n)]

    def sweep(name, rows, material, loop=False):
        width = len(rows[0])
        faces = []
        for i in range(len(rows) if loop else len(rows)-1):
            a, b = width*i, width*((i+1) % len(rows))
            for j in range(width):
                k = (j+1) % width
                faces.append((a+j, a+k, b+k, b+j))
        if not loop:
            faces.extend([tuple(range(width)), tuple(range(b, b+width))])
        obj = kit.mesh(name, [p for row in rows for p in row], faces, col, kit.mat(material), True)
        if material != "steel_dark":
            for edge in obj.data.edges:
                edge.use_edge_sharp = False
            if not loop:
                for poly in obj.data.polygons[-2:]:
                    poly.use_smooth = False
        objects.append(obj)

    sweep("20_Cuero", [oval(z, *radii(z)) for z in grip["z"]], "leather")

    lo, hi = seam["z"]
    steps = seam["turns"] * n
    r, rows = seam["wire_radius"], []
    for i in range(steps+1):
        theta = tau*(i/n + .25)
        u = i/steps
        fade = min(1, i/4, (steps-i)/4)
        # Let the pitch drift over several turns. Ease back to the exact
        # centreline at the ferrules, with zero slope on both transitions.
        t = min(1, 6*u, 6*(1-u))
        ease = t*t*(3-2*t)
        drift = .67*sin(tau*2.3*u+.5) + .33*sin(tau*5.4*u+2.1)
        z = lo + (hi-lo)*u + seam["pitch_variation"]*ease*drift
        x, y = radii(z)
        # Flatten the seam where the hand bears on it. Locally vary how
        # deeply it beds into the leather, independently of the pitch.
        wear = .62*sin(tau*4.6*u-.8) + .38*cos(tau*17.3*u+.4)
        pressure = seam["pressure_max"]*sin(tau*.5*u)**4
        relief = 2*r-seam["embedded"] + seam["height_variation"]*ease*wear - pressure
        depth = r - .5*pressure
        width = r + .5*pressure
        row = []
        for j in range(6):
            angle = tau*j/6
            h = relief*fade + depth*(cos(angle)-1)
            row.append(((x+h)*cos(theta), (y+h)*sin(theta), z+width*sin(angle)))
        rows.append(row)
    sweep("20_Costura", rows, "leather")

    r = ferrules["wire_radius"]
    count = ferrules["wire_turns"]
    for i, (a, b) in enumerate(ferrules["z"]):
        x, y = ferrules["rx"][i], ferrules["ry"][i]
        # The grip forms the centre of each flat end. The sleeve meets it
        # exactly along its rim and has a rolled edge on both sides.
        rows = [oval(a, *radii(a))]
        for z, cut in [(a, r), (a+.3*r, .3*r), (a+r, 0),
                       (b-r, 0), (b-.3*r, .3*r), (b, r)]:
            rows.append(oval(z, x-cut, y-cut))
        rows.append(oval(b, *radii(b)))
        sweep(f"20_Virola_{i}", rows, "steel_dark", True)
        for k in range(count):
            z = ferrules["wire_z"][i*count+k]
            rows = []
            for j in range(8):
                angle = tau*j/8
                h = r*(1+cos(angle)) - ferrules["embedded"]
                rows.append(oval(z+r*sin(angle), x+h, y+h))
            sweep(f"20_Hilo_{i}_{k}", rows, "brass", True)
    kit.adopt(objects)
    ctx.kit.report(ctx.part)
