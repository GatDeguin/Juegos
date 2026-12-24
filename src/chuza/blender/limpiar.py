# Quita el grano de la luz horneada (OIDN) y la vuelve a multiplicar por el color sin tocar juntas ni vetas
import numpy as np,cv2,sys,oidn,os
P='/home/claude/work/pack/'; O='/home/claude/chuza/r/'; V=sys.argv[1]; R=3.
s=np.load(O+V+'-sala.npy').astype('f4'); a=np.load(O+V+'-alb.npy').astype('f4')
A=cv2.resize(a,(1024,1024),interpolation=cv2.INTER_AREA); S=cv2.resize(s,(1024,1024),interpolation=cv2.INTER_AREA); m=A.max(2)>.004; I=np.where(m[...,None],S/np.maximum(A,.004),0).astype('f4').copy(order='C')
# rellenar huecos para que los bordes no oscurezcan
w=m.astype('f4'); f=I.copy(); acc=f*w[...,None]; 
for k in(3,9,27,81): b=cv2.blur(acc,(k,k)); bw=cv2.blur(w,(k,k)); h=(w<.5)&(bw>1e-4); f[h]=(b/np.maximum(bw,1e-4)[...,None])[h]; w[h]=1; acc=f*w[...,None]
f=np.clip(f,0,40).astype('f4').copy(order='C'); out=np.zeros_like(f); d=oidn.NewDevice(); oidn.CommitDevice(d); q=oidn.NewFilter(d,'RT'); oidn.SetSharedFilterImage(q,'color',f,oidn.FORMAT_FLOAT3,1024,1024); oidn.SetSharedFilterImage(q,'output',out,oidn.FORMAT_FLOAT3,1024,1024)
import ctypes,glob; L=ctypes.CDLL(glob.glob(os.path.dirname(oidn.__file__)+'/lib.linux.x64/libOpenImageDenoise*')[0]); L.oidnSetFilter1b.argtypes=[ctypes.c_void_p,ctypes.c_char_p,ctypes.c_bool]; L.oidnSetFilter1b.restype=None; L.oidnSetFilter1b(q,b'hdr',True); oidn.CommitFilter(q); oidn.ExecuteFilter(q); print('err',oidn.GetDeviceError(d))
print('ruido antes',np.abs(f-cv2.blur(f,(3,3))).mean(),'después',np.abs(out-cv2.blur(out,(3,3))).mean(),out.mean(),f.mean())
lo=np.log1p(out*6).astype('f4'); lo=cv2.bilateralFilter(lo,9,.16,4); out=np.expm1(lo)/6
r=np.clip(cv2.resize(out,(4096,4096),interpolation=cv2.INTER_CUBIC),0,99)*a; e=np.cbrt(np.clip(r/R,0,1)); e=e*255+np.random.rand(4096,4096,1).astype('f4'); from PIL import Image; Image.fromarray(e.clip(0,255).astype('uint8')).save(P+V+'-sala.webp',quality=95,method=4)
import os; print(os.path.getsize(P+V+'-sala.webp')//1024,'KB')
