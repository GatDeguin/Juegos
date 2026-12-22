"""Pressure sleeve. Distances on the pattern and seam allowances are in mm."""
from math import asin, cos, exp, pi, sin, tanh
from mathutils import Vector


def smooth(x):
    t = min(1., max(0., x))
    return t*t*(3.-2.*t)


def relief(x, a):
    # A slack ridge on one side of each narrow trough. Different directions
    # and lengths let the ridges fan out and terminate in the tension field.
    d = 1.6*sin(.039*x+4*a) + 1.2*cos(.064*x-3*a)
    for at, centre, slope, length, width, height in (
        (352, .8,  .36, 125, 16, 6), (404, .2, -.83, 85, 12, -6),
        (455, 1.6, .46, 95, 13, 7), (516, -.4, -.64, 113, 12, 6),
        (564, .88, -.51, 89, 10, -7), (592, 1.74, .64, 66, 9, 6),
        (612, .05, .48, 74, 9, -6), (633, .72, .36, 110, 14, 5),
        (668, -.54, -.46, 53, 7, 6), (687, 1.57, .38, 65, 9, -5),
        (703, .10, -.69, 52, 7, 9), (716, 1.08, .26, 76, 6, 10),
        (732, -.62, .57, 60, 7, -6), (746, 1.67, -.35, 45, 5, 9),
        (740, .55, -.51, 54, 5, 9), (753, 1.15, .47, 29, 4, 8),
        (702, 1.95, -.80, 44, 7, 8), (684, .66, -.28, 37, 6, -7),
        (753, .23, .17, 60, 5, -6), (719, -2.1, -.17, 90, 7, 6),
        (669, 2.8, .58, 72, 9, -6), (486, -2., .43, 90, 18, 6),
    ):
        u = 83*sin(a-centre)
        v = (x-at-u*slope-.0017*u*u)/width
        falloff = exp(-2*(83/length)**2*(1-cos(a-centre)))
        d += height*falloff*(exp(-v*v)-.76*exp(-.46*(v-1.75)**2))
    for angle, slope, span, weight in (
        (-1.14, -.0028, 49, 7), (-.59, .003, 70, 6),
        (-.21, .004, 92, 7), (.12, -.0024, 40, 5),
        (.50, .004, 68, 8), (.96, -.0039, 54, 7),
        (1.25, -.0011, 99, 6), (1.81, .006, 49, 8),
        (2.5, -.0024, 61, 7), (-2.26, .0042, 78, 8),
    ):
        v = a-angle-slope*(762-x)
        d += weight*exp(-((x-759)/span)**2)*(exp(74*(cos(v-.14)-1))-exp(135*(cos(v)-1)))
    return 9*tanh(d/8)*smooth((771-x)/17)


