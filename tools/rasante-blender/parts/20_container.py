"""RASANTE. Pattern pieces are drafted in millimetres and sewn in root space."""
import math


def build(ctx):
    k, col = ctx.kit, ctx.col()
    items = {a["id"]: a for a in ctx.P["parts"][ctx.part]["items"]}
    colors = dict(rubber="#12161c", nylon="#303944", plate="#515d68",
                  steel="#bdc1c4", amber="#ffbd0b", leather="#231f20")
    palette = {key: k.worn_metal("20_" + key, base=value, rough=.32 if key == "steel" else .67,
                                metallic=.88 if key == "steel" else .025,
                                wear_amount=.03, grime=.05, scale=95, edge=.0007)
               for key, value in colors.items()}

    def loft(name, hoops, cyclic=False, smooth=True):
        n = len(hoops[0])
        vs = [(x*.001, y*.001, z*.001) for hoop in hoops for x,y,z in hoop]
        fs = []
        for h in range(len(hoops) - int(not cyclic)):
            a, b = h*n, ((h+1) % len(hoops))*n
            fs.extend((a+i, a+(i+1)%n, b+(i+1)%n, b+i) for i in range(n))
        if not cyclic:
            fs.extend([tuple(range(n)), tuple(range(len(vs)-n, len(vs)))])
        mat = palette[name.split("_")[0]]
        ob = k.mesh(name, vs, fs, col, mat, smooth=smooth)
        k.adopt(ob)
        return ob

    def padded(name, cx, cuts, steps):
        def hoop(y,w,b,t):
            pts = []
            for i in range(steps):
                ang = i*math.tau/steps
                u,v = math.cos(ang), math.sin(ang)
                x,z = [math.copysign(math.sqrt(abs(q)),q) if abs(q)>1e-6 else 0 for q in (u,v)]
                pts.append((cx+w*x, y, (t+b)*.5 + z*(t-b)*.5))
            return pts
        loft(name, [hoop(*r) for r in cuts])

    case = items["casing"]
    w,l,h = [v*500 for v in case["size"]]
    _,cy,cz = [v*1000 for v in case["centre"]]
    padded("nylon_casing", 0, [
        (cy-l, 87,115,151), (-125,107,92,179), (-114,124,82,199),
        (-91,134,77,217), (-52,140,75,228), (9,147,72,236),
        (104,154,70,242), (213,166,cz-h,248), (291,w,69,cz+h),
        (342,172,71,250), (403,164,78,243), (449,150,86,230),
        (471,136,95,215), (485,118,108,194), (cy+l,95,126,172)
    ], 20)

    # Padded tabs under the shoulders turn up around the sides.
    for x in items["mounts"]["x"]:
        padded("rubber_mount", x*1000, [
            (255,13,99,157),(263,23,89,170),(282,27,81,175),
            (373,27,84,187),(404,22,96,172),(415,13,110,153)
        ], 12)

    # Centre valleys at the two exposed folds keep each layer legible in silhouette.
    flap = items["flaps"]
    fw = flap["width"]*500
    sections = [
        [(-62,82,220,229,20),(-55,102,217,237,21),(-22,117,216,248,23),
         (37,128,219,254,28),(93,133,222,256,34),(149,133,225,250,30)],
        [(76,109,235,251,40),(82,119,231,260,40),(99,130,226,264,37),
         (148,fw,226,268,22),(237,fw,226,268,13),(294,135,228,256,26)],
        [(249,111,240,256,33),(255,123,237,264,33),(272,132,232,267,31),
         (335,fw,224,265,14),(399,130,218,256,-10),(423,114,216,246,-10),
         (427,101,218,237,-11)]
    ]
    def pattern(y,w,b,t,skew):
        arc = [(0,t),(.42,t-.45),(.74,t-5),(.94,t-15),(1,t-22),
               (.995,b+3),(.92,b),(.53,b)]
        # Compress rolled edges of the thinner panels.
        arc = [(u, max(z,b+5) if i < 5 else z) for i,(u,z) in enumerate(arc)]
        return [(u*w,y+skew*abs(u),z) for u,z in
                arc + [(0,b)] + [(-u,z) for u,z in reversed(arc[1:])]]
    for label, cuts in zip(("tail","cover","shoulder"), sections):
        loft("nylon_flap_" + label,[pattern(*s) for s in cuts])

    def tape(name, path, width, depth, along_x=False):
        # top centre line, flat binding with a rolled lip
        ring = [(-.5,-.72),(-.5,-.27),(-.43,0),(.43,0),
                (.5,-.27),(.5,-.72),(.43,-1),(-.43,-1)]
        loft(name, [[(x if along_x else x+u*width, y+u*width if along_x else y,
                     z+v*depth) for u,v in ring] for x,y,z in path])

    for y,top,dy in ((82,260,40),(255,264,33)):
        tape("rubber_bound_hem", [(s*119,y+abs(s)*dy,top+dz) for s,dz in
             [(-.94,-13),(-.74,-3),(-.42,1.2),(0,2),(.42,1.2),(.74,-3),(.94,-13)]],
             8,10, True)
        for sign in (-1,1):
            for i in range(9):
                x = 4+i*10
                def pt(xx):
                    return (xx*sign,y+9+xx/119*dy,top+3-max(0,xx-50)*.12)
                tape("plate_lockstitch",[pt(x),pt(x+6.8)],1.8,4,True)

    web = items["webbing"]
    for sign, xc, xb in zip((-1,1),web["x"],items["clips"]["x"]):
        x = abs(xc)*1000
        strap = [(112,-30,219),(115,-22,228),(117,1,248),(117,24,260),
                 (117,46,254),(121,81,251),(125,118,258),(x,191,260),
                 (x,243,258),(x,292,257),(x,336,258),(x,394,245),
                 (125,416,236),(123,433,219)]
        tape("rubber_webbing",[(u*sign,v,w) for u,v,w in strap],web["width"]*1000,15)
        tape("amber_woven_tracer",[(u*sign,v,w+1.5) for u,v,w in strap[6:12]],5,3)
        for y,z in ((66,256),(361,257)):
            tape("leather_keeper",[(x*sign,y-7,z),(x*sign,y,z+2),(x*sign,y+7,z)],36,22)

        # Continuous chamfered aluminium frame, with the webbing passing over a cam.
        clip = items["clips"]
        cx,cy,cz = xb*1000,clip["y"]*1000,clip["z"]*1000
        hx,hy,hz = [v*500 for v in clip["size"]]
        def frame(inset,level,r):
            a,b = hx-inset,hy-inset
            return [(cx+u,cy+v,cz+level) for u,v in [
                (-a+r,-b),(a-r,-b),(a,-b+r),(a,b-r),(a-r,b),(-a+r,b),(-a,b-r),(-a,-b+r)]]
        loft("steel_clip",[frame(0,-hz,6),frame(0,hz-2,6),frame(2,hz,5),
             frame(6,hz,4),frame(8,hz-2,3),frame(8,-hz,3)],cyclic=True, smooth=False)
        tape("plate_cam",[(cx,16,266),(cx,22,269),(cx,32,269)],36,17)
        tape("amber_tab",[(cx,23,271),(cx,29,271)],17,4)

    v = items["V"]
    vx,vy,vz = [q*1000 for q in v["centre"]]
    a,b = v["width"]*500,v["height"]*500
    shape = [(-a,b),(-a+21,b),(0,-b+29),(a-21,b),(a,b),(8,-b),(-8,-b)]
    loft("amber_chevron", [[(vx+x,vy+y,vz+z) for x,y in shape]
                           for z in (-3,3)],smooth=False)
    k.report(ctx.part)
