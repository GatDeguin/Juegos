"""Caras de lectura de los tres acumuladores de Vector. Medidas en mm."""
import bpy
from mathutils import Vector


def check_packed(ctx, objects, origin):
    """Verificar las coordenadas de export.py tras resolver los biseles."""
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    inv = bpy.data.objects[ctx.P["root"]].matrix_world.inverted()
    pivot = Vector(origin)
    broken = set()
    for ob in objects:
        obj = ob.evaluated_get(dg)
        mesh = obj.to_mesh()
        try:
            mesh.calc_loop_triangles()
            matrix = inv @ obj.matrix_world
            positions = []
            for vertex in mesh.vertices:
                p = matrix @ vertex.co - pivot
                positions.append(Vector(tuple(round(n*60000) for n in (p.x, p.z, -p.y))))
            for tri in mesh.loop_triangles:
                a, b, c = (positions[i] for i in tri.vertices)
                if not (b-a).cross(c-a).length_squared:
                    broken.add(ob.name)
        finally:
            obj.to_mesh_clear()
    return broken


def build(ctx):
    k, col = ctx.kit, ctx.col()
    spec = ctx.P["parts"][ctx.part]
    total = 0
    broken = set()
    for item in spec["items"]:
        name = item["prefix"]
        ox, oy, oz = item["pivot"]
        width, depth, height = [n * 1000 for n in item["size"]]
        meshes = []

        def plate(label, paint, x, z, w, h, back, front, corner=0, bevel=0, skew=0):
            # Recorte plano y pendiente de extrusión independientes. La
            # pendiente mantiene rectos los extremos de los disipadores.
            a, b, c = w / 2, h / 2, corner
            loop = [(-a, -b), (a, -b), (a, b), (-a, b)]
            if c:
                loop = [(-a+c, -b), (a-c, -b), (a, -b+c), (a, b-c),
                        (a-c, b), (-a+c, b), (-a, b-c), (-a, -b+c)]
            n = len(loop)
            points = [((u + skew*v)/1000, -d/1000, v/1000)
                      for d in (back, front) for u, v in loop]
            faces = [tuple(reversed(range(n))), tuple(range(n, 2*n))]
            for i in range(n):
                j = (i+1) % n
                faces.append((i, j, n+j, n+i))
            ob = k.mesh(name+"_"+label, points, faces, col, k.mat(paint))
            ob.location = ox+x/1000, oy, oz+z/1000
            if bevel:
                k.bevel(ob, bevel/1000, 2 if bevel >= .24 else 1)
            meshes.append(ob)

        def rivet(x, z, d):
            ob = k.cyl(name+"_collar", .00084, .00043, col, k.mat("steel_bare"),
                       seg=12, axis="Y")
            ob.location = ox+x/1000, oy-(d+.36)/1000, oz+z/1000
            k.bevel(ob, .000093, 1)
            meshes.append(ob)
            ob = k.cyl(name+"_hex", .00042, .00012, col, k.mat("rubber"),
                       seg=6, axis="Y")
            ob.location = ox+x/1000, oy-(d+.42)/1000, oz+z/1000
            meshes.append(ob)

        plate("seat", "rubber", 0, 0, width, height, 0, 1.33,
              {"pulse": 1.78, "flux": 3.45, "twin": 2.82}[name], .28)
        if name == "pulse":
            plate("bluing", "gunmetal", 0, 0, 42.12, 16.64, 1.21, 3.07, 1.56, .39)
            plate("bezel", "steel_dark", -4.43, .71, 26.88, 9.48, 2.93, 4.27, 1.85, .28)
            plate("window", "lens", -4.43, .71, 25.37, 8.14, 4.1, 4.45, 1.44, .12)
            # La lectura queda por debajo del reborde exterior. El material
            # lens en WebGL es opaco, por eso no hay una tapa sobre los LED.
            for j in range(6):
                X = -14.28 + 3.91*j
                plate("gauge", "cyan" if j < 5 else "blue", X, .81,
                      2.96, 5.08, 4.39, 4.58, .35, .07, .19)
                plate("glint", "pearl", X+.38, 2.89, 2.43, .25, 4.55, 4.65, skew=.19)
            for side in (-1, 1):
                plate("lip", "steel_dark", -4.43, .71+side*5.15, 26, 1.28,
                      2.96, depth, .32, .19)
                rivet(19.02*side, -5.32*side, 3.07)
            for j, length in enumerate((8.4, 6.2, 3.1)):
                plate("foil", "gold", 12.13+2.31*j, .79, 1.27, length,
                      3, 3.41, .28, .09, .32)
            for j in range(9):
                plate("knurl", "steel_dark", -12.4+j*1.86, -6.39, 1.03, 1.57,
                      3.01, 3.59, bevel=.14, skew=.43)
            for j, length in enumerate((6.82, 3.49, 4.81)):
                plate("scuff", "steel_bare", 12.34-j*.44, -5.68-j*.38,
                      length, .098, 3.03, 3.14)

        elif name == "flux":
            plate("insulator", "paint_dark", 0, 0, 41.72, 16.28, 1.21, 2.96, 3.21, .29)
            plate("well", "rubber", 0, 0, 34.58, 14.47, 2.81, 3.34, 1.45, .18)
            for j in range(7):
                X = (j-3)*4.58
                plate("fin", "steel_bare", X, .63, 2.72, 11.65, 3.22, depth, .57, .33, .32)
                plate("charge", "blue", X-1.53, -5.89, 2.65, 1.83, 3.21, 4.17,
                      .29, .14, .32)
                plate("light", "cyan", X-1.53, -5.89, 1.61, .55, 4.09, 4.29, skew=.32)
            for side in (-1, 1):
                plate("bumper", "rubber", 18.82*side, -.86*side, 3.75, 9.86,
                      2.78, 4.7, 1.22, .31, .14)
                rivet(18.68*side, -.86*side, 4.7)

        elif name == "twin":
            plate("cage", "steel_dark", 0, 0, 42.33, 16.82, 1.15, 3.11, 2.78, .42)
            for side in (-1, 1):
                X = 9.58*side
                plate("seal", "rubber", X, 0, 15.92, 12.04, 3.01, 3.81, 2.77, .19)
                plate("amber", "gold", X, 0, 14.64, 10.85, 3.66, 4.41, 2.58, .19)
                plate("cell", "warm", X, 0, 13.42, 9.58, 4.32, 4.96, 2.36, .21)
                for j in (-1, 0, 1):
                    plate("rib", "steel_dark", X+j*3.67, 0, .92, 12.91, 4.86,
                          depth-.075, .24, .14, side*.16)
                plate("rail", "steel_bare", 0, side*6.91, 33.52, 1.56,
                      3.02, depth, .37, .26)
                plate("terminal", "pearl", 18.94*side, 0, 2.78, 9.54,
                      3.02, 4.54, .83, .23)
                rivet(18.94*side, 0, 4.54)
            plate("separator", "pearl", 0, 0, 2.77, 11.84, 2.98, 5.16, .73, .25)
            plate("divider", "rubber", 0, 0, .84, 8.82, 5.01, depth, .26, .11)

        k.adopt(meshes)
        broken.update(check_packed(ctx, meshes, item["pivot"]))
        bounds = k.extent(meshes)
        tris = k.tris(meshes)
        print(f"[part] {name}: {tris} tris, {bounds}")
        assert tris <= 3100, name
        total += tris
    assert total <= 9000
    assert not broken, sorted(broken)
    print(f"[part] 22: {total} triangles checked at 60000/m")
    k.report(ctx.part)
