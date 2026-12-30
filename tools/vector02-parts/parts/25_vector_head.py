"""Vector. Cranial mount, visor and facial planes. Local dimensions in mm."""
from math import sin, cos, radians, pi, sqrt

from mathutils import Vector


def build(ctx):
    k, col = ctx.kit, ctx.col()
    helmet, head = ctx.P["parts"][ctx.part]["items"]
    pieces = []

    def mesh(name, points, faces, colors, smooth=True, bevel=0):
        ob = k.mesh(prefix + name, [Vector(p) * .001 for p in points], faces, col, smooth=smooth)
        if isinstance(colors, str):
            colors = [colors] * len(faces)
        palette = list(dict.fromkeys(colors))
        for key in palette:
            ob.data.materials.append(k.mat(key))
        assert len(colors) == len(ob.data.polygons), name
        for f, key in zip(ob.data.polygons, colors):
            f.material_index = palette.index(key)
        if bevel:
            k.bevel(ob, bevel * .001, 1)
        pieces.append(ob)
        return ob

    def sweep(name, rows, colors, smooth=True, bevel=0):
        n = len(rows[0])
        assert all(len(row) == n for row in rows)
        points = [p for row in rows for p in row]
        faces, keys = [], []
        for i in range(len(rows)-1):
            for j in range(n):
                a, b = i*n + j, i*n + (j+1) % n
                faces.append((a,b,b+n,a+n))
                keys.append(colors(i,j) if callable(colors) else colors)
        cap = colors(0,n) if callable(colors) else colors
        if name == "portrait":
            for start in (0,len(points)-n):
                points.append(sum(map(Vector,points[start:start+n]),Vector())/n)
                for j in range(n):
                    faces.append((start+j,start+(j+1)%n,len(points)-1))
                    keys.append(cap)
        else:
            faces.extend((tuple(reversed(range(n))), tuple(range(len(points)-n,len(points)))))
            keys.extend([cap] * 2)
        return mesh(name, points, faces, keys, smooth, bevel)

    def ellipse(name, rows, mat, n=24):
        sweep(name, [[(rx*sin(2*pi*j/n), y-ry*cos(2*pi*j/n), z)
                      for j in range(n)] for z,y,rx,ry in rows], mat)

    def face():
        # Horizontal facial depth samples, with extra columns around the alae,
        # philtrum and lip commissures. Each loop closes behind the cheek.
        xs = (0, 2.8, 5.3, 7.3, 9, 11, 13, 15.5, 18, 21, 24, 27, 32)
        guides = {round(1000*z): (-1000*y,1000*w)
                  for z,y,w in head["profile_z_front_halfwidth"]}
        # z, half width, rear limit, depth at each sample (positive towards front).
        data = [
            (58,79,-45,95,95,95,95,95,95,94,94,94,93,92,91,89),
            (0,78,-50,98,98,98,98,98,97,96,95,94,93,92,90,88),
            (-23,76,-50,101,101,100,99,98,97,96,95,94,93,92,91,89),
            (-30,75,-48,111,110,106,103,100,98,97,96,95,94,93,92,90),
            (-37,74,-47,119,118,113,108,104,101,100,99,97,96,95,93,91),
            (-43,72,-44,125,124,121,114,109,107,105,102,99,97,95,93,91),
            (-46,71.5,-43,127.6,127,124.5,119.5,114,111,109,105,100,97,95,93,90),
            (-47,71,-42,128,127.5,125,121,116,113,111,106,100,97,95,93,90),
            (-49,70.6,-41,127.4,127,125,121,117,115,113,107,100,97,95,93,90),
            (-50.6,70,-40,125.4,125,123,119,116,114,113,108,100,97,95,93,90),
            (-51.7,70,-39,122.2,122,117,114,113,112,111,107,100,97,95,93,89.5),
            (-52.9,70,-38,118.4,117,111,108,108,109,110,106,100,97,95,93,89.5),
            (-54,69.6,-37,115,113,110,108,108,108,108,104,99,97,95,93,89),
            (-55.4,69.3,-36,111,110,108,106,106,106,105,102,99,97,95,93,89),
            (-57,69,-35,107,107,106,105,104,103,102,101,99,97,95,93,89),
            (-60,68,-33,104,105,105,104,103,102,101,100,99,97,95,93,88),
            (-64,67,-30,102,103,104,103,102,101,100,99,98,96.5,95,92,87),
            (-67,66,-27,102,103,104,103.8,103,102,101,99.7,98,96,94,91.5,86),
            (-69,65.5,-25,103,104,105,104.5,104,103,102,100,98,96,93.5,91,85.5),
            (-70,65,-24,103,104,104.6,104,103,102,101,99,97.5,95,93,90,85),
            # The last rings have a continuous radial section across the
            # cheek, controlled by the centreline and curvature at the chin.
            (-71.8,64,-22,101.55),(-72.45,64,-21,99.2),
            (-73.15,64,-20,101.25),(-75.3,63,-18,103.6),
            (-78,62,-16,104),(-80.6,61,-14,103.25),
            (-83,60,-11,100.1),(-86.8,59,-8,96.3),(-89,58,-4,96),
            (-93.5,56,3,97.05),(-99,53,16,99.1),(-104.5,49,27,99.9),
            (-109,47,33,99),(-113,43,39,97.1),(-116.5,37,46,93.55),
            (-119,28,54,88),(-120.25,21,60,81.5)
        ]
        rows = []
        for i,(z,w,rear,*depth) in enumerate(data):
            if z in guides:
                depth[0],w = guides[z]
            side = []
            if len(depth) == 1:
                depth *= len(xs)
            for j,(x,d) in enumerate(zip(xs,depth)):
                # Taper the red of the lips. Lift the bow and dip each corner.
                lift = 0
                if 15 <= i <= 27:
                    m = min(1, (z+86.8)/9, (-z-60)/8)
                    bow = (0,.28,.6,.68,.58,.4,.16,-.25,-.8,-1.4,-1.35,-.75,0)[j]
                    edge = min(.82,(x/19.5)**2)*max(0,min(1,(30-x)/11))
                    if z < -73:
                        bow *= max(0,1+(z+73)/6)
                        bow -= 1.3 * min(1,(x/18)**2)
                    lift = m*(bow - edge*(z+72.4))
                if i >= 15:
                    # Fold the lower vermilion into a recessed contact line.
                    # Finish the fold before the cheek to avoid a dark slash.
                    cheek = 100.3 + (z+lift+72)*.20 - .0136*x*x
                    if i < 20:
                        blend = min(1,(x/21)**4)*min(1,(-z-60)/6)
                        d += blend*(cheek-d)
                    else:
                        u = max(0,min(1,(-z-82)/19))
                        u = u*u*(3-2*u)
                        radius = x*min(1,w/38)
                        bend = .010 + .005*u + max(0,-z-99)**2*.000043
                        chin = d - bend*radius**2 - .0000048*radius**4
                        volume = max(0,1-(x/22)**2)**2
                        d = cheek + (chin-cheek)*(volume + (1-volume)*u)
                if 8 <= i <= 12 and 1 <= j <= 7:
                    lift = (0,0,.25,.7,.9,1.1,.72,.16)[j]*(1-abs(i-10)*.28)
                side.append((x*min(1,w/38),-d,z+lift))
            x0,y0,_ = side[-1]
            for u,v in ((.30,.11),(.61,.29),(.84,.48),(.97,.68),(1,.86),(.94,1)):
                side.append((x0+(w-x0)*u, y0+(-rear-y0)*v, z))
            rows.append(side + [(-x,y,z) for x,y,z in reversed(side[1:])])
        def tone(i,j):
            j = min(j,len(rows[0])-1-j)
            if j < 0 or j == len(rows[0])//2:
                return "shadow_skin"
            if (i == 10 and 2 <= j <= 5) or (i == 11 and j == 2):
                return "hair"
            if (i == 9 and 3 <= j <= 4) or (10 <= i <= 11 and 1 <= j <= 6):
                return "shadow_skin"
            if i in (20,21) and j < 8:
                return "hair"
            if 18 <= i <= 24 and j < (6,7,8,8,7,6,5)[i-18]:
                return "lips" if 22 <= i <= 23 else "shadow_skin"
            if i >= 33 and j > (10,8,5,2)[i-33]:
                return "shadow_skin"
            return "complexion"
        dermis = sweep("portrait", rows, tone)
        dermis.data.set_sharp_from_angle(angle=radians(66))
        ellipse("cranial_seal",[(-114,12,61,61),(-67,12,61,61),
                (-46,15,75,78),(-10,14,85,97),(27,4,78,90)],"rubber",18)
        ellipse("liner",[(-72,22,62,62),(-61,23,74,75),(-48,22,78,82),
                       (-26,20,87,96),(20,16,85,93)],"hair",18)
        # The soft parts belong to the matt liner, away from the clear coat
        # on the jaw plates. Both assemblies turn around the same pivot.
        # Seal stations: leading lip and contact against the nasal bridge,
        # cheek and temple. The two ends disappear into the side pads.
        lip = [(0,-138,-39,0,-111),(7,-135,-38,5,-106),
               (16,-131,-37,12,-94),(27,-126,-36,21,-88),
               (39,-119,-35,29,-82),(51,-111,-34,38,-77),
               (61,-103,-33,46,-70),(70,-94,-31,54,-64),
               (77,-84,-29,60,-56),(82,-73,-27,65,-48),
               (85,-60,-25,68,-38),(86,-46,-21,69,-29)]
        profile = []
        for x,y,z,a,b in lip:
            profile.append([(x,y,z+14),(x,y+1,z+1.2),
                            (.90*x+.10*a,.90*y+.10*b,z),
                            (a,b,z-2),(a,b,z+20)])
        sweep("visor_seal",[[(-x,y,z) for x,y,z in row] for row in profile[:0:-1]]
              + profile,"rubber")
        for s in (-1,1):
            # Wrap under the jaw, curving inward as it reaches the chin.
            # Each loop has a rounded front and terminates inside the helmet.
            # Taper the padding towards the chin, preserving its rolled edge.
            pad = [(69,-65,-25,91,9),(71,-64,-38,86,7),(70,-63,-47,82,5),
                   (64,-65,-59,78,0),(59,-67,-73,75,-5),(52,-72,-86,67,-20),
                   (47,-77,-92,64,-32),(36,-87,-98,60,-42),(30,-92,-102,57,-47),
                   (27,-93,-105,54,-50),(27,-92,-108,52,-54),(30,-88,-112,50,-58),
                   (35,-82,-114,47,-62),(41,-74,-115,45,-66)]
            rows = []
            for x,y,z,a,b in pad:
                r = min(1,(b-y)/26)
                rows.append([(s*u,v,z) for u,v in [
                    (x-16*r,y+5*r),(x-6*r,y+1*r),(x,y),(x+3*r,y+3*r),
                    (a,b),(a-18*r,b)]])
            sweep("jaw_liner",rows,"rubber")
            locks(s)

    def locks(s):
        # Tapered cubic sweeps with asymmetric flyaways.
        def lock(a,b,c,d,width,n=7):
            rows = []
            p,q,r,t = map(Vector,(a,b,c,d))
            for i in range(n+1):
                f,u = i/n,1-i/n
                center = p*u**3+3*u*u*f*q+3*u*f*f*r+t*f**3
                v = (u*u*(q-p) + 2*u*f*(r-q) + f*f*(t-r)).normalized()
                w = Vector((.91,.27,-.06)).cross(v).normalized()
                h = w.cross(v).normalized()
                radius = width*(.05 + (1-f)**1.2)
                row = []
                for j in range(3):
                    a = j*2*pi/3
                    x,y,z = center+radius*(w*cos(a)+.52*h*sin(a))
                    row.append((s*x,y,z))
                rows.append(row)
            sweep("strand",rows,"hair")
        b = 4*s
        lock((63,-76,1),(69,-88,-40),(47,-108,-42),(62,-81,-66+b),3.8,10)
        lock((61,-71,-2),(69,-89,-33),(52,-108,-44),(63,-86,-57+b),5.6,9)
        lock((62,-65,3),(68,-87,-41),(49,-96,-46),(71,-83,-57-b),2.1,9)
        lock((65,-59,2),(69,-82,-35),(60,-96,-41),(73,-77,-55+b),3.5,9)
        lock((68,-58,0),(67,-89,-30),(70,-83,-43),(73,-73,-52-b),2.3)
        lock((61,-73,1),(71,-92,-32),(54,-89,-38),(43,-96,-40+b),1.9)
        lock((64,-72,-3),(63,-95,-36),(55,-89,-33),(48,-103,-48+b),1.5)
        lock((70,-66,-2),(71,-88,-39),(57,-98,-43),(65,-86,-71+b),1.3,10)
        if s == -1:
            # Far-side fringe tucked into the visor return. Unequal lengths
            # keep the hooked tips separated in the silhouette of the cover.
            lock((32,-114,-22),(34,-109,-59),(39,-135,-53),(31,-139,-66),1.7,8)
            lock((34,-114,-21),(40,-106,-65),(36,-136,-56),(29,-137,-74),2.8,9)
            lock((40,-110,-20),(36,-102,-61),(53,-136,-71),(33,-118,-85),4.7,9)
            lock((44,-108,-21),(35,-109,-54),(50,-122,-75),(34,-106,-77),4.2,8)
        for i in range(5):
            x,y = 19+9*i, 85-6*i
            lock((x,y,-27),(x+12,y+2,-55),(x+6,y+21,-65-i*5),
                 (x+9,y+26+10*cos(i*2),-56-i*4+b*(-1)**i),5-i*.3,5)

    def visor():
        # The single red band folds back from the nose. Its ends narrow and
        # slope while the black optical shield extends into the temple mount.
        half = helmet["visor_width"] * 500
        h = helmet["visor_height"] * 500
        slit = helmet["slot_height"] * 500
        low, high = [v*1000 for v in helmet["slot_z_front_side"]]
        rail = [(0, -143,low), (8,-142,low+2), (19,-138,low+4),
                (31,-133,low+6), (43,-128,low+8.7), (54,-121,low+11.4),
                (64,-113,low+14.4), (72,-104,low+17.3), (78,-95,low+20),
                (83,-86,low+22.7), (87,-77,low+25), (90,-68,low+27.2),
                (92,-60,high), (half,-49,high+2), (half,-31,high+4)]
        rows = []
        for x,y,z in [(-x,y,z) for x,y,z in reversed(rail[1:])] + rail:
            u,v = x/half, -y/140
            r = max(0,(abs(x)-88)/4)
            # Roll the lower return back into the nasal recess so the bridge
            # remains visible below the slot in a three-quarter view.
            cut = 1/(1+(x/53)**4)
            row = []
            for depth,dz in [(-18-14*cut,-h+3+8*cut),(-5-3*cut,-h+8*cut),
                    (-3-2*cut,-h+8*cut),(-2-1*cut,-h+1+8*cut),
                    (-.4,-slit-2),(0,-slit-1),(-.65,-slit),
                    (-.65,slit),(0,slit+1),(-.3,h-1+11*cut),
                    (-2,h+11*cut),(-18,h+11*cut)]:
                offset = r*dz*.48 if abs(dz) < 10 else 0
                row.append((x+u*depth, y-v*depth+offset, z+dz))
            rows.append(row)
        def tint(i,j):
            if j == 6 and 2 <= i < len(rows)-3:
                return "red"
            return ("rubber","gunmetal","steel_dark","lens","lens","steel_dark",
                    "lens","steel_dark","lens","gunmetal","rubber","rubber","rubber")[j]
        sweep("visor", rows, tint)

    def crown():
        rx,ry,rz = [v*1000 for v in helmet["radii"]]
        # y station, x at the rim, lower lip height, keystone height.
        arch = [(1000*helmet["front"],4,-1,3),(-148,26,3,20),(-141,45,9,37),
            (-127,63,16,56),(-108,79,21,76),(-88,91,24,92),(-65,99,27,105),
            (-44,103,29,115),(-20,rx,35,124),(9,rx,38,130),(33,103,43,rz),
            (56,97,48,129),(77,88,50,122),(96,76,50,111),(112,65,46,98),
            (125,52,39,82),(135,38,32,64),(ry,17,27,41)]
        def surface(y, a, rise):
            for (y0,x0,b0,t0),(y1,x1,b1,t1) in zip(arch,arch[1:]):
                if y0 <= y <= y1:
                    f = (y-y0)/(y1-y0)
                    w = x0+(x1-x0)*f
                    b = b0+(b1-b0)*f
                    t = t0+(t1-t0)*f
                    return ((w+rise)*sin(radians(a)), y,
                            b+(t-b+rise)*cos(radians(a)))
            raise ValueError(y)
        rows = []
        for y,w,b,t in arch:
            # Recess the backing behind the ceramic seam. The side panels
            # meet at the brow tip, but the shell cap must end further back.
            setback = 2.4 * min(1,max(0,(-y-88)/53))
            arc = [surface(y,j*10,0) for j in range(-9,10)] + [
                (.95*w,y,b-4),(.84*w,y,b-5),(-.84*w,y,b-5),(-.95*w,y,b-4)]
            rows.append([(x,y+setback,z) for x,_,z in arc])
        sweep("shell",rows,lambda i,j: "gunmetal" if j in (18,19,21,22) else "paint_dark")

        def panel(s, key, stations, lift=4.8, steps=4, trailing=False):
            # Flanged panel following the shell. The underside returns into
            # the core, while the outside has a narrow rolled highlight.
            rows = []
            for y,a,b in stations:
                row = [(a,-1),(a,lift-1.1)]
                row += [(a+1+(b-a-2)*i/steps,lift) for i in range(steps+1)]
                row += [(b,lift-1.1),(b,-1)]
                panel_row = []
                for u,r in row:
                    x,depth,height = surface(y,s*u,r)
                    if y == arch[0][0]:
                        # A small bevel terminates the two long front plates.
                        # A full-size arch here catches the visor reflection.
                        x *= .24
                        height = -1+(height+1)*.24
                    if trailing and r > 0:
                        # Continue the stripe into the swept upper lip of
                        # the exhaust duct. Leave its lower edge on the dome.
                        fraction = (b-u)/(b-a)
                        extension = max(0,(y-44)/60)
                        height += extension*fraction*27
                        depth -= extension*(1-fraction)*10
                        x += s*extension*6
                    panel_row.append((x,depth,height))
                rows.append(panel_row)
            def mat(i,j):
                if j == 0 or j == steps+3:
                    return "steel_dark"
                if j == steps+4:
                    return "rubber"
                return key
            sweep("shell_tile",rows,mat)

        for s in (-1,1):
            panel(s,"pearl",[(-151,7,93),(-148,2,93),(-141,3,92),(-127,5,92),
                   (-108,6,92),(-100,6,92),(-89,6,67)],4,6)
            panel(s,"pearl",[(-97,87,92),(-87,65,92),(-87+4,59,92),
                (-68,52,92),(-46,50,92),(-39,46,79),(-34,45,72),(-28,44,71),
                (-26,43,65)],5)
            panel(s,"pearl",[(-87,6,60),(-80,6,56),(-65,6,50),
                (-44,6,47),(-34,7,42),(-26,10,40),(-14,10,39),(6,6,35),
                (33,6,29),(57,7,26),(77,10,20)],4)
            panel(s,"pearl",[(-24,53,72),(-22,43,71),(-14,42,70),(9,38,61),
                (33,32,46),(56,28,40),(65,24,36)],5)
            # The racing stripe climbs back over the ear. The black return
            # is exposed between panels where the crown changes direction.
            panel(s,"carmine",[(-11,78,93),(-3,69,93),(12,62,90),
                (33,49,79),(56,42,63),(77,30,51),(92,20,38),(104,12,25)],6,trailing=True)
            panel(s,"pearl",[(32,82,94),(33,82,94),(56,66,94),(77,54,94),
                (96,39,95),(111,27,95),(125,23,94),(135,20,94),(141,13,94)],4)
            panel(s,"steel_dark",[(-132,1,5),(-108,1,4),(-88,1,4),
               (-65,1,4),(-44,1,4),(-35,1,4)],2.3,1)
            panel(s,"gunmetal",[(-31,1,5),(-20,1,7),(9,1,4),(33,1,4),
                 (56,1,4),(77,1,6),(96,1,11),(112,1,14)],3,1)
            for y,a in ((-111,79),(-55,83),(-31,56),(-12,65),(83,69),(123,77)):
                p = Vector(surface(y,s*a,5))
                tangent = Vector(surface(y+.5,s*a,5))-Vector(surface(y-.5,s*a,5))
                across = Vector(surface(y,s*a+1,5))-Vector(surface(y,s*a-1,5))
                bolt(p,across.cross(tangent).normalized())
        ellipse("occipital",[(-49,49,58,55),(-37,47,73,76),(-22,41,86,91),
            (-7,41,93,97),(18,38,97,100),(47,33,92,94),(67,29,80,79)],
             lambda i,j: ("rubber","steel_dark","gunmetal","paint_dark","gunmetal",
                          "steel_dark")[i],28)

    def turned(name, center, axis, sections, n):
        profile = [(d*.001,r*.001) for d,r,_ in sections]
        ob = k.lathe(prefix+name,profile,col,seg=n)
        keys = [key for d,r,key in sections[1:]]
        palette = list(dict.fromkeys(keys))
        for key in palette:
            ob.data.materials.append(k.mat(key))
        for f in ob.data.polygons:
            f.material_index = palette.index(keys[f.index//n])
        ob.location = Vector(center)*.001
        ob.rotation_euler = Vector(axis).to_track_quat("Z","Y").to_euler()
        pieces.append(ob)

    def bolt(p, axis):
        turned("fastener",p,axis,[(-4,0,None),(-4,1.65,"gunmetal"),
            (.35,1.65,"steel_dark"),(.7,1.25,"steel_bare"),(.7,.63,"steel_bare"),
            (.3,0,"rubber")],6)

    def temporal(s):
        # Inclined plates moulded to three mounting faces: pivot, jaw and rear.
        def plate(name, mat, outline, thick, bevel=.72, plane=None, rise=0):
            place = plane or pivot
            def at(y,z,h):
                return (s*(place(y,z)+h), y,z)
            sweep(name,[[at(y,z,rise+delta) for y,z in outline]
                        for delta in (-thick,0)],mat,False,bevel)
        def pivot(y,z):
            return 108+.115*y-.125*z
        def lower(y,z):
            return 100+.263*y+.226*z
        def rear(y,z):
            return 123-.50*y-.02*z
        def capsule(y,z,length,angle):
            def shape(h,l):
                a = radians(angle)
                return [(y+t*cos(a)-v*sin(a),z+t*sin(a)+v*cos(a)) for t,v in
                      [(-l+h,-h),(l-h,-h),(l,0),(l-h,h),(-l+h,h),(-l,0)]]
            plate("slot","rubber",shape(2.7,length),2,.38,rise=1)
            plate("light","cyan",shape(1.23,length-1.7),1.25,.25,rise=1.5)
        plate("bridge","paint_dark",[(-65,15),(-50,38),(-19,49),(10,48),
              (39,44),(53,26),(27,-15),(-24,-42),(-61,-57)],21,1.7,rise=-7)
        plate("ear","steel_dark",[(-37,12),(-15,33),(28,46),(39,25),(19,-16),
             (-17,-42),(-29,-37)],14,1.2,rise=-3)
        plate("riser","pearl",[(-68,23),(-58,35),(-34,43),(-25,56),(-8,64),
             (7,66),(-10,37),(-28,29),(-53,19)],15,.94,rise=-4)
        plate("riser_stripe","carmine",[(-15,38),(-6,64),(22,80),(33,80),(18,54),
              (6,46)],14,1, rise=-3)
        plate("pivot_cover","pearl",[(-42,21),(-31,36),(-2,45),(12,44),(27,38),
               (18,24),(10,26),(-1,28),(-12,24),(-27,17)],15,.95)
        capsule(-20,32,11,24)
        plate("trailing_rim","pearl",[(17,37),(34,51),(54,55),(34,24),(20,19)],
              13,1.0,rise=-4)
        plate("nape","steel_dark",[(34,14),(53,49),(84,49),(105,30),(113,6),
               (109,-21),(90,-16),(58,-12),(26,-15)],17,1.25,rear)
        plate("nape_shield","pearl",[(39,29),(57,54),(92,57),(112,44),
              (125,24),(120,21),(99,36),(62,41)],22,.97,rear,3)
        plate("nape_stripe","carmine",[(73,-12),(94,10),(114,17),(114,-17),
              (91,-15)],16,.95,rear,2)
        plate("ear_clamp","gunmetal",[(15,1),(43,14),(47,-14),(30,-30),(-11,-49),
              (-18,-45),(-6,-28)],18,1,rise=-6)
        plate("ear_catch","steel_dark",[(4,-18),(23,-7),(25,-15),(10,-31),
              (-13,-42)],12,.78,rise=-3)
        plate("jaw","gunmetal",[(-73,-88),(-61,-47),(-33,-22),(-6,-27),
              (-28,-67),(-62,-93),(-72,-97)],19,1,lower)
        plate("jaw_scale","steel_dark",[(-58,-81),(-51,-46),(-39,-36),(-43,-72)],
              8,.68,lower,1.6)
        plate("chin_catch","pearl",[(-78,-105),(-78,-94),(-64,-85),(-63,-73),
              (-57,-69),(-54,-71),(-54,-89)],12,.83,lower,2.5)
        plate("cheek_rim","gunmetal",[(-74,-61),(-66,-21),(-30,9),(-16,14),
              (-15,-14),(-54,-50)],17,.85,rise=-2)
        plate("cheek","pearl",[(-73,-55),(-64,-20),(-34,4),(-28,13),
              (-13,20),(-18,9),(-18,-8),(-43,-26),(-49,-37)],17,.96)
        capsule(-49,-19,10,34)
        for y,z in ((-39,31),(-61,-25),(-25,1),(12,36)):
            bolt((s*pivot(y,z),y,z),(s,-.115,.125))
        for y,z in ((-59,-78),(-74,-97)):
            bolt((s*(lower(y,z)+2.5),y,z),(s,-.263,-.226))
        tx,ty,tz = [v*1000 for v in helmet["temple"]]
        r,d = 1000*helmet["temple_radius"], 1000*helmet["temple_thickness"]
        turned("hinge",(s*tx,ty,tz),(s,0,0),[(-d,0,None),(-d,r,"rubber"),
            (2,r,"steel_dark"),(4,r-1,"gunmetal"),(4,17,"rubber"),
            (3,16,"steel_bare"),(5,15,"steel_dark"),(d,14,"steel_bare"),
            (d,12.8,"gunmetal"),(d-.65,12,"steel_dark"),(d-.65,0,"gunmetal")],24)
        plate("key","rubber",[(-7,-2),(-6,1),(12,12),(13,9),(5,4),(5,2),
               (1,0),(-1,1)],1.5,.34,lambda y,z: tx+d-.18)

    def armor():
        visor()
        crown()
        for s in (-1,1):
            temporal(s)

    for item,make in ((helmet,armor),(head,face)):
        prefix = item["prefix"] + "_"
        make()
        module = k.join(pieces,prefix+"assembly")
        pieces.clear()
        module.location = item["pivot"]
        k.adopt(module)
        data = module.data
        data.calc_loop_triangles()
        pivot = Vector(item["pivot"])
        xyz = [Vector(tuple(round(c*60000) for c in (v.co+pivot)-pivot)) for v in data.vertices]
        minimum_alignment = 1.0
        for tri in data.loop_triangles:
            a,b,c = (xyz[i] for i in tri.vertices)
            packed = (b-a).cross(c-a)
            assert packed.length_squared, (prefix,tri.index,a,b,c)
            alignment = packed.normalized().dot(tri.normal)
            minimum_alignment = min(minimum_alignment, alignment)
            assert alignment > .8, (prefix,tri.index,alignment,a,b,c)
        print("[part]",prefix,"min quantized face normal alignment",minimum_alignment)
        assert all(normal.vector.length > .99 for normal in data.corner_normals), prefix
        print("[part]",prefix,len(data.loop_triangles),"tris",k.extent([module]))
    assert k.report(ctx.part)["tris"] < 14000
