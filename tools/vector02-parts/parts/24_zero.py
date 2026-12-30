"""Zero. Millimetres in the aircraft frame, converted to metres about each hinge."""
from math import cos, sin, radians, pi

from mathutils import Vector


def build(ctx):
    k, col = ctx.kit, ctx.col()
    spec = ctx.P["parts"][ctx.part]
    frame, eye, wing = spec["items"]
    pieces = []

    def point(x, y, z):
        return Vector((x, y, z)) * .001 - offset

    def paint(obj, colors):
        mats = list(dict.fromkeys(colors))
        for key in mats:
            obj.data.materials.append(k.mat(key))
        assert len(colors) == len(obj.data.polygons)
        for f, key in zip(obj.data.polygons, colors):
            f.material_index = mats.index(key)

    def loft(name, material, sections, edge=0, cuts=1, smooth=False):
        # The sequence of materials wraps the cross section, then the two end caps.
        n = len(sections[0])
        assert all(len(ring) == n for ring in sections)
        verts = [point(*p) for ring in sections for p in ring]
        faces = []
        for i in range(0, len(verts) - n, n):
            for j in range(n):
                a, b = i + j, i + (j + 1) % n
                faces.append((a, b, b + n, a + n))
        faces += [tuple(reversed(range(n))), tuple(range(len(verts) - n, len(verts)))]
        obj = k.mesh(prefix + name, verts, faces, col, smooth=smooth)
        if isinstance(material, str):
            obj.data.materials.append(k.mat(material))
        else:
            paint(obj, material[:n] * (len(sections)-1) + material[n:])
        if edge:
            k.bevel(obj, edge * .001, cuts)
        pieces.append(obj)
        return obj

    def slab(name, key, boundary, shift, edge=0, cuts=1):
        high = [tuple(a+b for a,b in zip(p, shift)) for p in boundary]
        return loft(name, key, [boundary, high], edge, cuts)

    def revolve(name, centre, rows, segments=16, axis="front"):
        # Material on a row covers the band leading into it. A single skin
        # keeps the nested trim rings watertight, even on the packed grid.
        profile = [(d*.001, r*.001) for d,r,_ in rows]
        obj = k.lathe(prefix + name, profile, col, seg=segments)
        paint(obj, [key for _,_,key in rows[1:] for _ in range(segments)])
        obj.location = point(*centre)
        obj.rotation_euler.x = {"front":pi/2, "back":-pi/2, "down":pi, "top":0}[axis]
        pieces.append(obj)
        return obj

    def stud(at, normal, r=2.1):
        obj = revolve("stud",at,[(-4,0,None),(-4,r,"rubber"),
            (.45,r,"steel_dark"),(1,r*.78,"steel_bare"),
            (1,r*.38,"gunmetal"),(.4,0,"rubber")],6,"top")
        obj.rotation_euler = Vector(normal).to_track_quat("Z","Y").to_euler()

    def eye_cell():
        at = tuple(1000*v for v in eye["at"])
        r, iris, pupil = [eye[key] * 1000 for key in ("radius","iris","pupil")]
        back, front = -eye["back"]*1000, eye["front"]*1000
        revolve("cardan", at, [
            (back,0,None), (back,21,"steel_dark"), (-14,31,"rubber"),
            (-6,42,"gunmetal"), (-1,44,"steel_dark"), (1,46,"gunmetal"),
            (8,46,"steel_dark"), (9,44,"gunmetal"), (11,44,"rubber"),
            (13,r,"oxblood"), (20,r,"oxblood"), (22,46,"carmine"),
            (25,46,"steel_dark"), (28,43,"gunmetal"), (28,42,"steel_bare"),
            (26,41,"steel_dark"), (26,40,"rubber"), (30,39,"gunmetal"),
            (31,37,"steel_dark"), (31,34.5,"paint_dark"), (30,33.5,"steel_bare"),
            (28.5,33,"rubber"), (28.5,32,"oxblood"), (30,31.5,"red"),
            (30,29.8,"red"), (29,29,"carmine"), (29,iris,"oxblood"),
            (31,iris,"carmine"), (34,24,"oxblood"), (38.6,18,"carmine"),
            (41,13,"carmine"), (42.3,pupil,"carmine"), (43.5,5,"red"),
            (front,0,"red")
        ], 40)
        for i in range(8):
            a = radians(22.5 + 45*i)
            x,y,z = at
            revolve("retainer", (x+36.5*cos(a), y-31, z+36.5*sin(a)),
                    [(-1,0,None),(-1,1.6,"gunmetal"),(.3,1.6,"steel_dark"),
                     (.7,1.25,"steel_bare"),(.7,.68,"gunmetal"),(.35,0,"rubber")], 6)

    def fuselage():
        nose, brow, mid, aft, tail = [[round(n*1000) for n in row]
                                    for row in frame["stations_y_halfwidth_top_bottom"]]
        # The structural pan stops behind the moving eye. The split forward
        # hood clears a 52 mm radius about its axis all the way to the brow.
        pan = []
        for y,w,t,b in [(-154,66,36,-55), brow, mid, aft, tail]:
            side = [(w*.26,t-14),(w*.59,t-30),(w*.81,t*.35),(w-10,6),
                    (w-10,-12),(w*.73,b*.78),(w*.43,b)]
            pan.append([(x,y,z) for x,z in side + [(-x,z) for x,z in reversed(side)]])
        loft("pan","steel_dark",pan,2.2)
        revolve("ball_pin",(0,-154,-28),
                [(-5,0,None),(-5,7,"gunmetal"),(15,7,"gunmetal"),(15,0,"steel_dark")])
        # Raised nose, eyebrow and aft hatch share a creased centreline.
        def cover(name, mat, rows, edge, cuts=1):
            rings = []
            for y,w,z,h in rows:
                side = [(w*.66,z), (w,z-h*.4), (w-1,z-h)]
                rings.append([(x,y,u) for x,u in side + [(-x,u) for x,u in reversed(side)]])
            loft(name,mat,rings,edge,cuts)

        cover("brow","carmine",[(-177,31,30,4.5),(-165,34,36,8),(-113,44,60,14),
                                (-88,44,65,19)],1.8,2)
        cover("dorsal","carmine",[(-85,44,66,20),(-52,45,73,20),(-35,42,74,18),
                                  (24,38,69,16),(52,32,65,16)],1.9,2)
        cover("hatch","carmine",[(55,32,64,15),(118,27,47,15),(148,22,39,13)],1.7)
        cover("keel","oxblood",[(-51,16,74,9),(-35,15,78,10),(56,11,68,10),
                                (112,6,51,8)],1.2)
        cover("skylight","lens",[(-102,35,63.8,8),(-86,40,68,9),(-57,37,74,7)],1.25)
        cover("mullion","gunmetal",[(-103,1.8,64.6,5),(-86,2.4,68.8,5),(-55,2.5,75,5)],.55)
        # Tail section of the turbine tunnel, between the canted fins.
        loft("exhaust","gunmetal",[
            [(x,y,z) for x,z in [(-w,19),(w,19),(w+6,9),(w-5,-20),
                                   (-w+5,-20),(-w-6,9)]]
            for y,w in [(134,64),(158,57)]],2)
        for side in (-1,1):
            def skin(name, mat, rows, edge, cuts=1):
                loft(name,mat,[[(side*x,y,z) for x,z in row] for y,row in rows],edge,cuts)

            # The two cheeks arch over the eye, leaving the centre open.
            cheek = [
                (nose[0], [(26,23),(38,20),(54,3),(54,-9),(47,1),(31,16)]),
                (-155, [(34,35),(52,28),(68,6),(64,-5),(54,5),(35,23)]),
                (-113, [(43,54),(67,43),(89,15),(86,6),(64,27),(43,42)]),
                (-78, [(45,58),(74,45),(100,15),(97,6),(71,31),(44,46)])
            ]
            skin("cheek","carmine",cheek,1.55,2)
            skin("shoulder","carmine",[
                (-75, [(45,59),(76,46),(105,21),(99,11),(72,33),(44,46)]),
                (-35, [(44,68),(86,54),(125,22),(117,12),(81,39),(42,55)]),
                (56, [(34,61),(87,49),(133,19),(127,10),(84,35),(32,48)]),
                (92, [(30,52),(79,44),(115,16),(108,8),(76,29),(29,37)])
            ],1.8,2)
            skin("trailing","oxblood",[
                (95, [(30,51),(78,42),(113,16),(106,7),(72,28),(28,36)]),
                (148, [(23,35),(66,28),(88,11),(84,2),(60,17),(20,23)])
            ],1.55)
            chin = [
                (-160, [(53,-5),(65,-13),(60,-38),(54,-50),(53,-40)]),
                (-121, [(54,1),(84,-7),(71,-34),(51,-52),(41,-27)]),
                (-73, [(72,4),(99,-6),(88,-29),(61,-48),(51,-32)])
            ]
            skin("chin","oxblood",chin,1.6,2)
            access_panels(side, cheek, chin)
            # A cheek rail follows the outside of the circular eye socket.
            skin("socket","steel_dark",[
                (nose[0],[(53,-4),(54,-7),(54,-43),(51,-50),(49,-49),(52.8,-38)]),
                (-153,[(55,5),(63,-6),(61,-40),(56,-51),(49,-48),(53,-28)]),
                (-140,[(55,7),(66,-8),(63,-40),(55,-52),(45,-45),(50,-23)])
            ],.45)
            skin("intake","rubber",[
                (-151, [(54,10),(67,2),(63,-12),(55,-13),(51,-2)]),
                (-113, [(61,28),(87,10),(85,-8),(70,-12),(60,-2)]),
                (-72, [(73,30),(99,15),(99,-8),(74,-8),(64,0)])
            ],1.45)
            for j in range(4):
                y = -138 + 14*j
                x = (77,84,91,96)[j]
                slit = [(side*a,b,z) for a,b,z in [
                    (x-10,y-5,-9),(x-2,y-4,-9),(x+3,y+5,5+j*2),(x-6,y+4,6+j*2)]]
                slab("vane","gunmetal",slit,(0,3.5,0),.7)
            # Tailpipe and recessed flame holder.
            revolve("tailpipe",(side*29,155,0),[
                (-3,0,None),(-3,18,"steel_dark"),(4,18,"oxblood"),(10,15,"gunmetal"),
                (10,13.5,"steel_bare"),(6,12,"steel_dark"),(6,10,"rubber"),
                (7,9,"warm"),(7,8,"warm"),(6,7,"gold"),(8,0,"steel_dark")], 16,"back")
            for j in range(3):
                x = 66 - 4*j
                slab("hatch_vent","gunmetal",[(side*a,b,z) for a,b,z in
                    [(x-16,70+8*j,58-1.5*j),(x+9,70+8*j,53-1.5*j),
                     (x+7,74+8*j,52-1.5*j),(x-18,74+8*j,57-1.5*j)]],(0,0,-7),.8)
            # Countersunk fasteners on the hood and removable intake panels.
            for x,y,z,dx,dy in [(16,-157,39.8,0,-.46),(22,-119,57.3,0,-.46),
                                 (56,-86,51.9,.45,-.08),(55,-65,57.3,.37,-.23),
                                 (51,45,58.4,.24,.08),(100,43,41.7,.66,.04)]:
                stud((side*x,y,z),(side*dx,dy,1))
            fin(side)
            nacelle(side)
            hinge(side)

        # The optical centre of the ventral projector is 12 mm across.
        slab("projector_arm","gunmetal",[
            (-16,-132,-52),(16,-132,-52),(14,-132,-84),(8,-132,-105),
            (-8,-132,-105),(-14,-132,-84)],(0,-11,0),1.5)
        revolve("projector",(0,-149,-101),[
            (-21,0,None),(-21,7,"gunmetal"),(-17,10,"steel_dark"),(-5,10,"steel_dark"),
            (-2,9,"steel_bare"),(-2,7,"gunmetal"),(-3,6,"lens"),(0,6,"cyan"),
            (0,0,"cyan")], 16)

    def access_panels(s, cheek, chin):
        # Interpolate the two rails of each side panel at the fastener
        # stations. The gasket and both covers follow the change in rake.
        def on(rows, y, f, rise):
            for (ay,a),(by,b) in zip(rows,rows[1:]):
                if ay <= y <= by:
                    t = (y-ay)/(by-ay)
                    u = Vector(a[1]).lerp(Vector(b[1]),t)
                    v = Vector(a[2]).lerp(Vector(b[2]),t)
                    x,z = u.lerp(v,f)
                    return (s*(x+rise),y,z)
            raise ValueError(y)

        def patch(name,key,rows,stations,rise,edge):
            loft(name,key,[[on(rows,y,f,h) for f,h in
                ((a,-2),(a,rise),(b,rise),(b,-2))] for y,a,b in stations],edge)

        patch("gasket","rubber",cheek,[(-171,.24,.73),(-165,.10,.86),
              (-155,.10,.86),(-113,.10,.86),(-97,.10,.86),(-90,.33,.70)],1.8,.6)
        patch("cover","carmine",cheek,[(-168,.29,.68),(-164,.17,.78),
              (-155,.17,.78),(-113,.17,.78),(-98,.17,.78),(-93,.35,.64)],3.1,.8)
        patch("latch","steel_dark",cheek,[(-149,.37,.59),(-145,.31,.65),
              (-122,.31,.65),(-118,.37,.59)],4.3,.45)
        patch("bail","cyan",cheek,[(-145,.39,.57),(-122,.39,.57)],5.2,.35)
        patch("sill","gunmetal",chin,[(-151,.29,.77),(-144,.15,.82),
              (-121,.15,.82),(-94,.20,.75),(-86,.39,.66)],2,.7)
        for y,f in [(-159,.47),(-105,.34),(-105,.66)]:
            stud(on(cheek,y,f,3.3),(s,-.56, .76),3.3)
        for y in (-138,-101):
            stud(on(chin,y,.47,2.2),(s,-.44,-.42),3.2)

    def fin(s):
        # Swept, canted stabilisers. Sharp trailing edges and a clipped cap.
        def rib(x,y,z,w,chord):
            return [(s*(x+w*u),y+chord*v,z) for u,v in
                    [(-.26,0),(.26,0),(1,.23),(.23,1),(-.23,1),(-1,.23)]]
        loft("stabiliser",["carmine","carmine","oxblood","gunmetal",
             "oxblood","carmine","steel_dark","carmine"],[
                 rib(99,70,35,10,67),rib(110,89,60,9,55),rib(137,142,129,4.4,19),
                 rib(140,149,135,3.5,12)],1.2)
        loft("tip_light","red",[rib(139,146,133,3.3,13),rib(141,150,137,3.8,12)],.55)
        loft("fairing","oxblood",[rib(96,56,24,18,82),rib(103,67,46,14,78),
                                  rib(108,85,54,10,58)],1.45)

    def hinge(s):
        axle = (s*130,15,4)
        revolve("axle",axle,[(-47,0,None),(-47,6,"steel_dark"),
                (-44,10,"gunmetal"),(-35,10,"gunmetal"),(-33,9,"steel_bare"),
                (37,9,"steel_dark"),(40,10,"gunmetal"),(49,10,"gunmetal"),
                (51,8,"steel_bare"),(51,5,"gunmetal"),(52,4,"oxblood"),
                (52,0,"steel_dark")],12)
        for y in (-27,37):
            slab("mount","oxblood",[(s*x,y,z) for x,z in [
                (102,21),(122,15),(134,10),(135,-3),(115,-22),(96,-29)]],(0,21,0),2)

    def nacelle(s):
        x = s*74
        # Side-loading turbine pod, neck and split vanes around the hot bell.
        revolve("lift",(x,-37,0),[
            (31,0,None),(31,28,"steel_dark"),(53,37,"gunmetal"),(59,37,"steel_dark"),
            (62,33,"steel_bare"),(69,33,"rubber"),(74,31,"steel_dark"),
            (86,31,"gunmetal"),(89,30,"steel_dark"),(91,29,"steel_bare"),
            (93,26,"steel_dark"),(98,26,"gold"),(100,27,"warm"),(103,30,"gunmetal"),
            (108,30,"steel_dark"),(114,27,"gunmetal"),(114,24,"steel_bare"),
            (108,21,"steel_dark"),(108,17,"warm"),(105,16,"gold"),(105,12,"rubber"),
            (112,9,"gunmetal"),(114,0,"steel_dark")],16,"down")
        for i in range(4):
            def jaw(z,r,w,h):
                a = i*pi/2
                return [(x+u*cos(a)-v*sin(a), -37+u*sin(a)+v*cos(a), z)
                        for u,v in [(r-h,-w),(r,-w),(r+3,-.58*w),
                                    (r+3,.58*w),(r,w),(r-h,w)]]
            loft("petal","gunmetal" if i%2 else "steel_dark",[
                jaw(-62,32,12,6),jaw(-78,34,16,9),jaw(-105,30,12,5),jaw(-117,26,9,4)],1)
        slab("pod_guard","oxblood",[(s*u,-71,z) for u,z in
            [(46,-38),(93,-31),(104,-48),(95,-62),(56,-71),(43,-57)]],(0,17,0),2)
        for j in (-1,1):
            revolve("microjet",(x+j*13,-62,-69),[
                (0,0,None),(0,7,"steel_dark"),(6,7,"gunmetal"),
                (9,6,"steel_bare"),(9,4,"steel_dark"),(7.5,3,"warm"),(7.5,0,"warm")
            ],8,"down")

    def airfoil():
        root, sweep, tip, corner, rear = [(round(x*1000),round(y*1000))
                                         for x,y in wing["planform"]]
        def section(x):
            q = (x-root[0]) / (sweep[0]-root[0])
            t = 500*((1-q)*wing["root_thickness"]+q*wing["tip_thickness"])
            y = root[1] + q*(sweep[1]-root[1])
            a,b = (corner,tip) if x >= corner[0] else (rear,corner)
            tx,ty = tip if x == sweep[0] else (x,a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]))
            return [(x+(tx-x)*u, y+(ty-y)*u, 4+t*v) for u,v in [
                (0,.08),(.034,.54),(.18,.89),(.31,1),(.67,.68),(.73,.60),
                (.74,.46),(.76,.44),(.775,.55),(.95,.24),(1,.1),(1,-.18),
                (.78,-.44),(.75,-.42),(.73,-.57),(.33,-1),(.12,-.81),(.03,-.48)]]
        loft("wing",[
            "carmine","carmine","carmine","carmine","carmine","oxblood",
            "rubber","gunmetal","oxblood","carmine","steel_dark","gunmetal",
            "rubber","steel_dark","paint_dark","paint_dark","oxblood","carmine",
            "steel_dark","carmine"],[section(x) for x in (root[0],184,250,312,sweep[0])],
            smooth=True)
        # Flush service hatch and the stiffener entering the hinge.
        loft("root_panel","oxblood",[
            [(x,y,z) for y,z in row] for x,row in [
            (138,[(-49,14),(-19,17.25),(21,15.8),(45,11.9),(42,0),(-49,1)]),
            (168,[(-29,14.5),(-3,17),(25,15.5),(39,13.5),(35,4),(-27,5)]),
            (202,[(-9,13.4),(7,15),(25,14),(31,12),(28,6),(-7,6)])]],1.25)
        slab("marker","red",[(292,29.6,4.3),(329,50.5,4.3),(329,51.4,6),
                              (292,30.9,7.2)],(0,1.1,-1.8),.35)
        for x,y,z in [(145,-32,15.9),(145,18,15.8),(183,10,15.5)]:
            stud((x,y,z),(0,0,1))

    for item, builder in ((frame,fuselage),(eye,eye_cell),(wing,airfoil)):
        prefix = item["prefix"] + "_"
        offset = Vector(item["at"])
        builder()
        module = k.join(pieces, prefix+"assembly")
        module.location = item["pivot"]
        k.adopt(module)
        pieces.clear()
        mesh = module.data
        mesh.calc_loop_triangles()
        coords = [Vector(tuple(round(q*60000) for q in v.co)) for v in mesh.vertices]
        for tri in mesh.loop_triangles:
            a,b,c = (coords[i] for i in tri.vertices)
            assert (b-a).cross(c-a).length_squared, (prefix, tri.index, a,b,c)
        print("[part]",prefix,len(mesh.loop_triangles),"tris",k.extent([module]))
    assert k.report(ctx.part)["tris"] <= 14000
