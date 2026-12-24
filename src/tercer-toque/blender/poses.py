"""Biblioteca de poses de vóley. (derecha, frente, arriba) en metros para 1,92 m."""
import copy
def esc(P,k):
    P=copy.deepcopy(P)
    if 'pelvis' in P: P['pelvis']=tuple(x*k for x in P['pelvis'])
    for a in('handL','handR','footL','footR'):
        if a in P: P[a]['pos']=tuple(x*k for x in P[a]['pos'])
    return P
f=lambda x,y,z=0,yaw=8,pitch=0,**k:dict(pos=(x,y,z),yaw=yaw,pitch=pitch,**k)
listo=dict(pelvis=(0,-.14,.80),pelvis_rot=(16,0,0),chest_rot=(30,0,0),look=(0,6,2.3),footL=f(-.30,.05),footR=f(.30,-.06,pitch=8),
 handL=dict(pos=(-.27,.38,.98),fing=(.15,.85,.2),palm=(.5,.1,.6),pole=(-.7,-.2,-.6),curl=(10,24,28,30,32)),handR=dict(pos=(.27,.38,.96),fing=(-.15,.85,.2),palm=(-.5,.1,.6),pole=(.7,-.2,-.6),curl=(10,24,28,30,32)))
base=dict(pelvis=(0,-.06,.88),pelvis_rot=(8,0,0),chest_rot=(16,0,0),look=(0,6,2.6),footL=f(-.24,.03),footR=f(.24,-.04),
 handL=dict(pos=(-.25,.33,1.18),fing=(.1,.7,.7),palm=(.4,.7,-.2),pole=(-.8,-.2,-.5),curl=(10,20,22,24,26)),handR=dict(pos=(.25,.33,1.16),fing=(-.1,.7,.7),palm=(-.4,.7,-.2),pole=(.8,-.2,-.5),curl=(10,20,22,24,26)))
recep=dict(pelvis=(0,-.22,.70),pelvis_rot=(20,0,0),chest_rot=(36,0,0),look=(0,3.2,1.7),footL=f(-.33,.06,yaw=12),footR=f(.31,-.14,yaw=15,pitch=14),
 handL=dict(pos=(-.036,.50,.74),fing=(.10,.80,-.55),palm=(1,-.05,.10),pole=(-.5,0,-.8),curl=(4,28,34,38,40)),handR=dict(pos=(.036,.49,.755),fing=(-.10,.80,-.55),palm=(-1,-.05,.10),pole=(.5,0,-.8),curl=(4,26,32,36,38)))
armado=dict(pelvis=(0,-.05,.92),chest_rot=(-5,0,0),pelvis_rot=(3,0,0),look=(0,1.0,3.4),footL=f(-.18,.12),footR=f(.18,-.12,pitch=12),
 handL=dict(pos=(-.15,.16,1.92),fing=(.30,-.02,1),palm=(.55,.45,.35),pole=(-1,.45,-.3),curl=(14,20,18,18,22),spread=11,thumb=(-8,0)),handR=dict(pos=(.15,.16,1.92),fing=(-.30,-.02,1),palm=(-.55,.45,.35),pole=(1,.45,-.3),curl=(14,20,18,18,22),spread=11,thumb=(-8,0)))
rem_carga=dict(pelvis=(0,0,.98),pelvis_rot=(-10,0,-30),chest_rot=(-18,-8,-42),look=(.15,2.2,2.7),footL=f(-.10,-.40,.10,pitch=48),footR=f(.16,-.58,.22,pitch=55),
 handL=dict(pos=(-.30,.52,2.02),fing=(.05,.5,.9),palm=(.2,.8,-.4),pole=(-.8,.2,-.5),curl=(10,12,14,18,20)),handR=dict(pos=(.46,-.24,1.86),fing=(.0,-.35,.95),palm=(.0,.9,.35),pole=(.95,-.35,.1),curl=(12,10,12,14,18),spread=6))
rem_golpe=dict(pelvis=(0,0,.98),pelvis_rot=(10,0,8),chest_rot=(16,-10,16),look=(.1,3,1.9),footL=f(-.12,-.12,.10,pitch=40),footR=f(.14,-.20,.14,pitch=42),
 handL=dict(pos=(-.24,.22,1.12),fing=(.3,.6,-.4),palm=(.6,-.2,-.5),pole=(-.8,-.5,-.2),curl=(20,35,40,42,44)),handR=dict(pos=(.20,.34,2.22),fing=(-.04,.42,.9),palm=(-.05,.9,-.42),pole=(.9,.2,.0),curl=(6,8,8,8,10),spread=9))
bloqueo=dict(pelvis=(0,-.05,.98),pelvis_rot=(4,0,0),chest_rot=(8,0,0),look=(0,2,2.2),footL=f(-.15,-.03,.10,pitch=40),footR=f(.15,-.05,.10,pitch=42),
 handL=dict(pos=(-.20,.30,2.18),fing=(-.02,.28,1),palm=(.12,1,-.25),pole=(-.9,.2,.1),curl=(4,6,6,6,8),spread=12,thumb=(-14,0)),handR=dict(pos=(.20,.30,2.18),fing=(.02,.28,1),palm=(-.12,1,-.25),pole=(.9,.2,.1),curl=(4,6,6,6,8),spread=12,thumb=(-14,0)))
