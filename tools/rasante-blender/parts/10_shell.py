"""RASANTE helmet. Section stations in millimetres about the specified head joint."""
from math import pi, sin, cos, sqrt
from mathutils import Vector


def build(ctx):
    kit = ctx.kit
    spec = ctx.P['parts'][ctx.part]
    items = {i['id']: i for i in spec['items']}
    anchor = Vector(spec['pivot'])
    colors = {
        'shell': ('#1a1d27', .23, .32), 'rubber': ('#0d0e12', .58, 0),
        'glass': ('#bc682c', .13, .70), 'plate': ('#444b53', .32, .48),
        'amber': ('#ffbd18', .28, .16), 'steel': ('#959c9f', .27, .8)
    }
    mats = {k: kit.worn_metal('cap_'+k, base=c, rough=r, metallic=m,
                             grime=0, wear_amount=0) for k,(c,r,m) in colors.items()}

    def emit(name, verts, faces):
        v = [anchor + Vector(p) * .001 for p in verts]
        obj = kit.mesh(name, v, faces, ctx.col(), mats[name.split('_')[0]], True)
        kit.adopt(obj)

    def loft(name, rings, closed=False):
        n = len(rings[0])
        verts = [p for row in rings for p in row]
        f = []
        for i in range(len(rings) if closed else len(rings)-1):
            a,b = i*n, ((i+1)%len(rings))*n
            for j in range(n):
                k = (j+1)%n
                f.append((a+j, a+k, b+k, b+j))
        if not closed:
            f.extend([tuple(reversed(range(n))), tuple(range(len(verts)-n,len(verts)))])
        emit(name, verts, f)

    # Crown sections. A short nape, rolled lower edge and a higher forehead.
    profile = [(-157,-69), (-165,-49), (-170,-25), (-172,0),
               (-170,24), (-165,47), (-154,71), (-143,88), (-126,109),
               (-105,127), (-81,142), (-57,153), (-28,160), (0,162),
               (28,161),(56,155),(82,145),(105,130),(126,112),
               (141,92),(153,68),(165,42),(172,10),(169,-25),
               (162,-55),(148,-82),(125,-109),(100,-128),(69,-145),
               (39,-154),(9,-161),(-19,-162),(-43,-155),(-78,-133),
               (-113,-108),(-141,-91)]
    radius = items['shell']['radii'][0]*1000
    half = items['stripe']['width']*500
    def section(x, offset=0):
        r = sqrt(1-(x/radius)**2)+offset/166
        return [(x, y*r, z*r) for y,z in profile]
    cuts = [half]+[radius*sin(i*pi/24) for i in range(1,12)]+[155.95]
    loft('shell_Crown', [section(x) for x in [-v for v in cuts[::-1]]+cuts])
    stripe = []
    for k in range(1,19):
        stripe.append([section(x,h)[k] for x,h in
                       [(-half,-1),(-half,.62),(half,.62),(half,-1)]])
    loft('amber_Spine', stripe)

    # Compound visor, with a shallower curve toward the temples. Wrap the
    # perimeter of the same grid to form the continuous rubber seal.
    levels = [(-65,-36,181,76,133),(-58,-35,189,57,143),
              (-47,-31,201,44,150),(-31,-23,209,37,153),
              (-12,-12,214,35,155),(12,0,216,36,155),
              (35,14,213,39,153),(57,27,205,46,150),
              (76,41,192,54,145),(92,52,175,64,140),
              (105,60,154,75,134),(113,64,136,89,126)]
    n,m = 23,len(levels)
    lens = []
    for z, ze, y, ye, w in levels:
        for j in range(n):
            a = pi*(j/(n-1)-.5)
            lens.append(Vector((w*sin(a), ye+(y-ye)*cos(a), z+(ze-z)*sin(a)**2)))
    faces = [(i,i+1,i+1+n,i+n) for i in range(n*(m-1)) if i%n!=n-1]
    edge = (list(range(n)) + [k*n-1 for k in range(2,m)]
            + list(range(m*n-1,(m-1)*n-1,-1)) + [k*n for k in range(m-2,0,-1)])
    def rim(d, h):
        row = []
        for idx in edge:
            i,j = divmod(idx,n)
            p = lens[idx]
            u = j/(n-1)*2-1
            t = i/(m-1)*2-1
            norm = Vector((p.x,p.y-35,p.z)).normalized()
            out = Vector((u*.17,-abs(u)**3,t)).normalized()
            row.append(p + norm*h + out*d)
        return row
    # Turn the glass edge under the seal.
    for j,v in enumerate(edge):
        k = (j+1)%len(edge)
        faces.append((v, m*n+j, m*n+k, edge[k]))
    faces.append(tuple(reversed(range(m*n,m*n+len(edge)))))
    emit('glass_Copper', lens+rim(0,-7), faces)
    loft('rubber_VisorSeal', [rim(d,h) for d,h in
         [(-2,-6),(-2,1),(1,3.5),(7,2.5),(11,-2),(12,-64)]], True)

    # The chin cup curves in at the cheekbones and flares just below the seal.
    jaw = [(-40,111,192,72),(-45,118,198,67),(-56,118,201,67),
           (-70,116,201,67),(-88,110,195,71),(-108,104,184,75),
           (-118,98,175,80),(-121,91,166,87)]
    def cup(level):
        z,x,front,rear = level
        return [(x*sin(j*pi/10),rear+(front-rear)*(.5+.5*cos(j*pi/10)),z)
                for j in range(20)]
    loft('shell_Chin', [cup(q) for q in jaw])
    loft('rubber_ChinLip', [cup(q) for q in
         [(-112,100,182,80),(-118,99,179,80),(-122,94,174,81),(-123,89,167,87)]])

    # Recessed two-piece cam locks.
    for center in items['hinge']['centres']:
        p = (Vector(center)-anchor)*1000
        side = 1 if p.x>0 else -1
        tag = 'R' if side>0 else 'L'
        def disc(name, rows, count=14):
            loft(name+tag, [[p + Vector((side*h,r*cos(i*2*pi/count),r*sin(i*2*pi/count)))
                              for i in range(count)] for h,r in rows])
        disc('plate_Lock', [(-6.5,22),(3,25),(6.5,22),(6.5,16),(4,14)])
        disc('rubber_Dial', [(3,15),(7,14),(8,11)])
        disc('steel_Hub', [(7,8),(9,7)], 8)

    # Tapered exhaust scoops, splayed towards the temples. A raised lip
    # shadows a charcoal vent bed with two transverse blades.
    vent = items['vents']
    for side,tag in ((1,'R'),(-1,'L')):
        p = (Vector(vent['centre'])-anchor)*1000
        p.x *= side
        normal = Vector((side*.406,-.768,.499)).normalized()
        along = Vector((-side*.28,.402,.84)).normalized()
        across = along.cross(normal).normalized()
        along = normal.cross(across)
        contour = [(-13,-24),(13,-24),(16,-19),(11,19),(7,24),
                   (-7,24),(-11,19),(-16,-19)]
        def cut(scale,h):
            return [p + scale*(across*x + along*y) + normal*(h-.095*y)
                    for x,y in contour]
        loft('plate_Duct'+tag, [cut(1,-7),cut(1,4),cut(.85,7),cut(.68,7),cut(.59,2)])
        loft('rubber_Throat'+tag, [cut(.66,1),cut(.66,3.8)])
        for t in (-6,4):
            loft('shell_Louver'+tag, [[p+across*x+along*(t+y)+normal*h
                 for y,h in [(-2,3),(-1,7),(1,7),(2,3)]] for x in (-10,10)])
    kit.report(ctx.part)
