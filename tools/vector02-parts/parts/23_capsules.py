"""Carcasas de utilería de Vector Zero. Eje local Z, pivote en el centro."""
from math import pi


# Cada fila da la cota y el radio como fracción de las semidimensiones.
# El material cubre la franja desde el punto anterior hasta el actual.
VAPOR = [
    (0, .838, None),
    (.045, .838, "cyan"),
    (.058, .892, "steel_bare"),
    (.111, .892, "blue"),
    (.125, .847, "steel_dark"),
    (.174, .847, "cyan"),
    (.188, .897, "blue"),
    (.204, .897, "blue"),
    (.215, .880, "steel_dark"),
    (.674, .880, "pearl"),
    (.712, .816, "pearl"),
    (.751, .816, "gunmetal"),
    (.761, .964, "blue"),
    (.791, 1, "rubber"),
    (.836, 1, "rubber"),
    (.846, .966, "steel_dark"),
    (.863, .966, "blue"),
    (.874, 1, "rubber"),
    (.921, 1, "rubber"),
    (.968, .909, "rubber"),
    (1, .747, "rubber"),
    (1, .588, "pearl"),
    (.967, .524, "blue"),
    (.967, 0, "steel_dark"),
]

PRISM = [
    (0, .795, None),
    (.226, .795, "gunmetal"),
    (.242, .938, "steel_dark"),
    (.258, 1, "gold"),
    (.308, 1, "warm"),
    (.329, .974, "gold"),
    (.352, .885, "gunmetal"),
    (.406, .935, "pearl"),
    (.634, .865, "pearl"),
    (.662, .760, "steel_bare"),
    (.687, .753, "gunmetal"),
    (.697, .820, "gold"),
    (.724, .820, "gold"),
    (.739, .746, "steel_dark"),
    (.768, .746, "gunmetal"),
    (.809, .788, "pearl"),
    (.925, .638, "pearl"),
    (.958, .489, "gold"),
    (.945, .420, "lens"),
    (.987, .278, "warm"),
    (1, 0, "warm"),
]

# Ópticas radiales. El reborde arranca dentro de la cintura de grafito.
EYE = [
    (.717, .282, None),
    (.864, .282, "steel_dark"),
    (.905, .247, "steel_bare"),
    (.905, .206, "gold"),
    (.868, .184, "gunmetal"),
    (.905, .159, "lens"),
    (.950, .129, "warm"),
    (.971, .080, "warm"),
    (.979, 0, "gold"),
]


def build(ctx):
    from mathutils import Vector

    kit, col = ctx.kit, ctx.col()
    spec = ctx.P["parts"][ctx.part]

    def skin(name, rows, height, radius, sides, mirror=False):
        profile = [(z * height, r * radius) for z, r, _ in rows]
        colors = [key for _, _, key in rows[1:]]
        if mirror:
            profile = [(-z, r) for z, r in profile[:0:-1]] + profile
            colors = colors[::-1] + colors
        shell = kit.lathe(name, profile, col, seg=sides)
        slots = list(dict.fromkeys(colors))
        for key in slots:
            shell.data.materials.append(kit.mat(key))
        # Una cara por sector y banda, también en ambos polos.
        assert len(shell.data.polygons) == len(colors) * sides
        for face in shell.data.polygons:
            face.material_index = slots.index(colors[face.index // sides])
        return shell

    for item in spec["items"]:
        prefix = item["prefix"] + "_"
        width, depth, height = item["size"]
        assert width == depth
        r, h = width / 2, height / 2
        vapor = item["id"] == "vapor"
        pieces = [skin(prefix + "shell", VAPOR if vapor else PRISM, h, r, 24, True)]
        for i in range(8):
            if vapor:
                # Nervaduras azules intercaladas con apoyos de goma.
                for side in (-1, 1):
                    material = kit.mat("blue" if i % 2 else "rubber")
                    rib = kit.box(prefix + "grip", (.056*r, .15*r, .386*h), col,
                                  material, (.895*r, 0, side*.445*h))
                    kit.bevel(rib, .016*r, 1)
                    pieces.append(kit.at_angle(rib, 45*i))
            else:
                eye = skin(prefix + "eye", EYE, r, r, 12)
                eye.rotation_euler = (0, pi/2, pi*i/4)
                pieces.append(eye)
        # Consolidar en espacio local para que el pivote no se desplace
        # al girar en la mano del robot o durante la trayectoria.
        module = kit.join(pieces, prefix + "hull")
        module.location = item["pivot"]
        kit.adopt(module)
        bounds = kit.extent([module])
        # Reproducir las coordenadas enteras del exportador antes de
        # admitir la pieza en el conjunto, sin escribir el paquete.
        transform = kit.root().matrix_world.inverted() @ module.matrix_world
        pivot = Vector(item["pivot"])
        coords = []
        for vertex in module.data.vertices:
            p = transform @ vertex.co - pivot
            xyz = tuple(round(60000 * v) for v in (p.x, p.z, -p.y))
            assert all(-32768 <= v <= 32767 for v in xyz)
            coords.append(Vector(xyz))
        module.data.calc_loop_triangles()
        triangles = module.data.loop_triangles
        assert len(triangles) == kit.tris([module])
        for tri in triangles:
            a, b, c = (coords[i] for i in tri.vertices)
            assert (b-a).cross(c-a).length_squared > 0, (item["id"], tri.index)
        print("[part]", item["id"], bounds, len(triangles), "tris, 60000 OK")
        for axis, size in enumerate(item["size"]):
            center = item["pivot"][axis]
            assert abs(bounds["min"][axis] - (center - size/2)) < kit.tolerance()
            assert abs(bounds["max"][axis] - (center + size/2)) < kit.tolerance()
    assert kit.report(ctx.part)["tris"] <= 6200
