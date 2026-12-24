# Física de pinos: Bullet a 240 Hz con masas reglamentarias. Guarda poses por cuadro.
import numpy as np, sys, math, json
from lib import *
def sim(name,x0,vx,vy=7.6,spin=(0,0,0),missing=(),T=1.6,duck=False):
    reset(); s=bpy.context.scene; s.render.fps=240; s.frame_start=1; s.frame_end=int(T*240)+20
    bpy.ops.rigidbody.world_add(); w=s.rigidbody_world; w.substeps_per_frame=8; w.solver_iterations=40; w.point_cache.frame_end=s.frame_end
    def rb(o,typ,shape,mass=1,fr=.3,re=.4):
        bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.rigidbody.object_add(); r=o.rigid_body; r.type=typ; r.collision_shape=shape; r.mass=mass; r.friction=fr; r.restitution=re; r.use_margin=True; r.collision_margin=.0004; o.select_set(False); return r
    m=simple('x',(1,1,1)); fl=box(-LW/2,LW/2,16,19.25,-.2,0,m); rb(fl,'PASSIVE','BOX',fr=.18,re=.35)
    for q in(-1,1): rb(box(q*(LW/2+GW)-.02+q*.02,q*(LW/2+GW)+.02+q*.02,16,20.2,-.3,1.2,m),'PASSIVE','BOX',fr=.2,re=.5); 
    rb(box(-1,1,16,20.5,-.45,-.3,m),'PASSIVE','BOX'); rb(box(-1,1,20.0,20.2,-.3,1.5,m),'PASSIVE','BOX',fr=.8,re=.05)
    P=[]
    for k,(x,y) in enumerate(pinspots()):
        if k+1 in missing: P.append(None); continue
        o=pin(x,y); o.rotation_euler=(0,0,0); o.location.z=.0006; r=rb(o,'ACTIVE','CONVEX_HULL',1.55,.22,.62); r.linear_damping=.02; r.angular_damping=.05; r.use_deactivation=True; r.use_start_deactivated=True; P.append(o)
    R=.10795; b=sphere(R,(x0,17.4,R),m,'B',48); r=rb(b,'ACTIVE','SPHERE',6.8,.12,.45); r.linear_damping=0; r.angular_damping=0
    # arranque cinemático de 6 cuadros y luego dinámico
    n0=8
    for f in(1,n0):
        t=(f-n0)/240; b.location=(x0+vx*t,17.4+vy*t,R); b.keyframe_insert('location',frame=f); b.rotation_euler=(-vy*t/R,0,0); b.keyframe_insert('rotation_euler',frame=f)
    act=b.animation_data.action
    try: fcs=act.fcurves
    except Exception: fcs=act.layers[0].strips[0].channelbags[0].fcurves
    for c in fcs:
        for k in c.keyframe_points: k.interpolation='LINEAR'
    r.kinematic=True; r.keyframe_insert('kinematic',frame=1); r.keyframe_insert('kinematic',frame=n0-1); r.kinematic=False; r.keyframe_insert('kinematic',frame=n0)
    out=[]
    for f in range(1,s.frame_end+1):
        s.frame_set(f); g=lambda o:[*o.matrix_world.translation,*o.matrix_world.to_quaternion()] if o else [0]*7
        out.append([g(b)]+[g(o) for o in P])
    A=np.array(out); np.save(O+name+'.npy',A)
    down=[k+1 for k,o in enumerate(P) if o and (A[-1,k+1,2]<-.02 or (Matrix.Rotation(0,3,'X') @ bpy.data.objects[o.name].matrix_world.to_3x3() @ Vector((0,0,1))).z<.85)]
    print('SIM',name,'x0',x0,'vx',vx,'caen',len(down),down,'pie',[k+1 for k,o in enumerate(P) if o and k+1 not in down],flush=True)
    return len(down)
if __name__=='__main__':
    best=None
    for x0,vx in [(.135,-.62),(.15,-.7),(.125,-.55),(.11,-.75),(.16,-.8)]:
        if sim('strike',x0,vx)==10: break