def build(ctx):
    kit = ctx.kit
    sleeve, panel = ctx.P["parts"][ctx.part]["items"]
    shape = sleeve["profiles_mm"]
    centre = panel["stripeCentre"]*1000
    half = panel["stripeWidth"]*500
    width = panel["piping_mm"]
    left, right = centre-half, centre+half
    seam = panel["backSeamY"]*1000
    gold = kit.worn_metal("Golden ripstop", "#edab20", 0, .55)
    dark = kit.worn_metal("Bias reinforcement", "#252832", 0, .61)
    welt = kit.worn_metal("Reflective cord", "#ffe9be", .11, .4)
    yarn = kit.worn_metal("Needle thread", "#a99978", 0, .62)

    def radii(x):
        for (x0,y0,z0), (x1,y1,z1) in zip(shape, shape[1:]):
            if x <= x1:
                f = (x-x0)/(x1-x0)
                return y0+(y1-y0)*f, z0+(z1-z0)*f

    # Concentrate samples on the dorsal and thumb side. The narrow cluster
    # forms the raised, turned edge and the recessed needle path beside it.
    angles = [(-1.12+i*.071, 0) for i in range(15)]
    fold = [(-9,0),(-5,-.7),(-3,.3),(-2,2),(1,2.4),(3,1.3),(5,.65),(9,0)]
    angles.extend((mm/90,height) for mm,height in fold)
    angles.extend((.144+i*.076,0) for i in range(26))
    angles.extend((2.13+i*.178,0) for i in range(17))
    sides = len(angles)

    def station(s, lift=0):
        points = []
        back = asin(seam/radii(s)[0])+.085*sin((s-710)/75)
        for t, h in angles:
            a = t + back
            bias = 42*sin(a)+11*cos(a)
            x = s+bias*min(1., max(0., (s-490)/133), max(0., (768-s)/100))
            y,z = radii(x)
            r = relief(x,a)+h*smooth((771-x)/14)+lift
            points.append(Vector((x,(y+r)*sin(a),(z+r)*cos(a))))
        return points

    def make(name, mat, pts, faces):
        obj = kit.mesh(name, [p*.001 for p in pts], faces, ctx.col(), mat, True)
        if mat is gold or mat is dark:
            obj.data.set_sharp_from_angle(angle=pi*.39)
            for cap in obj.data.polygons[-2:]:
                cap.use_smooth = False
        kit.adopt(obj)

    def loft(name, mat, rows, loop=False):
        pts = [p for row in rows for p in row]
        faces = []
        for n in range(len(rows) if loop else len(rows)-1):
            b, c = sides*n, sides*((n+1)%len(rows))
            for j in range(sides):
                k = (j+1)%sides
                faces.append((b+j,b+k,c+k,c+j))
        if not loop:
            faces.extend([tuple(range(sides)),tuple(range(len(pts)-sides,len(pts)))])
        make(name, mat, pts, faces)

    # The compression strip buries the ends of the two shell sections.
    outer = [station(s) for s in (250,290,330,355,377,390,408,429,450,471,490,
                                507,525,540,555,570,583,595,606,616,left-4,left)]
    end = [station(s) for s in (right,right+4,677,684,691,698,704,710,715,720,725,
                                730,736,741,746,751,755,759,763,767,771,777,794,810)]
    stripe = [station(s,r) for s,r in (
        (left-.9,-1.3),(left-1,.7),(left,1.8),(left+3,2),(left+6,1.1),
        (left+11,.9),(centre,.8),(right-11,1),(right-6,1.1),
        (right-3,1.9),(right,1.8),(right+1,.6),(right+.9,-1.3))]
    loft("textile_Forearm",gold,outer)
    loft("textile_Gathers",gold,end)
    loft("nylon_Bias",dark,stripe)
    loft("chalk_Piping",welt,[station(right-1.7+width*dx,r) for dx,r in
                             ((-.5,1.2),(-.5,2.4),(0,3.1),(.5,2.4),(.5,1.2))],True)

    # Segments follow the actual mesh chords so the ends of each stitch
    # enter the cloth, including on the steeper slopes of the gathers.
    pts, faces = [], []
    def sew(path):
        length = 0.
        needle = 1.
        for p,q in zip(path,path[1:]):
            span = (q-p).length
            along = (q-p)/span
            while needle < length+span:
                point = p+along*(needle-length)
                up = Vector((0,point.y,point.z)).normalized()
                across = up.cross(along).normalized()
                n = len(pts)
                pts.extend((point-up*.85,point+up*.72,point-along*1.64-up*.17,
                            point-across*.52,point+along*1.64-up*.17,point+across*.52))
                for i in range(4):
                    a,b = n+2+i,n+2+(i+1)%4
                    faces.extend(((n,a,b),(n+1,b,a)))
                needle += panel["stitches_mm"]
            length += span
    sew([row[18] for row in outer[12:-1]])
    sew([row[18] for row in end[:19]])
    sew(stripe[4][:49])
    make("thread_Fell",yarn,pts,faces)
