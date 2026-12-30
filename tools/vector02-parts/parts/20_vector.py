"""Operator modules. Detail profiles in mm, positive depth toward the operator."""
from math import cos, sin, radians, pi


def build(ctx):
    k, col = ctx.kit, ctx.col()
    spec = k.P["parts"][ctx.part]
    items = {i["id"]: i for i in spec["items"]}
    batch = []

    def select(key):
        nonlocal prefix, centre
        item = items[key]
        prefix = item["prefix"] + "_"
        centre = tuple(a + b for a, b in zip(spec["origin"], item["at"]))
        return item

    def xyz(x, d, z):
        return (centre[0] + x / 1000, -d / 1000, centre[2] + z / 1000)

    def panel(name, mat, outline, back, front, edge=0, steps=1):
        n = len(outline)
        verts = [xyz(x, d, z) for d in (back, front) for x, z in outline]
        faces = [tuple(reversed(range(n))), tuple(range(n, 2*n))]
        for j in range(n):
            q = (j + 1) % n
            faces.append((j, q, n+q, n+j))
        ob = k.mesh(prefix+name, verts, faces, col, k.mat(mat))
        if edge:
            k.bevel(ob, edge / 1000, steps)
        batch.append(ob)

    def strip(name, mat, x, z, w, h, back, front, edge=0, angle=0):
        a = radians(angle)
        path = [(x + u*cos(a) - v*sin(a), z + u*sin(a) + v*cos(a))
                for u, v in ((-w/2,-h/2), (w/2,-h/2), (w/2,h/2), (-w/2,h/2))]
        panel(name, mat, path, back, front, edge)

    def turn(name, mat, profile, x=0, z=0, n=24):
        ob = k.lathe(prefix+name, [(d/1000, r/1000) for d, r in profile],
                     col, k.mat(mat), seg=n, closed=profile[0][1] > 0)
        ob.rotation_euler.x = pi/2
        ob.location = xyz(x, 0, z)
        batch.append(ob)

    def arc(name, mat, r, width, start, sweep, back, front, steps):
        theta = [radians(start + sweep * i/steps) for i in range(steps+1)]
        panel(name, mat, [(r*cos(a), r*sin(a)) for a in theta] +
              [((r-width)*cos(a), (r-width)*sin(a)) for a in reversed(theta)],
              back, front)

    def finish(name):
        ob = k.join(batch, prefix + name)
        k.adopt(ob)
        batch.clear()
        # Catch bevels narrower than the packed vertex grid in export.py.
        ob.data.calc_loop_triangles()
        for triangle in ob.data.loop_triangles:
            points = [tuple(round(v*60000) for v in ob.data.vertices[i].co)
                      for i in triangle.vertices]
            assert len(set(points)) == 3, (ob.name, points)
        print("[part]", ob.name, k.extent([ob]), k.tris([ob]), "tris")

    prefix, centre = "", ()
    base = select("sight")
    w, t, h = [500*v for v in base["size"]]
    panel("housing", "gunmetal",
          [(-w+5,-h),(w-5,-h),(w,-h+5),(w,h-6),(w-6,h),(-w+6,h),(-w,h-6),(-w,-h+5)],
          0, 2*t, 1000*base["bevel"], 3)
    lens = select("range")
    a,b,c,d = [1000*r for r in lens["rings"]]
    n = lens["segments"]
    turn("boot", "rubber", [(10,8),(10,a),(11.5,a),(12.5,a-.8),(12.5,8)], n=n)
    turn("bezel","steel_bare",[(11.8,b-.8),(11.8,b+1),(13.5,b+1),(14,b+.45),(14,b),(13.4,b-.8)], n=n)
    turn("barrel","steel_dark",[(12,c-.4),(12,b),(13.6,b),(13.9,b-.45),(13.9,c+.45),(13.4,c-.4)], n=n)
    turn("glass","lens",[(12,0),(12,c),(13,c),(13.42,7),(13.66,4),(13.75,0)], n=n)
    for i in range(3):
        arc("target","cyan",d,.95,101+i*120,98,13.38,13.8,7)
    turn("point","warm",[(13.66,0),(13.66,.85),(13.92,.85),(13.92,0)], n=10)
    panel("index","warm",[(-1.4,11.2),(1.4,11.2),(0,7.65)],13.3,14)
    for sign in (-1,1):
        strip("index_seat","steel_dark",13.3*sign,0,2.4,3.7,10,12.1,.35)
        strip("axis","pearl",13.3*sign,0,2.2,.8,11.8,12.3)
    ear = select("ears")
    w,t,h = [v*1000 for v in ear["size"]]
    for sign in (-1,1):
        x = sign*ear["dx"]*1000
        strip("jaw","rubber",x,0,w,h,10,12.5,.65)
        for j in range(ear["cuts"]+1):
            strip("tooth","blue",x,(j-2)*3,w,2.15,12,14,.38,sign*11)
        for z in (-10.3,10.3):
            turn("anchor","steel_bare",[(12,1),(12,2.35),(13.4,2.35),(14,1.85),(14,1),(13.6,.8)], x,z,12)
    finish("collimator")

    base = select("cuff")
    w,t,h = [v*500 for v in base["size"]]
    side = [(19,-h),(28,-39),(30,-23),(w,-16),(w,3),(30,13),
            (w,24),(w,35),(23,h)]
    pad = side + [(-x,z) for x,z in reversed(side)]
    panel("backing","rubber",pad,0,8.4,1000*base["bevel"],3)
    # Three lobes overlap the flexible backing at distinct heights.
    for shape, mat in [
        ([(20,16),(28,22),(29,33),(20,42)],"paint_dark"),
        ([(18,-32),(24,-21),(26,-15),(26,1),(22,14)],"braid"),
        ([(18,-42),(24,-36),(25,-33)],"paint_dark")]:
        panel("pad",mat,shape+[(-x,z) for x,z in reversed(shape)],8,2*t if mat=="braid" else 9.55,.75,2)
    strip("tab_plate","rubber",0,27,50,13,9.4,10,.25)
    for sign in (-1,1):
        for outline in (
            [(21,-30),(26,-25),(32,-16),(32,0),(29,6),(25,3),(25,-16)],
            [(18,11),(24,7),(30,15),(32,27),(29,36),(25,31),(25,22),(21,17)]):
            panel("guard","gunmetal",[(x*sign,z) for x,z in outline],6.8,9.65,.95,2)
        strip("seam","rubber",sign*28.6,-8,3.5,19,9.25,9.8,.15)
        for j in range(6):
            strip("thread","braid",sign*28.6,-15.4+3*j,1.75,1.05,9.65,10,.1,sign*27)
        for z in (-37,37):
            for j in range(4):
                strip("stitch","braid",sign*(7+4*j),z,2.7,1,9.4,10.0,.1,sign*10)
    tabs = select("tabs")
    gap = 2
    w = (1000*tabs["size"][0] + gap) / tabs["count"] - gap
    h = 500*tabs["size"][2]
    for j in range(tabs["count"]):
        x = (j-1)*(w+gap)
        panel("knuckle","blue" if j == 1 else "gunmetal",
              [(x-w/2,-h+3),(x-w/2+3,-h),(x+w/2-3,-h),(x+w/2,-h+3),
               (x+w/2,h),(x-w/2,h)],10,11.75,.8,2)
        strip("crease","steel_dark",x,1,w-4,1.8,11.5,12.0,.15)
    dial = select("dial")
    a,b,c,d = [1000*r for r in dial["rings"]]
    n = dial["segments"]
    turn("case","steel_dark",[(10,12),(10,a-1.5),(11,a),(14.6,a),(16,a-1.4),(16,b-1),(14,12)],n=n)
    turn("lip","steel_bare",[(15,b),(15,b+2),(16.2,b+2),(17,b+.9),(17,b)],n=n)
    turn("face","gunmetal",[(14,d-1),(14,b),(16.8,b),(17.5,b-.7),(17.5,c),(17.1,c-.5),(16,d-1)],n=n)
    turn("gasket","blue",[(15,d-.6),(15,c),(17.15,c),(17.3,d+.5),(16.6,d-.6)],n=n)
    turn("crystal","lens",[(10,0),(10,d),(16.7,d),(17.37,11),(17.66,6),(17.73,0)],n=n)
    for i in range(dial["ticks"]):
        angle = i*360/dial["ticks"]
        r = (b+c)/2-.3
        strip("tick","warm" if i == 3 else ("cyan" if i%3==0 else "pearl"),
              r*cos(radians(angle)), r*sin(radians(angle)),
              2.6 if i%3==0 else 1.65, 1.4 if i%3==0 else .9,17.15,17.85,.15,angle)
    for i in range(3):
        arc("sweep","cyan" if i == 0 else "blue",12,1,15+i*120,105,16.95,17.56,8)
    # High contrast navigation needle and off-axis returns under the outer lip.
    panel("needle","cyan",[(-5,-5),(1,8),(5,-5),(0,-2)],17.4,18)
    for x,z in ((-7,2),(7,5),(5,-8)):
        turn("echo","warm",[(17.38,0),(17.38,1.05),(17.87,1.05),(17.87,0)],x,z,8)
    finish("bracer")
    k.report(ctx.part)
