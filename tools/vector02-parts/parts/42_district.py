"""Street and port fixtures. Local coordinates in mm: X, depth toward viewer, height."""
from math import cos, sin, pi, tau
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def build(ctx):
    k, col = ctx.kit, ctx.col()
    batch = []

    def p(x,d,z):
        return pivot + Vector((x,-d,z))*.001

    def put(o, edge=0):
        if edge:
            k.bevel(o,edge*.001,1)
        batch.append(o)
        return o

    def box(m,x,d,z,w,l,h,edge=0):
        return put(k.box(prefix+m,(w*.001,l*.001,h*.001),col,k.mat(m),p(x,d,z)),edge)

    def frame(m,back,front,smooth=False):
        n = len(back)
        faces = [tuple(range(n)),tuple(reversed(range(n,2*n)))]
        for i in range(n):
            j = (i+1)%n
            faces.append((i,j,j+n,i+n))
        put(k.mesh(prefix+m,back+front,faces,col,k.mat(m),smooth))

    def plate(m,poly,a,b):
        frame(m,[p(x,a,z) for x,z in poly],[p(x,b,z) for x,z in poly])

    def rib(m,poly,a,b):
        frame(m,[p(a,d,z) for d,z in poly],[p(b,d,z) for d,z in poly],True)

    def rod(m,a,b,r,n=8):
        v = p(*b)-p(*a)
        obj = put(k.cyl(prefix+m,r*.001,v.length,col,k.mat(m),seg=n))
        obj.location = p(*a)
        obj.rotation_euler = v.to_track_quat('Z','Y').to_euler()

    def spin(m,origin,profile,n=24,side=False):
        obj = put(k.lathe(prefix+m,[(a*.001,r*.001) for a,r in profile],
                          col,k.mat(m),seg=n,closed=profile[0][1]>0))
        obj.location = p(*origin)
        obj.rotation_euler[1 if side else 0] = pi/2

    def awning(w,d,h,count):
        # The rolled edge of the canvas hides the front bow. Individual scallops
        # have thickness, so they are also visible when approached from below.
        base = h-849
        def fold(r):
            return [(20+r*sin(i*pi/20),base+r*cos(i*pi/20)) for i in range(11)]
        pitch = (2*w-28)/count
        box('steel_dark',0,32,h-39,2*w,64,78,8)
        rod('gold',(-w,817,base),(w,817,base),27,12)
        for i in range(count+1):
            x = -w+14+i*pitch
            rib('steel_dark',fold(849)+fold(814)[::-1],x-10,x+10)
            if i == count:
                break
            mat = 'pearl' if i%2 else 'gold'
            rib(mat,fold(840)+fold(829)[::-1],x,x+pitch)
            bottom = [(x+j*pitch/10,base-152-119*sin(pi*j/10)) for j in range(11)]
            plate(mat,bottom+[(x+pitch,base+20),(x,base+20)],843,860)
            plate('braid',bottom+[(u,v+17) for u,v in reversed(bottom)],859,d)
        for a in [-1,1]:
            x = a*(w-59)
            box('gunmetal',x,32,0,93,64,963,9)
            rod('steel_dark',(x,26,base),(x,817,base),25)
            rod('gold',(x,29,315),(x,655,base),16)
            rod('steel_bare',(x,38,base),(x,38,base+50),36)

    def crest(w,d,h,count):
        half = [(0,h),(.45*w,711),(w,668),(.97*w,4),(.90*w,-268),
                (.76*w,-476),(.57*w,-612),(.26*w,-748),(0,-h)]
        shield = half+[(-x,z) for x,z in reversed(half[1:-1])]
        for mat,a,b,t in [('gunmetal',0,65,1),('gold',59,88,.984),('blue',82,101,.918)]:
            plate(mat,[(x*t,z*t) for x,z in shield],a,b)
        spin('gold',(0,0,106),[(95,401),(95,429),(121,424),(126,404)],32)
        spin('paint_dark',(0,0,106),[(98,0),(98,408),(116,398),(116,0)],32)
        def ring(i):
            t = pi*i/count
            r = 204 if i%2 else (374 if i%4==0 else 322)
            return (r*sin(t),106+r*cos(t))
        star = [ring(i) for i in range(count*2)]
        verts = [p(x,181 if i%2==0 else 132,z) for i,(x,z) in enumerate(star)]
        n = len(star)
        put(k.mesh(prefix+'star',verts+[p(0,d,106),p(0,35,106)],
                   [(i,(i+1)%n,j) for i in range(n) for j in [n,n+1]],col,k.mat('gold')))
        for a in [-1,1]:
            for x,z in [(555,552),(125,-578)]:
                spin('gold',(a*x,0,z),[(95,0),(95,32),(121,32),(131,22),(131,0)],10)
            branch = [(a*x,111,z) for x,z in [(-60,-520),(202,-421),(381,-305),(493,-109),(535,121),(527,337)]]
            for u,v in zip(branch,branch[1:]):
                rod('gold',u,v,13)
                for side in [-1,1]:
                    angle = .70*side
                    dx,dz = (v[0]-u[0])*a*.73,(v[2]-u[2])*.73
                    x,z = a*(dx*cos(angle)-dz*sin(angle)),dx*sin(angle)+dz*cos(angle)
                    x0,z0 = u[0],u[2]
                    leaf = [(x0,z0),(x0+.46*x-.22*z,z0+.46*z+.22*x),
                            (x0+x,z0+z),(x0+.46*x+.22*z,z0+.46*z-.22*x)]
                    plate('gold',leaf,99,137)

    def winch(w,d,h,count):
        box('steel_dark',0,44,0,2*w,88,2*h,23)
        for z in (-h+70,h-70):
            box('gold',0,122,z,2*w,90,140,9)
        for x in [-945,395]:
            box('gunmetal',x,247,-76,137,469,974,32)
            box('gold',x,309,-482,215,518,140,13)
        axis = (0,430,0)
        def drum(m,profile,n=20):
            spin(m,axis,profile,n,True)
        drum('steel_bare',[(-1090,0),(-1090,111),(759,111),(759,0)])
        drum('steel_dark',[(-819,0),(-819,199),(269,199),(269,0)])
        cable = [(-770,179)]
        for i in range(16):
            x = -770+62*i
            cable.extend([(x,211),(x+15,241),(x+42,241),(x+59,211)])
        drum('braid',cable+[(222,179)],16)
        for x in (-828,278):
            drum('gold',[(x-36,294),(x-36,339),(x-24,360),(x+24,360),(x+36,339),(x+36,294)],24)
            drum('gunmetal',[(x-44,0),(x-44,254),(x+44,254),(x+44,0)],24)
            for i in range(count):
                t = tau*i/count
                def point(r):
                    return (430+r*cos(t),r*sin(t))
                rib('gold',[(430+r*cos(t+u),r*sin(t+u)) for r,u in
                            [(245,-.19),(245,.19),(310,.12),(310,-.12)]],x-31,x+31)
                y,z = point(185)
                rod('steel_bare',(x-59,y,z),(x+59,y,z),26,6)
        drum('gold',[(492,0),(492,225),(528,258),(1020,258),(1110,201),(1110,0)])
        for j in range(12):
            t = tau*j/12
            o = box('steel_dark',777,430+264*cos(t),264*sin(t),392,42,21)
            o.rotation_euler.x = -t
        drum('gunmetal',[(1043,0),(1043,248),(1090,248),(1138,178),(1138,0)])
        box('gunmetal',761,670,-87,244,136,156,14)
        box('steel_bare',761,740,-87,174,15,87)
        path = [(-1040,71,412),(-1040,587,412),(-967,700,456),(948,700,456),(1040,587,412),(1040,71,412)]
        put(k.pipe(prefix+'hoop',[p(*v) for v in path],38*.001,col,k.mat('gold'),seg=8,smooth=False))

    def array(w,d,h,count):
        z = h-w
        box('gunmetal',0,44,-281,539,88,1230,19)
        box('steel_dark',0,108,-h+90,638,149,180,16)
        for a in [-1,1]:
            box('gold',a*190,97,-466,88,96,784,8)
            rod('steel_bare',(a*187,126,-759),(a*389,75,z-295),34)
        rod('steel_dark',(-414,75,z-295),(414,75,z-295),55,12)
        spin('gunmetal',(0,0,z),[(58,0),(58,217),(184,276),(184,0)])
        def depth(r):
            return 145+251*(r/w)**2
        skin = [(depth(r),r) for r in [0,150,300,450,600,750,w-12]]
        spin('pearl',(0,0,z),skin+[(u-24,r) for u,r in reversed(skin)],36)
        spin('steel_dark',(0,0,z),[(351,w-37),(349,w),(404,w),(417,w-33)],36)
        for i in range(count):
            t = tau*i/count
            def point(r):
                return (r*cos(t),depth(r),z+r*sin(t))
            # A raised meridional seam follows the parabolic reflector.
            for r in range(150,900,150):
                rod('steel_dark',point(r),point(min(w-16,r+150)),9,6)
            if i%4==0:
                rod('gunmetal',point(831),(0,624,z),19)
                rod('gold',point(831),point(763),35)
        spin('steel_dark',(0,0,z),[(123,0),(123,176),(188,176),(188,0)])
        spin('gold',(0,0,z),[(469,0),(469,132),(506,132),(565,82),(676,82),(676,0)],16)
        spin('gunmetal',(0,0,z),[(641,0),(641,91),(688,91),(688,0)],16)
        spin('cyan',(0,0,z),[(675,0),(675,67),(d,54),(d,0)],16)

    for item in k.P['parts'][ctx.part]['items']:
        prefix = item['prefix']+'_'
        pivot = Vector(item['pivot'])
        w,d,h = [n*1000 for n in item['size']]
        make = dict(awning=awning,crest=crest,winch=winch,array=array)[item['id']]
        make(w/2,d,h/2,item['count'])
        # Check actual triangle contacts before joining, while pieces are named.
        trees = [BVHTree.FromPolygons([o.matrix_basis @ v.co for v in o.data.vertices],
                                      [tuple(f.vertices) for f in o.data.polygons]) for o in batch]
        queue = [0]
        loose = set(range(1,len(batch)))
        while queue:
            i = queue.pop()
            found = {j for j in loose if trees[i].overlap(trees[j])}
            queue.extend(found)
            loose -= found
        assert not loose, [(j,batch[j].name) for j in loose]
        mesh = k.join(batch,prefix+'unit')
        batch.clear()
        k.adopt(mesh)
        bounds = k.extent([mesh])
        print('[part]',prefix,k.tris([mesh]),bounds)
        for j,half in enumerate((w/2,d/2,h/2)):
            center = pivot[j]+(-d/2000 if j==1 else 0)
            assert abs(bounds['min'][j]-center+half*.001) < k.tolerance()
            assert abs(bounds['max'][j]-center-half*.001) < k.tolerance()
        mesh.data.calc_loop_triangles()
        grid = [Vector(tuple(round(c*18000) for c in v.co-pivot)) for v in mesh.data.vertices]
        for tri in mesh.data.loop_triangles:
            a,b,c = (grid[i] for i in tri.vertices)
            assert (b-a).cross(c-a).length_squared, (prefix,tri.index,a,b,c)
    assert k.report(ctx.part)['tris']<=14000
