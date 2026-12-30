"""Pequeñas pérdidas de esmalte en el perfil ya montado de Vector."""
from math import radians
from pathlib import Path
from random import Random
from runpy import run_path

import bpy
from mathutils import Vector


# Lugar del roce en la portada, ángulo del arrastre y dimensiones en mm.
# Los fragmentos de una pasada se interrumpen al cambiar de placa.
CASCO = (
    # Canto de la visera y frente.
    (1018, 287, 73, 3.4, 1.2), (1057, 246, 65, 5.3, 2.3),
    (1061, 237, 60, 2.0, 1.0), (1052, 254, 61, 2.1, .85),
    (1098, 169, 51, 9.6, .62), (1103, 169, 52, 3.6, .82),
    (1135, 207, 24, 4.1, 1.4), (1165, 181, 24, 2.3, .78),
    # Arista de la cresta, remate carmín y retorno lateral.
    (1176, 99, 37, 4.2, 1.5), (1225, 69, 35, 12.8, .74),
    (1262, 49, 40, 2.7, 1.3), (1346, 83, 24, 5.4, 1.7),
    (1354, 78, 38, 1.9, .92), (1444, 96, -16, 3.9, .85),
    # Extremo libre del protector de la mejilla y barbilla.
    (1272, 253, 64, 8.8, .58), (1216, 342, 49, 4.8, 1.7),
    (1224, 331, 47, 1.9, 1.0), (1184, 436, 33, 3.1, 1.3),
)

HOMBRO = (
    # Arrastre en el borde exterior y desprendimientos junto a la banda roja.
    (960, 771, 41, 4.8, 1.9), (969, 765, 28, 3.2, 1.25),
    (994, 750, 46, 13.7, .72), (1007, 737, 46, 2.9, .86),
    (1056, 707, 51, 5.5, 1.95), (1062, 698, 66, 2.7, .93),
    (1052, 718, 48, 7.2, .56), (1101, 785, 36, 3.7, 2.25),
    (1093, 789, 27, 2.3, .89), (1168, 689, 34, 5.6, 2.8),
    (1175, 697, 75, 4.7, 1.85), (1179, 683, 21, 2.2, 1.2),
    (1182, 679, 39, 1.5, .89), (1232, 715, 58, 11.3, .65),
    # Encuentro con las lamas y la placa posterior.
    (1393, 697, -39, 4.1, 1.34), (1357, 783, 77, 3.3, 1.12),
    (1448, 838, 69, 5.3, 1.4), (1453, 832, 62, 2.2, .9),
    (1492, 714, -54, 8.6, .61), (1532, 759, -51, 3.7, 1.18),
)


def build_patina(camera, suit, neck, axes):
    trim = run_path(str(Path(__file__).with_name("trim.py")))
    goma, oscuro, metal, pavon = (trim[k] for k in ("GOMA", "ACERO", "PULIDO", "PAVON"))

    def relieve(modulo, centro, largo, ancho, semilla):
        inicio, u, v, n = centro
        rng = Random(semilla)
        surco = largo > 6
        # Cortes transversales cerrados. El fondo va enterrado en la placa.
        # Sobre la cara exterior quedan dos labios desiguales de metal visto
        # con un canal de acero oscurecido entre ellos.
        if surco:
            perfil = (.46, .71, .95, .83, 1., .65, .43)
        elif largo >= 3.3:
            perfil = (.42, .58, 1., .70, .81, .49)
        else:
            perfil = (.55, 1., .71, .46)
        vertices, caras, colores = [], [], []
        if rng.random() < .5:
            perfil = perfil[::-1]
        for j, fraccion in enumerate(perfil):
            x = largo*(j/(len(perfil)-1)-.5)
            mitad = max(.21, .5*ancho*fraccion)
            y = rng.uniform(-1,1)*ancho*(.11 if surco else .16)
            punto = (inicio+u*x+v*y)*.001
            h = rng.uniform(.21,.32)
            fila = ((-1,-.16), (1,-.16), (.84,h), (.46,.114),
                    (-.43,.088), (-.82,h*.71))
            for lado,z in fila:
                q = punto + v*(lado*mitad*.001)
                p, normal, cara, _ = modulo.arbol.ray_cast(q+n*.0012, -n, .0024)
                if cara is None or normal.dot(n) < .94:
                    return False
                m = modulo.base.data
                if m.materials[m.polygons[cara].material_index].name not in (
                        "kit_pearl", "kit_carmine", "kit_oxblood"):
                    return False
                vertices.append(modulo.local @ (p+n*(z*.001)))
            if j:
                filo = metal if surco or rng.random() < .63 else pavon
                canal = oscuro if rng.random() < .7 else pavon
                for i,color in enumerate((goma, pavon, filo, canal, oscuro, goma)):
                    a = (j-1)*6+i
                    b = (j-1)*6+(i+1)%6
                    caras.extend(((a,b,b+6), (a,b+6,a+6)))
                    colores.extend((color,color))
        for tri in ((0,1,3),(0,3,4),(0,4,5),(1,2,3)):
            caras.extend((tri[::-1],tuple(i+len(vertices)-6 for i in tri)))
            colores.extend((oscuro,oscuro))

        # Rechazar saltos de una placa a otra, incluidas las discontinuidades
        # que sólo aparecen en el medio de una raya estrecha.
        vista = modulo.local.inverted()
        for a,b,c in caras:
            medio = vista @ ((vertices[a]+vertices[b]+vertices[c])/3)
            p, normal, _, _ = modulo.arbol.ray_cast(medio+n*.001, -n, .002)
            if p is None or normal.dot(n) < .9 or (medio-p).length > .00039:
                return False
        offset = len(modulo.vertices)
        modulo.vertices.extend(vertices)
        modulo.caras.extend(tuple(offset+i for i in cara) for cara in caras)
        modulo.acabados.extend(colores)
        return True

    def aplicar(base, nombre, vista, zonas):
        modulo = trim["Herrajes"](base,vista)
        for x,y,angulo,largo,ancho in zonas:
            # Buscar esmalte dentro de una pequeña vecindad del punto marcado.
            for dx,dy in ((0,0),(-3,0),(3,0),(0,3),(0,-3),(-4,-4),
                          (4,4),(-4,4),(4,-4),(0,7),(0,-7),(-7,0),(7,0)):
                try:
                    centro = modulo.asiento(x+dx,y+dy,radians(angulo))
                except AssertionError:
                    continue
                if relieve(modulo, centro, largo, ancho, 1672*y+x):
                    break
            else:
                print("[part]",nombre,"sin asiento",x,y)
        total = modulo.montar(nombre)
        bpy.context.view_layer.update()
        objeto = bpy.data.objects[nombre+"_assembly"]
        assert objeto.matrix_world == modulo.base.matrix_world
        m = objeto.data
        m.calc_loop_triangles()
        origen = objeto.location
        coords = [Vector(tuple(round(60000*x) for x in (v.co+origen-origen))) for v in m.vertices]
        for tri in m.loop_triangles:
            a,b,c = (coords[i] for i in tri.vertices)
            cruz = (b-a).cross(c-a)
            assert cruz.length_squared and cruz.normalized().dot(tri.normal) > .8, (nombre,tri.index)
        return total

    tris = aplicar("vhelm","vnick",camera @ suit @ neck @ axes,CASCO)
    tris += aplicar("vchest","vwear",camera @ suit @ axes,HOMBRO)
    assert 0 < tris <= 2700, tris
