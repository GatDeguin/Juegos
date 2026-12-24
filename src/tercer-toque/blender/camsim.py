import re
src=open('/home/claude/work/tt/tomas.py').read(); a=src.index('def s2():'); b=src.index('@reg(4)')
from tomas import *
PZ={'arriba':mod(armado,look=(0,3,1.35),chest_rot=(0,0,0),handL=dict(pos=(-.24,.12,2.0),fing=(.05,0,1)),handR=dict(pos=(.24,.12,2.0),fing=(-.05,0,1))),
 'neutro':mod(parado,look=(0,3,1.5)),
 'plata':mod(recep,look=(0,3,1.35),pelvis=(0,-.12,.86),pelvis_rot=(8,0,0),chest_rot=(14,0,0),handL=dict(pos=(-.05,.52,.98)),handR=dict(pos=(.05,.51,.99))),
 'carga':mod(saque,look=(0,3,1.5),pelvis_rot=(0,0,-6),chest_rot=(-2,-2,-12),handL=dict(pos=(-.22,.36,1.75)),handR=dict(pos=(.42,-.06,1.80))),
 'golpe':mod(rem_golpe,look=(0,3,1.5),pelvis=(0,-.02,.93),pelvis_rot=(2,0,4),chest_rot=(8,0,8),footL=dict(pos=(-.15,.05,0),pitch=0),footR=dict(pos=(.15,-.05,0),pitch=0),handL=dict(pos=(-.28,.2,1.05)),handR=dict(pos=(.10,.52,1.20),fing=(-.1,.8,-.5))),
 'abajo':mod(parado,look=(0,3,1.0),pelvis=(0,-.15,.72),pelvis_rot=(20,0,0),chest_rot=(34,0,0),handR=dict(pos=(.20,.45,.38),fing=(0,.6,-.8)))}
body_=src[a:b]
import types
for k,p in PZ.items():
    reset(); code=body_.replace("esc(p,.93)","esc(PZX,.93)").replace("def s2","def s2x"); g=dict(globals()); g['PZX']=p; exec(code,g); g['s2x']()
    c=bpy.context.scene.camera; c.data.lens=18/np.tan(27*RAD); render(f'out/cam_{k}.png',640,480,12,exp=.3)
