from lib import *
reset()
S=[('GASTON',['X','9 /','8 1','X','X','','','','',''],'74',True),('MALENA',['9 /','X','7 2','9 /','8','','','','',''],'82',False)]
subsuelo(3,score=S)
cam((0,-3.6,1.62),(0,9,.62),24)
render('t1',48,scale=60)
