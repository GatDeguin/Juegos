"""Contadores traseros. Cotas locales en mm, fondo plano en Y=0."""
import math


def octagon(x, z, w, h, cut, shear=0):
    a, b = w / 2, h / 2
    return [(x + u, z + v + u * shear) for u, v in (
        (-a + cut, -b), (a - cut, -b), (a, -b + cut), (a, b - cut),
        (a - cut, b), (-a + cut, b), (-a, b - cut), (-a, -b + cut))]


def build(ctx):
    kit, col = ctx.kit, ctx.col()
    total = 0
    for item in ctx.P["parts"][ctx.part]["items"]:
        name = item["prefix"]
        w, d, h = (n * 1000 for n in item["size"])
        objects = []

        # El perfil puede volver hacia la base formando una junta anular.
        # Los biseles son parte de la malla, no dependen de modificadores.
        def loft(label, mat, rows, ring=False):
            points = [(x * .001, -y * .001, z * .001) for y, row in rows for x, z in row]
            n = len(rows[0][1])
            faces = []
            for j in range(len(rows) if ring else len(rows) - 1):
                a, b = j * n, ((j + 1) % len(rows)) * n
                for i in range(n):
                    k = (i + 1) % n
                    faces.append((a + i, a + k, b + k, b + i))
            if not ring:
                faces.extend((tuple(reversed(range(n))), tuple(range(len(points) - n, len(points)))))
            ob = kit.mesh(name + "_" + label, points, faces, col, kit.mat(mat), smooth=True)
            ob.location = item["pivot"]
            objects.append(ob)
            return ob

        def pad(label, mat, x, z, width, height, back, front, cut, bevel, shear=0):
            contour = octagon(x, z, width, height, cut, shear)
            rim = octagon(x, z, width - 2 * bevel, height - 2 * bevel,
                          max(.075, cut - bevel * .62), shear)
            loft(label, mat, [(back, contour), (front - bevel, contour), (front, rim)])

        def stud(x, z, back, radius, front):
            def loop(r, count=12):
                return [(x + radius * r * math.cos(i * math.tau / count),
                         z + radius * r * math.sin(i * math.tau / count)) for i in range(count)]
            loft("socket", "rubber", [(back, loop(1)), (front - .1, loop(1)),
                                       (front, loop(.86)), (front, loop(.65)),
                                       (back, loop(.65))], True)
            loft("rivet", "steel_bare", [(back, loop(.62)), (front - .16, loop(.62)),
                                         (front - .07, loop(.47))])
            loft("drive", "steel_dark", [(front - .1, loop(.32, 6)),
                                          (front - .047, loop(.32, 6))])

        # Una espalda maciza cierra cada módulo. El vidrio negro conserva
        # su rectángulo completo hasta la cara que recibe los dígitos.
        compact = name == "bezel"
        case_w = w if compact else w - 1.8
        case_h = h if compact else h - 1.4
        pad("shell", "gunmetal" if compact else "paint_dark", 0, 0,
            case_w, case_h, 0, 8.83, 4.1 if compact else 4.6, .58)
        screen = [(x, z) for x, z in ((-22.7, -14.4), (22.7, -14.4),
                                       (22.7, 14.4), (-22.7, 14.4))]
        glass = loft("screen", "rubber", [(8.64, screen), (9.82, screen)])
        outer = octagon(0, 0, 53.4, 35.8, 4.26)
        lip = octagon(0, 0, 52.6, 35, 4.03)
        reveal = octagon(0, 0, 45.8, 29.2, .36)
        face = 10.4 if compact else 10.62
        loft("bezel", "steel_dark" if compact else "gunmetal",
             [(8.48, outer), (face - .4, outer), (face, lip),
              (face, octagon(0, 0, 46.7, 30.1, .61)),
              (face - .44, reveal), (8.48, reveal)], True)

        for s in (-1, 1):
            if compact:
                for z in (-11.4, 11.4):
                    stud(24.82 * s, z, 10.28, 1.12, d)
                pad("pilot_gasket", "rubber", s * 14, 16.17, 8.4, 1.61, 10.27, 10.58, .51, .1)
                pad("pilot", "cyan", s * 14, 16.17, 7.24, .83, 10.48, 10.69, .31, .08)
                pad("jaw", "gunmetal", s * 24.87, 0, 2.65, 12.4, 10.14, d - .14, .78, .2)
                for z in (-2.1, 0, 2.1):
                    pad("groove", "rubber", s * 24.87, z, 1.89, .77, d - .22, d, .21, .08, .29 * s)
            elif name == "hawk":
                pad("cooler", "rubber", s * 27.12, 0, 4.58, 23.3, 6.9, 10.78, 1.1, .35)
                for j in range(-3, 4):
                    pad("fin", "blue", s * 27.02, j * 2.97, 4.96, 1.86, 10.55, d,
                        .57, .27, .36 * s)
                for t in (-1, 1):
                    pad("clip", "steel_bare", s * 18.87, t * 16.66, 8.3, 3.68, 6.83,
                        11.13, 1.1, .33)
                    stud(s * 19.76, t * 16.6, 10.97, 1.03, 11.62)
                    pad("insert", "blue", s * 7.9, t * 16.48, 12.35, 2.27, 10.33, 11.2,
                        .85, .22)
            else:
                pad("cheek", "gunmetal", s * 28.17, 0, 7.66, 25.6, 2.4, 11.23, 1.69, .64)
                for t in (-1, 1):
                    pad("guard", "steel_dark", s * 27.48, t * 12.83, 8.78, 11.94,
                        4.9, d - .42, 2.06, .48)
                    pad("bumper", "steel_bare", s * 16.84, t * 16.79, 12.14, 3.86,
                        8.27, 11.62, 1.22, .38)
                    stud(s * 27.48, t * 12.58, 11.63, 1.71, d)
                pad("seal", "rubber", s * 28.26, 0, 5.47, 12.57, 10.89, 11.54, 1.72, .12)
                pad("copper", "gold", s * 28.26, 0, 3.71, 10.83, 11.43, 11.94, 1.32, .19)
                pad("pilot", "warm", s * 28.26, 0, 1.68, 7.94, 11.81, 12.11, .74, .1)
        kit.adopt(objects)
        count = kit.tris(objects)
        assert count <= 3700
        total += count
        print(f"[report] {name}: {count} tris, {len(objects)} meshes, {kit.extent(objects)}")
    assert total <= 10800
    kit.report(ctx.part)
