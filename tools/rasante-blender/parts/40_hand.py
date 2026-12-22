"""Right wingsuit glove. All construction profiles in mm in the pilot bind pose."""
from math import cos, sin, tau, pi, copysign, radians


def build(ctx):
    kit, col = ctx.kit, ctx.col()
    section = ctx.P["parts"][ctx.part]
    parts = {i["id"]: i for i in section["items"]}
    tones = dict(nylon="#272932", leather="#282527", rubber="#15161a",
                 plate="#454851", steel="#93989d", amber="#ffbf10",
                 suede="#3c3839", thread="#635f5e", webbing="#202027",
                 kevlar="#383942", binding="#16191d", stitch="#a09889",
                 lining="#202226", chalk="#e5dccc")
    mats = {key: kit.worn_metal("pov_hand_" + key, base=color,
             metallic=.67 if key == "steel" else .03,
             rough=.35 if key in ("plate", "leather", "steel") else .68)
            for key, color in tones.items()}
    triangles = 0

    def solid(name, rings):
        """Closed section sweep. Every crease remains in the editable mesh."""
        nonlocal triangles
        points, faces = [], []
        n = len(rings[0])
        for row in rings:
            off = len(points)
            points.extend(tuple(.001*a for a in p) for p in row)
            if off:
                for j in range(n):
                    a, b = off+j, off+(j+1)%n
                    faces.append((a-n, b-n, b, a))
        faces.extend((tuple(reversed(range(n))), tuple(range(off,off+n))))
        ob = kit.mesh(name, points, faces, col, mats[name.split("_")[0]], True)
        ob.data.set_sharp_from_angle(angle=radians(65))
        kit.adopt(ob)
        triangles += 2*len(points)-4

    def sp(a, e):
        return copysign(abs(a)**e, a)

    def oval(name, rows, n=16, power=.86, warp=None):
        rings = []
        for x,y,z,w,h in rows:
            ring = []
            for j in range(n):
                a = tau*j/n
                p = (x, y+w*sp(sin(a),power), z+h*sp(cos(a),power))
                ring.append(warp(*p) if warp else p)
            rings.append(ring)
        solid(name, rings)

    def sample(rows, x):
        for a,b in zip(rows,rows[1:]):
            if x <= b[0]:
                t = (x-a[0])/(b[0]-a[0])
                return tuple(u+(v-u)*t for u,v in zip(a[1:],b[1:]))
        return rows[-1][1:]

    def patch(name, skin, rows, n=8):
        """Rolled panel cut against an underlying curved leather surface.
        Stations specify longitudinal position, azimuth, half arc and thickness.
        """
        rings = []
        for x,a,r,h in rows:
            ring = [skin(x,a+r*t,h*(1-.52*abs(t)**5))
                    for t in (j*2/n-1 for j in range(n+1))]
            ring += [skin(x,a+r,-2.4), skin(x,a-r,-2.4)]
            rings.append(ring)
        solid(name, rings)

    def welt(name, path, radius=.72, n=5):
        oval(name, [(*p,radius,radius) for p in path], n, 1.)

    def sew(name, path, r=.59):
        # Short lockstitches following the panel, sinking into both ends.
        for j,(a,b) in enumerate(zip(path,path[1:])):
            pts = [tuple(u+(v-u)*t for u,v in zip(a,b)) for t in (.08,.83)]
            welt(name+str(j),pts,r,4)

    # A shaped sleeve opening, soft ribbing under the webbing and a folded hem.
    cuff, latch = parts["cuff"], parts["latch"]
    c0,c1,c2,c3 = cuff["profiles_mm"]
    cuff_shape = [c0,(774,86,69),(781,84,66),(787,80.5,63.5),
                  (793,79.4,62.4),(803,75,58),(807,74.9,57),c1,
                  (814,71,54.7),(818,70,55.2),(823,67,52.5),c2,
                  (841,60,47),(847,58,44),(851,58.2,44.5),
                  (854,57.5,42.5),c3]

    def band(name, stations):
        rows = []
        for x,dr in stations:
            w,h = sample(cuff_shape,x)
            rows.append((x,0,0,w+dr,h+dr))
        oval(name, rows, 32, 1.)

    oval("nylon_cuff", [(x,0,0,w,h) for x,w,h in cuff_shape], 32, 1.)
    band("binding_roll", [(768,-1),(768.5,1.7),(771,2.2),(774,1.6),(776,-.4)])
    band("thread_hem", [(776,-.4),(776.7,.95),(777.6,.9),(778,-.4)])
    mid,half = cuff["bandX"]*1000,cuff["bandWidth"]*500
    band("amber_woven_reflector", [(mid-half,-1),(mid-half,.95),
                                  (mid+half,1),(mid+half,-1)])
    band("binding_edge", [(801,-1),(801.5,1.5),(803,1.5),(804,-1)])
    mid,half = cuff["cinchX"]*1000,cuff["cinchWidth"]*500
    band("webbing_wrist", [(mid-half,-1),(mid-half,1.8),(824,2.2),
                           (832,2.1),(845,2.2),(mid+half,1.9),(mid+half,-1)])
    band("binding_wrist", [(844,-1),(845,2.9),(847,3),(848,.5)])

    # Twin rails, return roller and folded pull-through strap across the wrist.
    bx, by, bz = (1000*a for a in latch["centre"])
    sx, sy, sz = (1000*a for a in latch["size"])

    def cross(name, rows, power=.4, n=12):
        oval(name,rows,n,power,lambda y,x,z:(x,y,z))

    def bone(name, x,y,z, w,d,h):
        cross(name, [(y+t*d,x,z,w*s,h*s) for t,s in
                     ((-1,.65),(-.94,1),(.94,1),(1,.65))])

    for side in (-1,1):
        bone("plate_buckle_"+str(side),bx+side*(sx/2-2.7),by,bz,2.7,sy/2,sz/2)
        oval("plate_roller_"+str(side),
             [(x,by+side*23,bz,3.45,5.9) for x in (817,847)],12,.83)
    bone("steel_axle",bx,by+13,bz+1,2.6,13,4.9)
    cross("leather_return", [(-45,833,36,11,3),(-33,833,45,13,3),
          (-19,833,51,12.8,3),(-9,833,55,12,3),(10,833,55.6,12,3),
          (17,833,54,12,3),(20,833,50,12,3)])
    tab = latch["tabX"]*1000
    pull = [(-47,tab+14,42,11,1.6),(-44,tab+13,45,13,2.8),
          (-37,tab+12,50,15,3.1),(-24,tab+13,56,15.5,3.2),
          (-11,tab+15,59.7,14,3),(3,830,60.3,13.6,3),
          (17,832,59,12,3),(23,832,56.5,11.8,3.3),(26,832,53,11.8,3)]
    cross("webbing_pull",pull)
    for sign in (-1,1):
        for j in range(13):
            rows = []
            for y in (-34+j*4,-31+j*4):
                x,z,w,h = sample(pull,y)
                rows.append((y,x+sign*(w-2.7),z+h-.35,.63,.63))
            cross("stitch_edge_"+str(sign)+"_"+str(j),rows,1.,4)
    cross("amber_tab", [(-42,825,49,11.8,1),(-40,824.5,51,13,1.1),
                         (-36,824,53.5,13.3,1.1),(-35,824,53.5,12,.9)])
    lip = latch["lip_mm"]
    for j in range(3):
        y = -24+5*j
        cross("rubber_grip_"+str(j),[(y-1.6,826,58.5+j*1.5,11,.75),
              (y,826,59.2+j*1.5,11,lip),(y+1.5,826,59.8+j*1.5,11,.75)],.6,8)

    # Palm cup. The front edge on each side retreats under the outer fingers.
    palm = [(828,0,0,51,35),(850,0,0,54,37),(861,0,0,53,35),
            (872,1,-1,52.5,34),(884,1,-1,55,34),(898,2,0,58,34),
            (913,1,0,60,33),(926,.5,1,60,31),(936,0,1,59.7,29),
            (945,0,1,59,26),(954,0,0,58.5,22),(960,0,0,57,18.5),
            (964,.5,-1,55.5,14),(966,.5,-1,51,9)]

    def cup(x,y,z):
        run = max(0,(x-918)/48)**2
        return x-run*(8*(y/58)**2-4*y/58),y,z+run*min(0,y/8)

    def dorsal(x,a,d):
        y,z,w,h = sample(palm,x)
        return cup(x,y+(w+d)*sp(sin(a),.73),z+(h+d)*sp(cos(a),.73))

    oval("nylon_palm",palm,28,.73,cup)
    patch("suede_grip",dorsal,[(850,pi,.65,.6),(865,pi,.92,2.7),
          (890,pi,1.13,3.1),(916,pi,1.33,3.6),(936,pi,1.38,3),
          (952,pi,1.12,2.8),(960,pi,.74,.35)],12)
    for sign in (-1,1):
        side = str(sign)
        sweep = [(855,1.4,.61,.5),(865,1.29,.73,2.4),(878,1.22,.81,3.4),
                 (898,1.28,.67,3.1),(917,1.36,.56,2.8),(940,1.43,.51,2.9),
                 (950,1.48,.39,2.6),(958,1.49,.24,.3)]
        patch("leather_gusset_"+side,dorsal,[(x,sign*a,w,h) for x,a,w,h in sweep])
        welt("binding_quarter_"+side,[dorsal(x,sign*(a-w),h*.58)
             for x,a,w,h in sweep],1.21)
        for direction in (-1,1):
            path = []
            for x in range(862,956,5):
                a,w,h = sample(sweep,x)
                path.append(dorsal(x,sign*(a+direction*(w-.103)),h*.73))
            sew("thread_quarter_"+side+"_"+str(direction)+"_",path,.68)
        for j in range(3):
            u = 862+8*j
            patch("kevlar_fold_"+side+"_"+str(j),dorsal,
                  [(u,sign*.59,.15,.4),(u+3,sign*.45,.19,2.1),
                   (u+6,sign*.33,.12,1.7),(u+9,sign*.27,.04,.4)],4)
    patch("leather_saddle",dorsal,[(864,0,.15,.3),(875,0,.35,2.1),
          (890,0,.51,2.3),(909,0,.83,2.8),(927,0,.94,2.9),
          (938,0,.93,3.1),(952,0,.86,2.3),(958,0,.71,.5)],12)
    # Reinforced bias strip at the point where the glove flexes over the wrist.
    def bias(y,x,z):
        x += .0045*y*y
        _,_,w,h = sample(palm,x)
        return x,y,z+h*((1-(abs(y)/w)**(2/.73))**(.73/2)-1)

    cross_rows = [(-46,866,31,4,1.1),(-42,868,33,7,2.2),
          (-33,869,33.7,9,3.1),(-23,870,34.2,10.5,3.4),
          (-10,871,34.5,11,3.5),(4,872,34.5,11,3.5),
          (19,874,34.6,10.8,3.5),(33,876,34,9.6,3.1),
          (42,877,33,8,2.8),(49,878,31,3,1.2)]
    oval("webbing_bias",cross_rows,12,.5,bias)
    for side in (-1,1):
        for i in range(17):
            rows = []
            for y in (-40+4.7*i,-37+4.7*i):
                x,z,w,h = sample(cross_rows,y)
                rows.append((y,x+side*(w-2.2),z+h-.36,.64,.64))
            oval("thread_bias_"+str(side)+"_"+str(i),rows,4,1.,bias)

    fingers = parts["fingers"]
    for i in range(fingers["count"]):
        suffix = "_D"+str(i+1)
        x0,y0,r,length,splay,end = (fingers[key][i]*1000 for key in
               ("rootsX","rootsY","radii","lengths","splayY","endZ"))
        # Short quilted ovals sit over the MCPs. The folded rear hems dip
        # under the saddle, following the fan of the four metacarpals.
        reach = (.91, 1.04, .99, .83)[i]
        breadth = (1.02, 1., .96, .95)[i]

        def centre(t):
            return x0+t*(reach if t < 0 else 1), y0*(1+t*.002)

        def arch(x,y,z):
            # Outer knuckles roll away from the crown. Keep the pad's distal
            # lip clear of the palm as the MCP inclines toward the fingers.
            return x,y,z-.0042*y*y + min(1,max(0,(x-x0+6)/15))*(1.2+.001*y*y)

        def pad(rows):
            return [(*centre(t),z,w*r*breadth,h) for t,z,w,h in rows]

        oval("binding_welt_"+str(i),pad([(-32,30,.41,3),(-29,32,.74,5.6),
             (-24,32,.91,6.5),(-16,31,.98,8.1),(-7,29,1,10),(0,25,.97,10.4),
             (9,18,.85,10.4),(15,12,.62,7.3),(18,9,.32,4)]),12,.82,arch)
        oval("kevlar_knuckle_"+str(i),pad([(-30,31,.32,2.9),(-27,33.3,.61,5.2),
             (-23,34,.78,6.2),(-17,34,.86,7.6),(-11,33,.89,9.4),
             (-5,30.7,.88,10),(2,26,.82,10),(8,21,.72,9.3),
             (13,16,.58,6.9),(16,12,.34,3.6)]),14,.91,arch)
        for sign in (-1,1):
            edge = []
            for t,w,z in [(-27,.40,37.5),(-23,.65,37.8),(-17,.78,37.5),
                          (-11,.81,37.3),(-5,.81,35),(2,.76,29),(9,.64,23)]:
                x,y = centre(t)
                edge.append(arch(x,y+sign*w*r*breadth,z))
            welt("thread_dart_"+str(i)+"_"+str(sign),edge,.66,4)

        p,q = fingers["folds"]
        finger = [(0,1,1.27),(.11,.93,1.21),(.22,.85,1.07),
            (.32,.81,.98),(.364,.8,.94),(.39,.817,.98),
            (p,.842,1),(.457,.81,.955),(.478,.78,.89),
            (.51,.782,.9),(.58,.759,.875),(.652,.73,.857),
            (.685,.747,.88),(q,.752,.903),(.76,.73,.847),
            (.795,.70,.83),(.85,.696,.812),(.9,.663,.78),
            (.935,.60,.704),(.965,.49,.60),(.988,.33,.39),(1,.115,.14)]

        def digit(t,a,d):
            w,h = sample(finger,t)
            z = fingers["z"]*1000+(end-1)*(.25*t+.75*t*t)
            return (x0+length*t,y0+splay*t+(w*r+d)*sp(sin(a),.89),
                    z+(h*r+d)*sp(cos(a),.89))

        solid("leather_finger"+suffix,[[digit(t,j*tau/16,0)
              for j in range(16)] for t,w,h in finger])
        patch("kevlar_flex"+suffix,digit,[(.14,0,.61,.4),(.22,0,.94,2.1),
            (.30,0,.91,2.6),(.365,0,.8,2.1),(.39,0,.55,.45)])
        patch("nylon_middle"+suffix,digit,[(.47,0,.53,.4),(.5,0,.85,2.1),
            (.57,0,.93,2.7),(.639,0,.85,2.2),(.663,0,.57,.5)])
        patch("suede_tip"+suffix,digit,[(.759,0,.72,.35),(.786,0,1.12,1.6),
            (.85,0,1.27,2.1),(.9,0,1.26,2),(.94,0,1.16,1.8),
            (.973,0,.95,1.3),(.99,0,.63,.3)])
        for j,t in enumerate([p,q]):
            patch("binding_joint_"+str(j)+suffix,digit,
                  [(t-.034,0,.94,.25),(t-.021,.06,1.16,1.12),
                   (t-.009,.09,1.08,1.23),(t+.001,.13,1.07,.6),
                   (t+.014,.11,1.17,1.48),(t+.032,.03,1.03,.36)])
        for sign in (-1,1):
            welt("binding_outseam_"+str(sign)+suffix,
                 [digit(t,sign*1.72,.1) for t,w,h in finger[1:-1:2]],
                 fingers["seam_mm"]/2)
            welt("thread_piping_"+str(sign)+suffix,
                 [digit(t,sign*1.56,.08) for t in
                  (.19,.25,.35,p,.51,.58,.66,q,.82,.9,.95)],.5,4)

    # Thumb rotates toward the palm. Its worn suede insert rolls around
    # the inner side while the index web continues along the opposing edge.
    th = parts["thumb"]
    def thumb_row(key,i):
        return tuple(1000*x for x in th[key])+(th["radii"][i]*1000,)*2

    thumb = [thumb_row("from",0),(869,34,-9,28,28),(883,45,-14,27,27.5),
             (896,55,-19,25,25),(905,60,-21,23.3,24),thumb_row("via",1),
             (918,66,-25,22.5,22),(926,69,-29,20.3,20.8),
             (934,72,-32,18.8,19),(941,75,-35,18.6,18.9),
             (946,77,-37,18.9,19.4),(951,79,-39.5,17.8,18.5),
             (956,81,-42.5,16.8,16.9),(962,83,-45,16.3,16.7),
             thumb_row("to",2),(975,85,-50,14.6,15),(980,85,-51,11.6,12.6),
             (983,85,-52,8.8,9.1),(985,85,-52,5.1,5.5),(986,85,-52,1.8,2)]
    oval("leather_thumb_D5",thumb,20,.92)

    def pollex(x,a,d):
        y,z,w,h = sample(thumb,x)
        return x,y+(w+d)*sp(sin(a),.92),z+(h+d)*sp(cos(a),.92)

    patch("kevlar_thumb_D5",pollex,[(875,.85,.22,.5),(889,.74,.46,2.4),
          (899,.69,.69,3.2),(912,.54,.87,4.2),(921,.53,.86,3.6),
          (929,.53,.73,3.2),(936,.57,.61,2.6),(939,.56,.45,.35)])
    patch("binding_thumb_D5",pollex,[(942,.58,1.08,.5),(945,.58,1.15,1.9),
          (947,.58,1.17,2.2),(950,.58,1.09,.4)],10)
    patch("suede_thumb_D5",pollex,[(952,.33,.75,.3),(956,.29,1.18,1.8),
          (963,.22,1.35,2.3),(970,.17,1.37,2.15),(976,.15,1.27,2.1),
          (981,.1,1.21,1.65),(984,.09,1.01,.3)],10)
    welt("binding_outseam_D5", [pollex(row[0],1.84,.16) for row in thumb[:-1]],1.12)
    for i,x in enumerate(range(880,980,5)):
        welt("thread_topseam_"+str(i)+"_D5",[pollex(u,1.7,.04)
             for u in (x,x+3.4)],.65,4)
    kit.report(f"{ctx.part}: 4 fingers + thumb, {triangles} triangles")
