"""Right glove in bind position. Profile dimensions in mm until mesh creation."""
from math import cos, sin, tau, copysign, radians


def build(ctx):
    k, col = ctx.kit, ctx.col()
    parts = {i["id"]: i for i in ctx.P["parts"][ctx.part]["items"]}
    tones = dict(nylon="#272931", leather="#262221", rubber="#13151a",
                 plate="#424550", steel="#93989d", amber="#ffbf10", shell="#20232b")
    mats = {key: k.worn_metal("flight_" + key, base=color,
                              metallic=.75 if key == "steel" else .06,
                              rough=.32 if key in ("plate", "shell", "steel") else .59,
                              wear_amount=0, grime=0) for key, color in tones.items()}

    def loft(name, rows, n=12, power=.85, across=False, warp=None):
        # x, y, z, half-width and half-height of each successive cross section
        v, f = [], []
        def shape(a):
            return copysign(abs(a)**power, a)
        for i, (x, y, z, ry, rz) in enumerate(rows):
            for j in range(n):
                w, h = shape(cos(tau*j/n)), shape(sin(tau*j/n))
                p = (x, y + ry*w, z + rz*h)
                if warp:
                    p = warp(p, w, h)
                if across:
                    p = (p[1], p[0], p[2])
                v.append(tuple(a*.001 for a in p))
                if i:
                    a, b = i*n + j, i*n + (j+1)%n
                    f.append((a-n, b-n, b, a))
        f.extend((tuple(reversed(range(n))), tuple(range(len(v)-n, len(v)))))
        ob = k.mesh(name, v, f, col, mats[name.split("_")[0]], smooth=True)
        ob.data.set_sharp_from_angle(angle=radians(58))
        k.adopt(ob)

    def block(name, centre, size, bevel):
        ob = k.box(name, [x*.001 for x in size], col, mats[name.split("_")[0]],
                   [x*.001 for x in centre])
        k.adopt(k.bevel(ob, bevel*.001, 2 if bevel > 3 else 1))

    def band(name, rows):
        loft(name, [(x, 0, 0, y, z) for x, y, z in rows], 20, 1)

    # Rolled edge over the wing fabric, taper to the cinched wrist.
    band("nylon_gauntlet", [(770,81,65), (773,85,69), (779,86,70), (790,85,69),
                            (803,81,65), (812,77,61), (822,69,52), (831,62,46),
                            (845,58,42), (851,57,41), (854,54,38)])
    band("rubber_binding", [(770,80,64), (771,85,69), (775,86,70), (778,85,69)])
    cuff = parts["cuff"]
    x0, dx = cuff["bandX"]*1000, cuff["bandWidth"]*500
    band("amber_reflector", [(x0-dx,81,65), (x0-dx,84,68), (x0+dx,82,66), (x0+dx,79,63)])
    band("rubber_cinch", [(823,67,50), (825,69,53), (841,61,46), (845,57,41)])
    band("plate_edge", [(836,61,45), (837,64,49), (841,62,47), (842,59,44)])
    latch = parts["closure"]
    block("rubber_clasp", [1000*x for x in latch["centre"]], [1000*x for x in latch["size"]], 6)
    block("plate_buckle", (849,0,56), (31,51,5), 2)
    block("rubber_grip", (849,0,58), (24,46,4), 1.6)
    block("amber_lock", (849,0,60), (5,31,2), .8)
    for x in (841,857):
        block("steel_bead", (x,0,60), (2,34,2), .7)

    loft("nylon_palm", [(831,0,0,49,32), (852,0,0,52,35), (866,1,0,50,34),
         (887,3,-1,55,34), (911,2,0,61,35), (932,1,0,61,31),
         (951,0,-1,59,24), (961,0,-2,56,18), (969,1,-3,49,10)], 20, .69)
    loft("leather_thenar", [(860,32,-9,26,26), (876,40,-12,27,26),
         (895,51,-18,25,24), (908,56,-22,22,22), (921,61,-29,19,21),
         (929,63,-34,17,19), (937,65,-38,18,18), (946,66,-42,17,16),
         (951,66,-44,14,14), (956,66,-45,10,10), (959,66,-46,4,5)], 12)
    loft("rubber_thumb", [(907,68,-13,6,6), (914,70,-13,9,7), (925,72,-21,7,7),
         (928,72,-25,4,4)], 8)

    # Cambered backing curves with the span of the knuckles. Curl the leading lip.
    def curl(p,w,h):
        x,y,z = p
        return x,y,z-7*max(0,w)**2
    loft("rubber_protector", [(-52,914,19,18,4), (-46,913,22,29,8),
          (-34,914,26,34,10), (-15,915,30,36,11), (4,916,31,37.5,11),
          (23,917,29,36,11), (41,917,25,32,9), (49,918,21,26,7), (52,921,18,17,4)],
         16,.72,True,curl)
    digits = parts["fingers"]
    for i in range(digits["count"]):
        x,y,r,L,s = [digits[key][i]*1000 for key in ("rootsX","rootsY","radii","lengths","splayY")]
        suffix = str(i+1)
        # Protective ribs on the metacarpals graduate in length across the hand.
        z = 41 - .0055*y*y
        loft("shell_knuckle"+suffix, [(889+abs(y)*.4,y*.73,z-4,4,4),
             (908,y*.82,z-1,8,5), (x-21,y*.88,z-1,12,7),
             (x-10,y*.92,z-4,12.5,9), (x-3,y*.95,z-10,10,9), (x+5,y*.97,z-17,5,4)], 10)
        q = (969-x)/L
        def row(t, width, height, lift=0):
            bend = t*t*(1.23-.23*t)
            return x+L*t,y+s*t,digits["z"]*1000-36*bend+lift*r,width*r,height*r
        loft("leather_digit"+suffix, [row(0,1,1.15), row(q,.8,.97),
             row(.43,.79,.96), row(.49,.82,1), row(.54,.76,.94),
             row(.65,.72,.89), row(.73,.75,.92), row(.8,.72,.91),
             row(.88,.7,.85), row(.94,.59,.7), row(.985,.34,.4), row(1,.15,.16)], 12)
        loft("plate_flex"+suffix, [row(q,.38,.22,.86), row(q+.05,.62,.29,.91),
             row(.44,.63,.31,.95), row(.5,.56,.26,.91), row(.52,.45,.2,.83)], 8,.72)
        loft("rubber_seam"+suffix, [row(.54,.74,.90), row(.56,.8,.99),
             row(.59,.79,.97), row(.60,.7,.85)], 8)
        loft("nylon_tip"+suffix, [row(.63,.32,.17,.82), row(.68,.54,.25,.85),
             row(.81,.53,.26,.84), row(.89,.31,.17,.79)], 8)
    k.report(ctx.part)
