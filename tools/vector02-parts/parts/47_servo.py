"""Transmisiones de la escolta. Medidas de taller en mm, saliente hacia -Y."""
from math import pi, cos, sin
from mathutils import Vector


def build(ctx):
    k, col = ctx.kit, ctx.col()
    plan = k.P["parts"][ctx.part]
    batch = []

    def anchor(obj, x, d, z):
        obj.location = pivot + Vector((x, -d, z)) * .001
        batch.append(obj)
        return obj

    def block(name, mat, x, d, z, w, t, h, bevel=0, angle=0):
        size = (w*.001, t*.001, h*.001)
        obj = anchor(k.box(name, size, col, k.mat(mat)), x, d, z)
        obj.rotation_euler.y = -angle
        if bevel:
            k.bevel(obj, bevel*.001, 1)

    def turned(name, mat, profile, seg, x=0, z=0, depth=None):
        coords = [(a*.001, r*.001) for a, r in profile]
        obj = k.lathe(name, coords, col, k.mat(mat), seg, closed=profile[0][1] > 0)
        if depth is None:
            obj.rotation_euler.x = pi/2
        anchor(obj, x, depth or 0, z)

    def actuator(r, d):
        # Junta, corona con asientos para bulones y doble pista de guía.
        turned("gasket", "rubber", [(0,0),(0,r-4),(3,r),(13,r),(16,r-4),(16,0)], 24)
        turned("rim", "steel_dark", [(12,34),(12,57),(22,57),(27,52),(27,36),(25,34)], 24)
        turned("copper", "gold", [(16,29),(16,33),(24,33),(24,29)], 20)
        turned("seat", "steel_bare", [(15,21),(15,29),(27,29),(30,26),(30,21)], 20)
        turned("hub", "gunmetal", [(15,0),(15,21),(32,21),(36,17),(36,0)], 16)
        turned("socket", "steel_bare", [(34,0),(34,14),(d-1.5,14),(d-.5,12),(d-.5,0)], 8)
        turned("drive", "paint_dark", [(d-.8,0),(d-.8,7),(d,7),(d,0)], 6)
        for i in range(6):
            a = i*pi/3
            x, z = 44*cos(a), 44*sin(a)
            turned("bolt", "steel_bare", [(26,0),(26,7),(30,7),(31,5),(31,0)], 8, x, z)
            turned("hex", "rubber", [(30.5,0),(30.5,3),(31.3,3),(31.3,0)], 6, x, z)
            for off in (.18, .87):
                b = a+off
                block("tooth","gunmetal",57*cos(b),17,57*sin(b),6,8,6,angle=b)
        for i in range(3):
            a = i*2*pi/3+pi/6
            block("locator","pearl",46*cos(a),27,46*sin(a),17,6,13,1.3,a)
            block("slot","oxblood",46*cos(a),30,46*sin(a),12,2,5,angle=a)

    def piston(w, d, h):
        # Dos anclajes al chasis, camisa con retén y vástago pulido.
        block("spine","rubber",0,4,0,31,8,2*h-24,2)
        for sign in (-1, 1):
            z = sign*(h-14)
            block("anchor","steel_dark",0,13,z,w,26,28,4)
            turned("pin","steel_bare",[(25,0),(25,10),(31,10),(33,8),(33,0)],10,0,z)
            turned("socket","paint_dark",[(32,0),(32,4),(33.4,4),(33.4,0)],6,0,z)
            # Ramales flexibles que se cierran sobre los racores de las tapas.
            points = [(sign*x*.001, -v*.001, y*.001) for x,v,y in
                      [(21,17,-91),(25,20,-68),(25,21,-24),(22,21,2),
                       (21,20,34),(25,19,63),(21,17,91)]]
            mat = "gold" if sign == 1 else "braid"
            anchor(k.pipe("line", points, .0048, col, k.mat(mat), 8, smooth=False),0,0,0)
            for y in (-82, 72):
                turned("feed","steel_bare",[(y,0),(y,7),(y+10,7),(y+10,0)],8,sign*22,depth=18)
            block("clip","steel_dark",0,23,sign*58,w-3,26,9,2)
            block("stripe","gold",0,36,sign*58,27,2,4)
        turned("barrel","gunmetal",[(-85,0),(-85,14),(-16,14),(-12,12),(-12,0)],12,depth=20)
        turned("seal","steel_dark",[(-18,0),(-18,16),(-15,17.5),(-5,17.5),(-2,15),(-2,0)],12,depth=d-18)
        turned("lip","gold",[(-11,16),(-11,18),(-8,18),(-8,16)],12,depth=20)
        turned("rod","steel_bare",[(-4,0),(-4,9),(86,9),(86,0)],12,depth=20)
        turned("sheath","rubber",[(49,0),(49,13),(84,13),(84,0)],12,depth=20)

    for item in plan["items"]:
        key = item["prefix"]
        pivot = Vector(item["pivot"])
        w, d, h = [n*1000 for n in item["size"]]
        if key == "actuator":
            actuator(w/2, d)
        elif key == "piston":
            piston(w, d, h/2)
        else:
            raise ValueError(key)
        mesh = k.join(batch, key+"_drive")
        batch.clear()
        k.adopt(mesh)
        bounds = k.extent([mesh])
        for axis in range(3):
            center = plan["origin"][axis] + item["at"][axis]
            half = .5*item["size"][axis]
            assert abs(bounds["min"][axis]-(center-half)) < k.tolerance(), (key, bounds)
            assert abs(bounds["max"][axis]-(center+half)) < k.tolerance(), (key, bounds)
        mesh.data.calc_loop_triangles()
        count = len(mesh.data.loop_triangles)
        print("[part]", key, count, bounds)
        assert count <= (2000 if key == "actuator" else 1500)
    assert k.report(ctx.part)["tris"] <= plan["budget"]
