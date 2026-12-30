"""Herrajes sobre el perfil ya ajustado. Cotas de taller en mm, puntos en la portada."""
from math import cos, sin, pi, tau

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree


GOMA, ACERO, PULIDO, PAVON = range(4)


class Herrajes:
    def __init__(self, base, vista):
        self.base = bpy.data.objects[base + "_assembly"]
        self.local = vista.inverted()
        m = self.base.data
        self.arbol = BVHTree.FromPolygons(
            [vista @ v.co for v in m.vertices], [p.vertices[:] for p in m.polygons],
            all_triangles=True)
        self.vertices, self.caras, self.acabados = [], [], []

    def asiento(self, x, y, giro=0):
        # Primer contacto en la malla triangulada. El plano tangente acompaña
        # la inclinación de la placa al girar el cuello o levantar el hombro.
        rayo = Vector(((x/1672-.5)*.48*16/9, (.5-y/941)*.48, 1))
        p, n, cara, _ = self.arbol.ray_cast(rayo, Vector((0, 0, -1)))
        assert cara is not None and n.z > .35, (self.base.name, x, y)
        d = Vector((cos(giro), sin(giro), 0))
        d.z = -d.dot(n)/n.z
        d.normalize()
        return p*1000, d, n.cross(d), n

    def pieza(self, asiento, filas):
        """Contornos antihorarios del fondo al frente, con biseles por tramo."""
        p, u, v, n = asiento
        self.perfil((material, [self.local @ ((p+u*x+v*y+n*z)*.001) for x, y, z in puntos])
                    for material, puntos in filas)

    def perfil(self, filas, curvo=False):
        def tapa(fila, material):
            # La ventilación tiene tres tramos curvos. Cerrar cada uno en su
            # propio plano para que una diagonal larga no atraviese la lama.
            if curvo:
                for i in range(3):
                    self.caras.append((fila[i], fila[i+1], fila[-2-i], fila[-1-i]))
                    self.acabados.append(material)
            else:
                self.caras.append(fila)
                self.acabados.append(material)

        for k, (material, puntos) in enumerate(filas):
            inicio = len(self.vertices)
            self.vertices.extend(puntos)
            fila = list(range(inicio, len(self.vertices)))
            if not k:
                tapa(fila[::-1], GOMA)
            else:
                assert len(fila) == len(previa)
                for i in range(len(fila)):
                    j = (i+1) % len(fila)
                    self.caras.append((previa[i], previa[j], fila[j], fila[i]))
                    self.acabados.append(material(i) if callable(material) else material)
            previa = fila
        tapa(fila, material if isinstance(material, int) else ACERO)

    def montar(self, nombre):
        m = bpy.data.meshes.new(nombre)
        m.from_pydata(self.vertices, [], self.caras)
        for key in ("rubber", "steel_dark", "steel_bare", "gunmetal"):
            m.materials.append(bpy.data.materials["kit_" + key])
        for cara, acabado in zip(m.polygons, self.acabados):
            cara.material_index = acabado
        m.update()
        ob = bpy.data.objects.new(nombre + "_assembly", m)
        self.base.users_collection[0].objects.link(ob)
        ob.parent = self.base.parent
        ob.matrix_local = self.base.matrix_local
        m.calc_loop_triangles()
        print("[part]", ob.name, len(m.loop_triangles), "tris")
        return len(m.loop_triangles)


def tornillo(module, asiento, radio, lados=12):
    # Roseta oscura, hombro biselado y alojamiento Allen rebajado.
    def anillo(r, z, hexagonal=False):
        for i in range(lados):
            a = tau*i/lados
            f = .8660254 if hexagonal and lados == 12 and i % 2 else 1
            yield radio*r*f*cos(a), radio*r*f*sin(a), z

    module.pieza(asiento, (
        (GOMA, anillo(1, -1.45)),
        (GOMA, anillo(1, .22)),
        (PAVON, anillo(.82, .64)),
        (PULIDO, anillo(.69, .89)),
        (ACERO, anillo(.37, .89, True)),
        (PAVON, anillo(.27, .71, True)),
        (GOMA, anillo(.27, .23, True))))