saque=dict(pelvis=(0,0,.90),pelvis_rot=(-4,0,-18),chest_rot=(-12,-6,-34),look=(.05,1.6,3.2),footL=f(-.10,.30,yaw=-4),footR=f(.16,-.24,yaw=25,pitch=10),
 handL=dict(pos=(-.10,.50,1.94),fing=(.05,.35,.9),palm=(.1,-.3,.9),pole=(-.8,.1,-.5),curl=(8,14,14,16,18),spread=5),handR=dict(pos=(.44,-.20,1.78),fing=(.05,-.3,.95),palm=(.0,.9,.3),pole=(.95,-.3,0),curl=(10,10,12,14,16),spread=6))
planch=dict(pelvis=(0,-.78,.17),pelvis_rot=(82,0,0),chest_rot=(72,8,8),look=(.2,2.2,.62),footL=f(-.20,-1.70,.10,pitch=70,pole=(-.6,.1,-.5)),footR=f(.22,-1.62,.22,pitch=80,pole=(.7,.2,-.4)),
 handL=dict(pos=(-.42,-.02,.045),fing=(-.35,.8,-.1),palm=(0,-.1,-1),pole=(-.8,-.4,.6),curl=(8,8,8,8,10),spread=8),handR=dict(pos=(.26,.50,.045),fing=(.02,1,-.04),palm=(0,.03,-1),pole=(.7,-.4,.7),curl=(3,3,3,3,4),spread=7))
festejo=dict(pelvis=(0,0,.95),chest_rot=(-8,0,0),look=(0,2,2.4),footL=f(-.20,.02),footR=f(.20,-.04),
 handL=dict(pos=(-.42,.20,2.02),fing=(-.1,.1,1),palm=(.4,.8,0),pole=(-1,.0,-.3),curl=(40,80,88,88,88)),handR=dict(pos=(.42,.18,2.04),fing=(.1,.1,1),palm=(-.4,.8,0),pole=(1,.0,-.3),curl=(40,80,88,88,88)))
parado=dict(footL=f(-.15,.02,yaw=12),footR=f(.15,-.01,yaw=14),look=(0,4,1.7),handL=dict(pos=(-.36,.06,.92),fing=(.02,.12,-1),palm=(.9,.1,0),pole=(-.4,-1,0),curl=(10,20,24,28,30)),handR=dict(pos=(.36,.06,.92),fing=(-.02,.12,-1),palm=(-.9,.1,0),pole=(.4,-1,0),curl=(10,20,24,28,30)))
corre=dict(pelvis=(0,0,.88),pelvis_rot=(12,0,10),chest_rot=(20,0,-14),look=(0,5,2.4),footL=f(-.10,.42,.06,pitch=-10),footR=f(.12,-.52,.16,pitch=48),
 handL=dict(pos=(-.30,-.14,1.10),fing=(0,.3,-.9),palm=(.9,0,0),pole=(-.3,-1,0),curl=(20,40,45,45,45)),handR=dict(pos=(.26,.38,1.28),fing=(-.1,.8,.5),palm=(-.9,0,0),pole=(.4,-.6,-.6),curl=(20,40,45,45,45)))
F=dict(sex='female')
ELENCO={ # plantel de El Galpón (mixto) y Dársena
 'vos':dict(num=7,name='VOS',seed=2,tone='media',height=1.92,muscle=.72),
 'vera':dict(sex='female',num=1,name='VERA',seed=5,hair='rodete',tone='clara',hcol=(.12,.05,.02),height=1.76,muscle=.58,weight=.42),
 'toro':dict(num=9,name='TORO',seed=8,hair='rulos',tone='morena',race=(.4,.5,.1),height=1.99,muscle=.85),
 'ibarra':dict(sex='female',num=11,name='IBARRA',seed=3,hair='cola',tone='oliva',height=1.82,muscle=.62,band=(.27,.010,.022),weight=.42),
 'soler':dict(num=4,name='SOLER',seed=1,hair='jopo',tone='media',height=1.90,muscle=.7),
 'paz':dict(sex='female',num=14,name='PAZ',seed=12,hair='cola',tone='clara',hcol=(.30,.17,.06),height=1.70,muscle=.55,kit='andina',shorts=(.02,.02,.025)),
}
def rival(k,kit='darsena',sh=(.004,.022,.028)):
    R=[dict(num=8,name='MOLINA',seed=31,hair='corto',tone='oliva',height=2.02,muscle=.8),dict(num=13,name='FUNES',seed=32,hair='jopo',tone='clara',hcol=(.10,.045,.018),height=1.98,muscle=.75),
       dict(sex='female',num=3,name='RÍOS',seed=33,hair='cola',tone='media',height=1.84,muscle=.62,weight=.42),dict(num=17,name='BLANCO',seed=34,hair='rapado',tone='oscura',race=(.05,.9,.05),height=2.0,muscle=.82),
       dict(sex='female',num=6,name='LUNA',seed=35,hair='cola',tone='oliva',hcol=(.02,.012,.01),height=1.80,muscle=.6,weight=.42),dict(num=10,name='ACOSTA',seed=36,hair='rulos',tone='media',height=1.88,muscle=.68)][k%6]
    return {**R,'kit':kit,'shorts':sh,'shoe':((.02,.09,.10),(.85,.55,.10))}
