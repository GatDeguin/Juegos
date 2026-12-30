"""Vector's mantle. Dimensions in mm relative to the chest joint."""
from math import cos, sin, radians, pi
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def build(ctx):
    k, col = ctx.kit, ctx.col()
    spec = ctx.P["parts"][ctx.part]
    suit, scarf = spec["items"]
    pieces = []
    surfaces = []

    def mm(v):
        return tuple(1000*x for x in v)

    def skin(name, verts, faces, colors, smooth=True):
        ob = k.mesh(prefix + name, [Vector(p)*.001 for p in verts], faces, col, smooth=smooth)
        paint = list(dict.fromkeys(colors))
        for m in paint:
            ob.data.materials.append(k.mat(m))
        assert len(ob.data.polygons) == len(colors)
        for poly, m in zip(ob.data.polygons, colors):
            poly.material_index = paint.index(m)
        pieces.append(ob)
        surfaces.append(BVHTree.FromPolygons([v.co for v in ob.data.vertices],
                                            [f.vertices[:] for f in ob.data.polygons]))
        return ob

    def loft(name, rows, material, loop=False, smooth=True):
        n = len(rows[0])
        verts = [p for row in rows for p in row]
        faces, paint = [], []
        for i in range(len(rows) - int(not loop)):
            for j in range(n):
                a, b = n*i+j, n*i+(j+1)%n
                faces.append((a,b,(b+n)%len(verts),(a+n)%len(verts)))
                paint.append(material if isinstance(material, str) else material(i,j))
        if not loop:
            faces.extend([tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))])
            paint.extend([paint[0],paint[-1]])
        return skin(name, verts, faces, paint, smooth)

    def panel(name, grid, thickness, color="pearl", bevel=1.45, edge="steel_dark"):
        # Every node has a point and outward normal. A rolled enamel rim and
        # straight return run around the perimeter, including any doglegs.
        nr,nc = len(grid),len(grid[0])
        assert all(len(row)==nc for row in grid)
        nodes = [q for row in grid for q in row]
        N = len(nodes)
        border = (list(range(nc-1)) + list(range(nc-1,N-1,nc))
                + list(range(N-1,N-nc,-1)) + list(range(N-nc,0,-nc)))
        lug = {p:2*N+j for j,p in enumerate(border)}
        verts = [p.copy() for p,n in nodes] + [p-n*thickness for p,n in nodes]
        faces,paint = [],[]
        for q in border:
            i,j = divmod(q,nc)
            d = Vector((0,0,0))
            if i in (0,nr-1):
                d += (nodes[q+(nc if not i else -nc)][0]-nodes[q][0]).normalized()
            if j in (0,nc-1):
                d += (nodes[q+(1 if not j else -1)][0]-nodes[q][0]).normalized()
            verts.append(nodes[q][0] - nodes[q][1]*bevel)
            verts[q] += d*bevel
        for i in range(nr-1):
            for j in range(nc-1):
                q = i*nc+j
                face = (q,q+1,q+nc+1,q+nc)
                faces.extend((face,tuple(N+a for a in reversed(face))))
                paint.extend((color if isinstance(color,str) else color(i,j),edge))
        rim = len(faces)
        for a,b in zip(border,border[1:]+border[:1]):
            faces.extend(((a,lug[a],lug[b],b),(lug[a],N+a,N+b,lug[b])))
            i,j = divmod(min(a,b),nc)
            paint.extend((color if isinstance(color,str) else color(min(i,nr-2),min(j,nc-2)),edge))
        ob = skin(name,verts,faces,paint)
        for f in ob.data.polygons:
            if f.index>=rim:
                f.use_smooth = False

    def pin(node,r=3.4):
        center,n = node
        # Seat each pin on the triangulated plate rather than on the
        # analytic ellipsoid. The chord lies inside the nominal surface.
        hits = [surf.ray_cast((center+10*n)*.001,-n,.022) for surf in surfaces]
        center = min((hit for hit in hits if hit[0] is not None),
                     key=lambda h:h[3])[0]*1000
        # A shallow countersink, bright face, and recessed hex drive.
        u = n.orthogonal().normalized()
        v = n.cross(u)
        steps = [(-3,1),(.15,1),(.86,.74),(.86,.40),(.18,.40)]
        keys = ("rubber","gunmetal","steel_bare","steel_dark")
        loft("pin",[[center+n*d+r*f*(u*cos(j*pi/3)+v*sin(j*pi/3))
                     for j in range(6)] for d,f in steps],lambda i,j:keys[i],smooth=False)

    def collar():
        x,y,z = mm(suit["collar"])
        r = suit["neck_radius"]*1000
        top = suit["neck_top"]*1000
        rows = []
        for h,dr in [(9,16),(57,7),(z-15,1),(z,0),(z+5,4),(z+9,1),
                     (z+16,0),(z+21,6),(z+28,6),(z+37,2),(z+41,0),(top,0)]:
            row=[]
            for j in range(20):
                a = j*pi/10
                fold = 0 if h==top else 4*sin(2*a+.044*h)+3*cos(a+.02*h)
                row.append((x+(r+dr)*cos(a),y+(r+dr)*sin(a),h+fold))
            rows.append(row)
        loft("collar",rows,lambda i,j:"steel_dark" if i in (2,6,9) else "rubber")
        # The edge of the pressure suit inclines from sternum to nape.
        for s in (-1,1):
            def gorget(r,a,dz):
                u,v = s*sin(radians(a)),-cos(radians(a))
                zz = 33 + 27*v + dz
                return Vector((u*r, v*r*1.09+4,zz)),Vector((u,v,1.1)).normalized()
            for start,end in ((1,34),(35,73),(74,129),(130,179)):
                panel("gorget",[[gorget(r,start+(end-start)*j/3,dz) for j in range(4)]
                        for r,dz in ((82,0),(111,0),(120,-6),(133,-29),(135,-44))],13,
                      lambda i,j:("steel_bare","gunmetal","steel_dark","rubber")[i],1)
            panel("fastener",[[gorget(r,a,z) for a in (6,13,20)] for r,z in
                  ((103,3),(122,-4),(138,-29),(140,-40))],8,"gunmetal")
            pin(gorget(131,13,-17),4.3)

    def body():
        base = suit["base_z"]*1000
        levels = [(base,147,112,5),(-288,152,123,-1),(-216,174,137,-4),
                  (-132,197,155,-4),(-72,204,149,0),(-23,200,136,5),
                  (9,149,104,6),(25,103,84,10),(42,70,66,10)]
        loft("liner", [[(w*cos(j*pi/10),y+d*sin(j*pi/10),z+max(0,min(1,(z+23)/32))*24*sin(j*pi/10)) for j in range(20)]
                        for z,w,d,y in levels],
             lambda i,j:"gunmetal" if i in (1,4) else "rubber")
        # Panel stations from the centreline to the armpit.
        for s in (-1,1):
            def rib(x,y,z):
                return Vector((s*x,y,z)),Vector((s*x/260,-1,.15)).normalized()
            panel("cuirass",[
                [rib(7,-139,-9),rib(43,-136,-8),rib(91,-128,15),rib(134,-102,19),rib(165,-75,7)],
                [rib(9,-164,-53),rib(47,-161,-51),rib(104,-148,-27),rib(144,-121,-20),rib(185,-79,-29)],
                [rib(17,-186,-102),rib(53,-182,-99),rib(119,-155,-71),rib(161,-128,-60),rib(183,-83,-61)],
                [rib(17,-190,-130),rib(55,-187,-128),rib(130,-150,-97),rib(163,-124,-96),rib(180,-93,-104)],
                [rib(36,-165,-183),rib(75,-163,-173),rib(136,-135,-151),rib(159,-109,-147),rib(177,-78,-142)]
            ],23,lambda i,j:"carmine" if i==2 else "pearl",2.6)
            for node in (rib(16,-152,-33),rib(133,-130,-148),rib(44,-169,-174)):
                pin(node)
            panel("sternum",[
                [rib(6,-145,-12),rib(18,-141,-14)],
                [rib(6,-198,-122),rib(25,-191,-125)],
                [rib(6,-173,-192),rib(34,-160,-183)]
            ],21,"gunmetal",1.8)
            for z,d,w in [(-182,163,164),(-250,144,154),(-315,131,145)]:
                panel("rib", [[rib(4,-d+dy,z+dz),rib(w*.57,-.90*d+dy,z+dz+9),rib(w,-d*.48+dy,z+dz+16)]
                      for dz,dy in [(0,0),(-23,-1),(-64,11)]],19,"steel_dark" if z==-250 else "gunmetal")
            panel("scapula", [[(Vector((s*w*t,d*(1-.46*t*t),z+14*t)),Vector((s*t,1,.4)).normalized())
                      for t in (.035,.43,.67,.95)] for z,w,d in
                      [(26,169,129),(-39,185,161),(-129,195,167),(-193,183,153)]],
                  22,lambda i,j:"pearl" if i<2 else "steel_dark",2.4)

    def pauldron(s):
        cx,cy,cz = mm(suit["shoulder"])
        rx,ry,rz = mm(suit["cap_radii"])
        def cap(t,a,d=0):
            theta, lon = radians(t), radians(a)
            x,y,z = sin(theta)*cos(lon),sin(theta)*sin(lon),cos(theta)
            n = Vector((s*x/rx,y/ry,z/rz)).normalized()
            p = Vector((s*(cx+rx*x),cy+ry*y,cz+rz*z))
            return p+n*d,n
        def curve(t0,t1,angles,d=0):
            return [cap(t0+(t1-t0)*j/(len(angles)-1),a,d) for j,a in enumerate(angles)]
        loft("socket",[[cap(t,18*j,-11)[0] for j in range(20)]
                       for t in (5,20,38,54,73,90,106,123,143,164)],
                       lambda i,j:"gunmetal" if i in (2,6,7) else "rubber")
        # Livery sweeps across the split in the armour. Its breakpoints
        # follow the changing latitude of the pauldron.
        crown = [
            (24,24,(-142,-123,-104,-85,-66,-47,-29,-11,5,20,37,54)),
            (33,31,(-142,-123,-104,-85,-66,-47,-29,-12,3,17,33,49)),
            (49,39,(-142,-123,-104,-85,-66,-47,-30,-15,-1,13,27,41)),
            (65,45,(-142,-123,-104,-85,-67,-50,-34,-20,-6,8,22,36)),
            (80,52,(-142,-123,-104,-86,-69,-53,-38,-25,-11,2,15,28)),
            (96,59,(-142,-123,-105,-87,-70,-54,-41,-29,-17,-5,8,21)),
            (107,63,(-142,-123,-105,-87,-71,-57,-44,-33,-21,-9,4,17))]
        panel("crown",[curve(lo,hi,angles) for lo,hi,angles in crown],14,
              lambda i,j:"carmine" if j>=7 else "pearl",1.55)
        panel("flash",[
            curve(108,64,(-142,-123,-105,-87,-71,-57,-44,-33,-21,-9,4,17),-2),
            curve(116,77,(-142,-123,-105,-87,-72,-58,-45,-34,-22,-10,1,12),-2),
            curve(125,89,(-142,-123,-105,-87,-73,-59,-46,-35,-24,-13,-3,7),-2)],
            11,lambda i,j:"pearl" if j<4 else "oxblood" if j>=9 else "carmine",1.2)
        # Split lower sliding plate with a step cut out for the pivot.
        panel("cheek",[
            [cap(t,a) for t,a in [(127,-128),(121,-104),(115,-85),(110,-68),(105,-50),
                                   (102,-40),(106,-37),(103,-23),(97,-8),(95,2)]],
            curve(135,111,(-127,-104,-85,-68,-50,-40,-36,-23,-9,4)),
            curve(144,129,(-120,-103,-85,-68,-50,-40,-36,-23,-9,7))],
              13,"pearl",1.7)
        for t,a in ((33,-89),(55,-64),(85,-100),(112,-49),(104,-5)):
            pin(cap(t,a))
        # Three gills on the rear cheek, each surrounded by a milled lip.
        panel("gill_case",[
            curve(66,56,(21,27,33,39,46,54,62)),
            curve(71,66,(19,26,33,40,47,55,63)),
            curve(82,79,(19,25,32,39,47,55,63)),
            curve(93,94,(18,25,32,39,47,55,63)),
            curve(108,112,(16,24,32,39,47,55,62)),
            curve(114,117,(21,26,32,39,47,54,59))],14,"pearl")
        for j in range(3):
            t=67+5.4*j
            panel("gill",[[cap(t+u-.12*(a-28),a+j,1.2) for a in (26,33,40,47)]
                  for u in (0,3.4)],5,"rubber",.85,"steel_bare")
        for t,a in ((104,25),(97,57)):
            pin(cap(t,a))
        # Upper saddle, two rear sectors and a dark continuation into the arm.
        panel("saddle",[curve(t,t,tuple(range(-150,61,15)),2.5) for t in (4,14,22)],
              16,lambda i,j:"steel_dark" if j in (6,13) else "pearl",1)
        panel("rearguard",[
            curve(25,29,(60,76,91,107,123,139)),
            curve(39,46,(45,66,86,105,122,139)),
            curve(51,62,(34,55,77,98,119,140)),
            curve(58,81,(29,51,73,95,117,139))],
              15,lambda i,j:"gunmetal" if j==3 else "pearl")
        panel("heel",[
            curve(64,85,(67,81,97,113,131)),
            curve(89,102,(67,81,97,113,131)),
            curve(118,126,(67,81,97,113,131))],
            13,lambda i,j:"pearl" if j<3 else "steel_dark")
        pin(cap(43,65))
        pin(cap(111,75))
        # The inboard saddle bridges across the top of the socket to the
        # clavicle, framing a narrow expansion joint against the crown.
        def saddle(x,y,z):
            return Vector((s*x,y,z)),Vector((s*(x-183)/119,y/113,max(.2,(z+40)/122))).normalized()
        def brace(rails):
            return [[saddle(*p) for p in row] for row in rails]
        panel("bridge",brace([
            [(98,-115,5),(137,-106,11),(172,-94,31),(192,-78,47)],
            [(109,-79,38),(147,-74,48),(183,-67,64),(204,-57,71)],
            [(119,-39,58),(157,-37,76),(186,-32,82),(204,-30,83)],
            [(100,-1,75),(154,1,91),(188,1,90),(206,2,82)],
            [(94,34,95),(146,38,101),(182,40,91),(202,41,75)],
            [(81,74,83),(137,81,84),(174,83,65),(190,83,54)],
            [(90,116,27),(137,118,26),(162,116,24),(176,111,20)],
            [(94,136,-21),(122,137,-15),(142,136,-16),(159,127,-17)]]
        ),23,lambda i,j:"steel_dark" if j==0 else "pearl",2.15)
        panel("clasp",brace([
            [(143,39,105),(167,38,101),(194,43,88)],
            [(135,65,97),(164,64,92),(195,64,73)],
            [(124,86,81),(161,88,74),(186,85,61)],
            [(125,100,64),(148,105,56),(169,99,46)]
        ]),11,"pearl",1.3)
        pin(saddle(177,48,94),3.9)
        pin(saddle(172,-72,59),3.9)
        panel("lock",[[cap(t,a,-5) for a in (5,10,15,21)]
                       for t in (83,91,104,112)],10,
                       lambda i,j:"gunmetal" if j==1 else "steel_dark",1.6)
        arm(s,cx,cy)

    def arm(s,cx,cy):
        base = suit["base_z"]*1000
        def sleeve(z,a,rx,ry):
            x,y = cos(radians(a)),sin(radians(a))
            p = Vector((s*(cx+6+rx*x),cy+ry*y,z))
            return p,Vector((s*x,y,0)).normalized()
        loft("sleeve",[[sleeve(z,22.5*j,rx,ry)[0] for j in range(16)] for z,rx,ry in [
             (base,74,82),(-338,79,88),(-289,78,86),(-233,81,93),(-160,80,96),(-92,74,91)]],
             lambda i,j:"braid" if i in (0,2,4) else "rubber")
        for j in range(2):
            panel("armband", [[sleeve(z+13*sin(radians(a)),a,rx,ry)
                  for a in range(-118,121,22)] for z,rx,ry in
                  [(-139-101*j,90,110),(-190-101*j,90,107),(-234-101*j,84,100)]],
                  17,lambda i,q:("carmine" if q in (2,3) and not j else
                                 "pearl" if not j else "steel_dark"),2)
        for t in (-85,9,74):
            pin(sleeve(-177+13*sin(radians(t)),t,90,108),3.1)


    def drape():
        x,y = mm(scarf["neck_center_xy"])
        lo,hi = mm(scarf["drape_z"])
        inner,outer = mm((scarf["neck_inner"],scarf["neck_outer"]))
        # The fold crests lean in opposite directions beneath the jaw. Show a
        # dark underside where the rolled edge doubles back on itself.
        section = [(inner,0),(80,0),(102,.04),(111,.12),(114,.24),
                   (110,.32),(98,.36),(104,.39),(outer,.44),(115,.49),
                   (111,.55),(99,.64),(96,.71),(100,.78),(106,.85),(103,.94),(96,1),
                   (86,.96),(80,.88),(inner,.82)]
        folds = []
        for j in range(38):
            a = j*pi/19
            b = .5+.5*sin(a)
            bottom = lo+55*b+5*sin(2*a+.32)+3*cos(3*a)
            # The bias rises sharply to the right of the chin, leaving
            # 108 mm at the throat and approaching the skull at the nape.
            slope = min(1,max(0,(sin(a)+.6)/.64))
            top = 105+(hi-108)*slope*slope*(3-2*slope)+3*cos(3*a+.16)
            row = []
            for r,u in section:
                if r!=inner:
                    p = 3*a+6*u+sin(a-3*u)
                    # A diagonal pull from the shoulder gathers the folds
                    # at different angles all the way up to the neck.
                    r += 3.8*sin(p)+2.1*cos(5*a-6*u)+1.9*cos(7*a+13*u)-4
                    r += 2.4*sin(6*a-14*u+sin(4*a+5*u))*sin(pi*u)
                    r = min(outer,r)
                z = bottom+(top-bottom)*(u+sin(pi*u)*(
                    .125*sin(2*a+3.2*u)+.026*sin(6*a-4*u)+.016*cos(3*a+10*u)))
                row.append((x+r*cos(a),y+r*sin(a),max(lo,min(top,z))))
            folds.append(row)
        wrap = loft("wrap",folds,lambda i,j:"garnet" if j in (0,1,18,19)
                    else "vermilion",loop=True)
        # This closed section is rolled cloth, not folded sheet metal.
        for edge in wrap.data.edges:
            edge.use_edge_sharp = False

    def streamer():
        tx,ty,tz = mm(scarf["tail_end"])
        # The free top hem unfurls behind the skull while the lower edge
        # remains loaded. Stations: run, lateral offset, lower and upper
        # edges, depth of the folds. Cluster stations around the rising lip.
        rails = [(19,89,62,120,8),(64,106,66,155,13),(111,111,72,181,17),
                 (156,106,86,192,18),(176,104,102,199,22),(193,108,119,238,25),
                 (210,112,122,296,30),(231,111,118,338,32),(267,101,107,364,36),
                 (323,83,104,350,34),(394,113,83,304,28),(ty,tx,tz-76,tz+76,24)]
        def station(t):
            i = min(int(t),len(rails)-2)
            u = t-i
            keys = (rails[max(0,min(i+j,len(rails)-1))] for j in (-1,0,1,2))
            return [b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))
                    for a,b,c,d in zip(*keys)]

        # Distance across the cloth and signed offset of the return folds.
        # The tight, doubled lower pleat opens into two broader billows.
        across = [(0,.31),(.025,.52),(.066,.71),(.115,.10),(.16,-.25),
                  (.21,.2),(.26,.75),(.32,.47),(.40,-.45),(.48,-.3),
                  (.59,.70),(.66,.72),(.76,-.42),(.88,-.25),(.967,.09),(1,0)]
        # Twist the cloth across the clasp. Height fraction and relief in mm
        # at each of the four root stations. The broad lower fold pinches out
        # as the upper lip turns down across it and the free end catches air.
        gathers = [
            [(0,-4),(.08,-3),(.16,1),(.26,3),(.38,1),(.49,-1),(.59,-4),(.65,-5),
             (.71,0),(.76,5),(.79,8),(.82,7),(.86,3),(.91,1),(.97,0),(1,-1)],
            [(0,-5),(.08,-2),(.20,6),(.29,9),(.38,8),(.45,4),(.49,-2),(.51,-4),
             (.54,3),(.56,13),(.59,18),(.62,16),(.69,7),(.81,3),(.94,4),(1,1)],
            [(0,-3),(.04,1),(.09,3),(.15,4),(.21,1),(.25,-5),(.29,-8),(.32,-7),
             (.35,4),(.37,18),(.39,23),(.42,19),(.54,1),(.68,-7),(.89,5),(1,1)],
            [(0,-2),(.04,0),(.08,2),(.11,1),(.14,-1),(.17,-3),(.19,-4),(.21,-2),
             (.24,4),(.27,12),(.30,15),(.35,11),(.51,-3),(.73,6),(.88,7),(1,-1)]]
        # Tighten the sampling across the two slashes. Each apex is part of
        # the continuous hem so the reverse and the edge follow it in wind.
        cuts = {5.26:13,6.86:19}
        spans = [j/3 for j in range(13)] + [
            4.36,4.73,5.04,5.26,5.40,5.73,6,6.28,6.66,6.86,6.95,
            7.29,7.64,8,8.4,8.8,9.2,9.6,10,10.34,10.67,11]
        rows = []
        for span in spans:
            run,base,low,high,depth = station(span)
            t = (run-19)/(ty-19)
            fray = max(0,min(1,(run-139)/49,(304-run)/67))
            fray *= fray*(3-2*fray)
            row = []
            for j,(f,fold) in enumerate(across):
                bias = sin(f*pi)
                ripple = .47*sin(3*pi*t+6*f)+.32*cos(5*pi*t-4*f)
                ripple += .19*sin(8*pi*t-15*f+cos(6*t+4*f))
                ripple += .12*cos(11*pi*t+13*f)
                # The taut strip flattens and thins next to the ripped
                # edge. Release tension progressively into the first fold.
                taut = fray*max(0,min(1,(.30-f)/.205))
                relief = fold*(.8+.21*sin(14*t-4*f))+bias*ripple
                x = base + depth*(relief+taut*(.31-relief))+(1-f)*14*sin(2*pi*t-.4)
                shear = 1-fray*max(0,min(1,(.84-f)/.36))
                y = run+shear*bias*8*sin(2*pi*t+4*f)+t**5*(23*(2*f-1)+14*sin(4*pi*f))
                u = f+bias*(.071*sin(3*pi*t+2*f)-.066*sin(pi*t)
                            +.031*sin(23*t-6*f)+.022*sin(12*t+9*f))
                if span < 4:
                    i = int(span)
                    u0,d0 = gathers[i][j]
                    u1,d1 = gathers[i+1][j] if i<3 else (u,x-base)
                    amount = span-i
                    u = u0+amount*(u1-u0)
                    x = base+d0+amount*(d1-d0)
                z = low+(high-low)*u+cuts.get(span,0)*max(0,1-u/.32)**2
                row.append((x,y,z))
            rows.append(row+[(x-((4.2 if f<.02 or f>.97 else 2.8)*(1-.72*fray*max(0,1-f/.18))),y,z)
                             for (x,y,z),(f,_) in zip(reversed(row),reversed(across))])
        tail = loft("tail",rows,lambda i,j:"garnet" if j in (15,31)
                    else "vermilion")
        # Interpolate normals across broad folds. Retain only the seam
        # between the exposed face and the returned underside at each hem.
        width = len(rows[0])
        for edge in tail.data.edges:
            a,b = edge.vertices
            end = a//width == b//width and a//width in (0,len(rows)-1)
            hem = a%width == b%width and a%width in (0,15,16,31)
            edge.use_edge_sharp = end or hem
        # Every edge must still have two opposite uses on the export grid,
        # including the sides of the notches and the doubled end of the hem.
        xyz = [tuple(round(v*60000) for v in p.co) for p in tail.data.vertices]
        assert len(set(xyz))==len(xyz)
        tail.data.calc_loop_triangles()
        edges = set()
        for tri in tail.data.loop_triangles:
            a,b,c = (xyz[i] for i in tri.vertices)
            for edge in ((a,b),(b,c),(c,a)):
                assert edge not in edges
                edges.add(edge)
        assert all((b,a) in edges for a,b in edges)

        # Short torn yarns anchored on the lips, with the same skinning
        # field as the cloth. Taper them away from the cut, not across it.
        for slit,side,length,drift in ((5.26,-1,11,3.1),(6.86,-1,17,3.8),(6.86,1,9,4.6)):
            idx = spans.index(slit)
            start = Vector(rows[idx][0]).lerp(Vector(rows[idx+side][0]),.79)
            start += Vector((-.55,0,1.3))
            yarn = []
            for u,r in ((0,.88),(.31,.69),(.64,.47),(1,.19)):
                center = start+Vector((sin(u*pi)*side*1.7,drift*u*u,-length*u))
                yarn.append([center+Vector((r*cos(a),r*sin(a),0)) for a in (0,2*pi/3,4*pi/3)])
            loft("yarn",yarn,"vermilion")

    def chest():
        body()
        collar()
        for s in (1,-1):
            pauldron(s)

    def fabric():
        drape()
        streamer()

    for item,builder in ((suit,chest),(scarf,fabric)):
        prefix = item["prefix"]+"_"
        builder()
        # Every separate solid in either export must touch its assembly.
        remaining = set(range(1,len(pieces)))
        active = [0]
        while active:
            surf = surfaces[active.pop()]
            links = [i for i in remaining if surf.overlap(surfaces[i])]
            remaining.difference_update(links)
            active.extend(links)
        assert not remaining,[pieces[i].name for i in remaining]
        surfaces.clear()
        assembly = k.join(pieces,prefix+"assembly")
        assembly.location = item["pivot"]
        pieces.clear()
        k.adopt(assembly)
        mesh = assembly.data
        mesh.calc_loop_triangles()
        print("[part]",prefix,len(mesh.loop_triangles),"tris",k.extent([assembly]))
        pos = [Vector(tuple(round(x*60000) for x in v.co)) for v in mesh.vertices]
        for tri in mesh.loop_triangles:
            a,b,c = (pos[q] for q in tri.vertices)
            assert (b-a).cross(c-a).length_squared, (prefix,tri.index,a,b,c)
        assert min(c.vector.length_squared for c in mesh.corner_normals)>.999
    assert k.report(ctx.part)["tris"] < 14000