def eje(module):
    centro = module.asiento(1360, 225)
    p, u, v, n = centro
    # Buje solidario a la sien. Tres pares de entallas en el retén.
    # En el borde de ataque y junto a las entallas asoma el metal sin pavonar.
    def aro(r, z, rebaje=0):
        for i in range(60):
            a = tau*i/60
            h = z - (rebaje if i % 20 in (6, 7, 10, 11) else 0)
            yield r*cos(a), r*sin(a), h

    def canto(i):
        return PULIDO if i % 20 in (5, 11) or 20 <= i <= 26 else ACERO

    module.pieza(centro, (
        (GOMA, aro(19, -7.6)),
        (GOMA, aro(19, .55)),
        (PAVON, aro(18.57, 1.16)),
        (GOMA, aro(18.20, 1.16)),
        (ACERO, aro(18.20, 2.53, .77)),
        (canto, aro(17.65, 3.09, .85)),
        (PAVON, aro(14.94, 3.09, .85)),
        (ACERO, aro(14.52, 2.60, .70)),
        (GOMA, aro(14.52, 1.56)),
        (GOMA, aro(13.91, 1.56)),
        (PAVON, aro(13.7, 2.32)),
        (ACERO, aro(13.31, 2.59)),
        (GOMA, aro(12.96, 2.20)),
        (GOMA, aro(12.96, 1.52))))
    for i in range(3):
        a = tau*(i/3 + .018)
        asiento = (p + 16.24*(u*cos(a)+v*sin(a)) + n*3.04, u, v, n)
        tornillo(module, asiento, 1.19, 6)

    # Dos mitades dejan a la vista el fondo de la ranura diagonal y
    # el hexágono central. La herramienta gastó parte del flanco superior.
    for lado in (1, -1):
        def cabeza(r, ranura, h):
            for i in range(21):
                a = .08 + (pi-.16)*i/20
                yield r*cos(a), ranura if i in (0, 20) else r*sin(a), h
            # El chaflán continúa por dentro del alojamiento de la llave.
            c = ranura - .7
            for lado_x in (-1, 1):
                labio = (lado_x*(3.55+c*.55), ranura, h)
                fondo = (lado_x*(2.04+c*.58), 3.45+c, h)
                yield from ((labio, fondo) if lado_x < 0 else (fondo, labio))

        d = lado*(u*cos(.65) + v*sin(.65))
        module.pieza((p, d, n.cross(d), n), (
            (GOMA, cabeza(12.48, .70, .94)),
            (PAVON, cabeza(12.48, .70, 3.12)),
            (lambda i: PULIDO if i in (6, 7, 20, 24) and lado > 0 else ACERO,
             cabeza(12.06, 1.02, 3.72)),
            (PAVON, cabeza(11.68, 1.24, 3.52))))


def tomas(module):
    # panel("gill") de 26_vector_mantle deja en cada ranura un contorno
    # de ocho vértices comunes entre el labio de acero y la cara de goma.
    # Leerlo después del ajuste conserva el largo y la torsión de las tres.
    m = module.base.data
    goma, acero = set(), set()
    for f in m.polygons:
        nombre = m.materials[f.material_index].name
        if nombre == "kit_rubber":
            goma.update(f.vertices)
        elif nombre == "kit_steel_bare":
            acero.update(f.vertices)
    ids = sorted(i for i in goma & acero if m.vertices[i].co.x > .2)
    assert len(ids) == 3*8, ids
    for j in range(0, len(ids), 8):
        aro = [m.vertices[i].co*1000 for i in ids[j:j+8]]
        centros = [(aro[i]+aro[7-i])*.5 for i in range(4)]
        tramos = []
        for i in range(4):
            u = (centros[min(i+1, 3)]-centros[max(i-1, 0)]).normalized()
            n = u.cross(aro[i]-aro[7-i]).normalized()
            assert n.x > 0
            tramos.append((aro[7-i], aro[i], u, n))

        def borde(extremo, inferior, superior, altura, caida=0):
            fila = []
            for t in (inferior, superior):
                for i, (a, b, u, n) in enumerate(tramos):
                    dx = extremo if i == 0 else -extremo if i == 3 else 0
                    h = altura if t == inferior else altura-caida
                    fila.append((a.lerp(b, t)+dx*u+h*n)*.001)
            return fila[:4] + fila[4:][::-1]

        module.perfil((
            (GOMA, borde(-.12, -.018, 1.018, -1.1)),
            (PAVON, borde(-.12, -.018, 1.018, 1.02)),
            (ACERO, borde(.38, .045, .955, 1.88)),
            (PAVON, borde(.83, .11, .89, 1.88)),
            (GOMA, borde(1.26, .17, .83, 1.23))), curvo=True)
        module.perfil((
            (PAVON, borde(1.74, .22, .54, .64)),
            (ACERO, borde(1.88, .24, .53, 1.97, .43)),
            (PAVON, borde(2.10, .27, .51, 2.12, .43))), curvo=True)


def build_trim(camera, suit, neck, axes):
    casco = Herrajes("vhelm", camera @ suit @ neck @ axes)
    eje(casco)
    for x, y, r in ((1185, 145, 2.39), (1121, 209, 2.10), (1212, 190, 1.98),
                    (1414, 177, 2.04), (1475, 253, 1.86), (1209, 395, 1.6)):
        tornillo(casco, casco.asiento(x, y, x*.31), r)

    hombro = Herrajes("vchest", camera @ suit @ axes)
    for x, y, r in ((1485, 677, 3.34), (1502, 815, 3.78), (1359, 849, 1.95),
                    (1251, 871, 2.86), (1366, 765, 1.72)):
        tornillo(hombro, hombro.asiento(x, y, x*.31), r)
    tomas(hombro)
    total = casco.montar("vhinge") + hombro.montar("vrivet")
    assert total <= 5200, total
    bpy.context.view_layer.update()
