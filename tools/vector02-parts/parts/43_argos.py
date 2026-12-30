"""ARGOS environmental machines. Dimensions in mm from the rear contact plane."""
from math import pi, radians, cos, sin
from mathutils import Vector


def build(ctx):
    k, col = ctx.kit, ctx.col()
    spec = ctx.P['parts'][ctx.part]
    materials = {}

    def mat(key):
        if key not in materials:
            materials[key] = k.mat(key)
        return materials[key]

    def pt(x,d,z):
        return pivot + Vector((x,-d,z))*.001

    def add(ob, edge=0):
        if edge:
            k.bevel(ob, edge*.001, 1)
        items.append(ob)
        return ob

    def box(key,finish,x,d,z,w,t,h,edge=0,tilt=0):
        ob = k.box(prefix+key,(w*.001,t*.001,h*.001),col,mat(finish),pt(x,d,z))
        ob.rotation_euler.y = -radians(tilt)
        return add(ob,edge)

    def disk(key,finish,x,z,d,r,t,n=12):
        ob = k.cyl(prefix+key,r*.001,t*.001,col,mat(finish),seg=n,axis="Y")
        ob.location = pt(x,d,z)
        return add(ob)

    def turn(key,finish,x,d,profile,n=20):
        ob = k.lathe(prefix+key,[(z*.001,r*.001) for z,r in profile],col,mat(finish),
                     n,closed=profile[0][1]>0)
        ob.location = pt(x,d,0)
        return add(ob)

    def tube(key,finish,points,r):
        return add(k.pipe(prefix+key,[pt(*p) for p in points],r*.001,col,mat(finish),8,False))

    def exchanger():
        for z in (-777,777):
            box("flange","steel_dark",0,77,z,1260,154,134,18)
        for s in (-1,1):
            x=s*276
            box("rail","gunmetal",s*560,64,0,116,128,1900,19)
            for z in (-777,777):
                disk("hex","steel_bare",s*557,z,176,37,31,6)
            box("cradle","paint_dark",x,69,0,260,138,1550,32)
            turn("sleeve","lens",x,213,[(-620,0),(-620,132),(-591,156),(561,156),
                                          (604,132),(604,0)])
            for e in (-1,1):
                turn("dome","steel_dark",x,213,[(e*z,r) for z,r in
                     [(534,0),(534,159),(607,159),(651,137),(695,75),(695,0)]],16)
                turn("band","pearl",x,213,[(e*z,r) for z,r in
                     [(439,143),(439,168),(452,181),(539,181),(551,170),(551,143)]],16)
                turn("seal","steel_bare",x,213,[(e*z,r) for z,r in
                     [(375,146),(375,164),(417,164),(417,146)]],16)
                box("clip","steel_dark",x,392,e*493,95,36,107,7)
                disk("button","gold",x,e*493,422,23,24,6)
            # Narrow illuminated sight glass inset in the dark pressure vessel.
            box("gasket","rubber",x,355,0,200,63,756,17)
            box("glass","cyan",x,380,35*s,142,26,625,9)
            for i in range(7):
                box("scale","paint_dark",x-49*s,395,i*83-247+35*s,
                    75 if i%3==0 else 42,9,11)
            box("clamp","steel_dark",x,200,-729,125,136,94,11)
            tube("return","steel_bare",[(x,213,-671),(x,213,-752),(s*297,213,-802),
                 (s*337,213,-823),(s*431,213,-823),(s*478,213,-787),(s*491,213,-735),
                 (s*491,213,303),(s*509,174,342),(s*547,101,345)],37)
            for z in (-271,172):
                box("ferrule","gold",s*491,162,z,99,198,68,12)
            disk("valve","steel_dark",s*491,-664,321,62,178,12)
            disk("hub","gold",s*491,-664,343,39,29,8)
            box("tap","gold",s*491,346,-664,158,28,33,7,27*s)
        tube("bridge","steel_bare",[(-276,213,655),(-276,213,747),(-257,213,803),
            (-200,213,832),(200,213,832),(257,213,803),(276,213,747),(276,213,655)],48)
        box("stem","steel_dark",0,275,797,116,201,105,12)
        disk("bezel","gold",0,792,405,133,94,24)
        disk("dial","pearl",0,792,416,111,18,24)
        for i in range(7):
            a = radians(i*35-15)
            box("tick","paint_dark",90*cos(a),418,792+90*sin(a),30,7,11,0,i*35-15)
        box("needle","red",25,424,813,91,12,14,0,40)
        disk("axle","gunmetal",0,792,460,19,39)

    def distributor(count):
        for s in (-1,1):
            box("rail","steel_dark",s*702,96,0,96,192,1480,14)
            box("spine","blue",s*697,190,0,53,26,1320)
            for z in (-660,660):
                disk("lock","steel_bare",s*703,z,220,26,27,6)
            box("tray","gunmetal",0,97,458*s,1338,194,308,16)
            box("ledge","steel_bare",0,198,583*s,1334,49,28,5)
            box("recess","rubber",0,206,531*s,1180,48,41,5)
            box("track","steel_dark",0,84,718*s,1356,168,44,8)
            for i in range(count):
                x = (i-(count-1)/2)*148
                box("socket","pearl",x,199,439*s,125,66,135,8)
                box("key","rubber",x,232,433*s,87,25,74)
                box("test","cyan" if i<6 else "warm",x,233,531*s,54,15,18)
                if 1 <= i <= 6:
                    box("plug","steel_bare",x,254,431*s,65,52,63,7)
                    box("boot","blue",x,280,399*s,47,49,92)
            box("comb","steel_dark",s*532,123,0,294,155,222,11)
            for j in range(4):
                box("tooth","pearl",s*(437+j*62),230,0,20,154,123,5)
            box("bar","gold",s*531,300,0,227,24,46,6)
            for i in range(3):
                x = s*(74+148*i)
                w = s*(468+i*62)
                d = 344.45-i*24
                # Top and bottom bundles fan out behind the same cable guide.
                points = [(x,280,390),(x,302,331),(x,d,252+29*i),(x+s*26,d,178+40*i),
                          (x+s*74,d,127+45*i),(w-s*85,250,98+53*i),(w-s*30,240,89+52*i),
                          (w,240,84)]
                tube("patch","blue" if i!=1 else "gold",
                     points+[(a,b,-c) for a,b,c in reversed(points)],17)
        for y in (-107,107):
            box("louvre","gunmetal",0,104,y,1320,111,32)
        for j in range(-8,9):
            box("fin","steel_dark",j*46,86,0,19,81,190)

    def stator(count):
        # Each closed radial wedge has its own end caps to preserve open gaps.
        def arc(key,finish,a0,a1,r0,r1,back,front,n,edge=0):
            profile = [(r0,back),(r1,back),(r1,front),(r0,front)]
            if edge:
                profile = [(r0,back),(r1,back),(r1,front-edge),(r1-edge,front),
                           (r0+edge,front),(r0,front-edge)]
            m = len(profile)
            angles = [radians(a0+(a1-a0)*i/n) for i in range(n+1)]
            pts = [pt(r*cos(a),d,190+r*sin(a)) for a in angles for r,d in profile]
            faces = [tuple(range(m)),tuple(reversed(range(n*m,(n+1)*m)))]
            for j in range(n):
                for i in range(m):
                    a,b=j*m+i,j*m+(i+1)%m
                    faces.append((a,b,b+m,a+m))
            add(k.mesh(prefix+key,pts,faces,col,mat(finish),True))

        arc("yoke","gunmetal",-30,210,386,710,0,178,24,24)
        arc("liner","steel_bare",-30,210,322,424,89,452,24,19)
        arc("pulse","red",-30,210,331,369,441,466,24)
        for j in range(count):
            a=-30+(j+.5)*240/count
            arc("core","rubber",a-13,a+13,435,674,157,478,3)
            for i in range(6):
                t=a+(i-2.5)*4
                arc("winding","gold",t-1.62,t+1.62,428,681,193,510,1,21)
            arc("tie","steel_dark",a-2,a+2,401,697,145,533,1,11)
            for radius in (459,642):
                disk("bolt","steel_bare",radius*cos(radians(a)),190+radius*sin(radians(a)),
                     550,20,32,6)
        box("base","gunmetal",0,160,-820,1340,320,160,28)
        box("inlay","steel_bare",0,320,-824,1140,29,58,9)
        for s in (-1,1):
            box("foot","steel_dark",s*483,127,-399,198,254,793,21)
            box("saddle","pearl",s*483,223,-341,229,190,120,17)
            box("guard","gunmetal",s*483,220,-691,241,238,165,21)
            disk("socket","steel_bare",s*483,-552,317,128,110,16)
            disk("contact","rubber",s*483,-552,361,101,61,16)
            disk("lug","gold",s*483,-552,401,64,55,8)
            tube("feed","gold",[(s*483,381,-553),(s*383,385,-559),(s*298,370,-612),
                                (s*277,331,-678),(s*277,252,-797)],36)

    total = 0
    for item in spec["items"]:
        prefix = item["prefix"]+"_"
        pivot = Vector(item["pivot"])
        items = []
        if item["id"]=="pump":
            exchanger()
        elif item["id"]=="fiber":
            distributor(item["count"])
        else:
            stator(item["count"])
        k.adopt(items)
        e, count = k.extent(items), k.tris(items)
        print("[part]", prefix, e, count)
        total += count
    k.report(ctx.part)
    assert total <= 14000, total
