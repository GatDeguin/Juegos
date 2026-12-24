from lib import *
from pov import *
reset()
H=Human(muscle='averagemuscle',height=1.78) if 0 else human.Human(height=1.78); g=grips(H)
eye=(0,-3.7,1.66); povbody(H,eye)
subsuelo(3,score=None,returns=True) if '-s' in sys.argv else (world((.5,.45,.4),.6),area((1,-3,4),2,120),approach(-3,3))
C=np.array([.10,-3.16,1.30])
G=orient(H,'Right',(-.15,.75,.35),(-.25,.30,1.)); hand_on_ball(H,'Right',g['R'],C,G,(1,-.6,-1))
G2=orient(H,'Left',(.55,.8,.10),(.75,-.1,.65)); hand_on_ball(H,'Left',g['L'],C,G2,(-1,-.6,-1))
body(H,skinmat('claro'),keep=ARM('Right')+ARM('Left'),sub=2)
sleeve(H,'Right'); sleeve(H,'Left')
ball('corrientes',C,holes=ballholes(H,g['R'],C,G))
cam(eye,(0,4,.9) if '-s' in sys.argv else (0,-2.5,1.1),24)
render('t2',40,scale=60)
