import cv2,numpy as np,os,glob,gzip,unicodedata,re,sys
O='/home/claude/work/juego/datos/';T='/home/claude/work/tt/tex/'
w=lambda im,f,q=82: cv2.imwrite(O+f,im,[cv2.IMWRITE_WEBP_QUALITY,q])
for k,f,s in (('parquet','parquet.png',1024),('ladrillo','brick_wall_006_Diffuse.jpg',1024),('yeso','painted_plaster_wall_Diffuse.jpg',512),('chapa','corrugated_iron_02_Diffuse.jpg',512),('tabla','weathered_brown_planks_Diffuse.jpg',512),('concreto','concrete_floor_worn_001_Diffuse.jpg',512)): w(cv2.resize(cv2.imread(T+f),(s,s),interpolation=cv2.INTER_AREA),f't_{k}.webp')
im=cv2.imread('/home/claude/ext/mh/makehuman/data/eyes/materials/brown_eye.png'); w(cv2.resize(im,(256,256),interpolation=cv2.INTER_AREA),'t_ojo.webp',88)
for f in ['cartel.png','neon21.png']+[os.path.basename(x) for x in glob.glob(T+'led_*.png')]:
    a=cv2.imread(T+f,-1); n=f.split('.png')[0]
    if n.startswith('led_CAMP'): continue
    n=re.sub(r'[^\w]','',unicodedata.normalize('NFD',n)); s=1024/a.shape[1] if a.shape[1]>1024 else 1; w(cv2.resize(a,None,fx=s,fy=s,interpolation=cv2.INTER_AREA),'im_'+n+'.webp',86)
for k in ('galpon','playa','terraza','estadio'):
    if not os.path.exists(O+f'env_{k}.png'): continue
    a=cv2.imread(O+f'env_{k}.png',-1).astype(np.float32); p=a[...,[2,1,0]]/255*2.0**(a[...,3:]-128); p[a[...,3]==0]=0   # fila 0 = cenit, u=.5 -> +Y
    H,W=128,256; v,u=np.meshgrid((np.arange(H)+.5)/H,(np.arange(W)+.5)/W,indexing='ij'); phi=(u-.5)*2*np.pi; y=np.sin((v-.5)*np.pi); c=np.sqrt(1-y*y); d=np.stack([np.cos(phi)*c,y,np.sin(phi)*c],-1)
    uu=(.5+np.arctan2(d[...,0],d[...,1])/(2*np.pi))*512-.5; vv=(.5-np.arcsin(np.clip(d[...,2],-1,1))/np.pi)*256-.5; q=cv2.remap(np.clip(p,0,40).astype(np.float32),uu.astype(np.float32),vv.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP); h=np.ones((H,W,4),np.float16); h[...,:3]=q; open(O+f'e_{k}.gz','wb').write(gzip.compress(h.tobytes(),9)); print(k,q.mean((0,1)),q.max())
F='/home/claude/work/tt/final/'
for k,n in (('galpon','13'),('playa','15'),('terraza','17'),('estadio','12')):
    a=cv2.imread(f'/home/claude/work/tt/bg/{n}.jpg'); w(cv2.resize(a,(640,360),interpolation=cv2.INTER_AREA),f'f_{k}.webp',80)
