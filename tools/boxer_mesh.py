"""Build Pulso's clothed ring rig from MPFB core CC0 data. See src/props/ring.md."""
import json, sys, gzip, struct
from pathlib import Path
import numpy as np

source=Path(sys.argv[1])
dest=Path(__file__).resolve().parents[1]/'src'/'props'
vs,uv,faces,groups=[],[],[],{}
group=''
for line in (source/'base.obj').read_text().splitlines():
    if line.startswith('v '):vs.append(list(map(float,line.split()[1:4])))
    if line.startswith('vt '):uv.append(list(map(float,line.split()[1:3])))
    if line.startswith('g '):group=line.split()[1]
    if line.startswith('f '):
        fields=[list(map(int,x.split('/')[:2])) for x in line.split()[1:]]
        if group=='body':faces.append([(i-1,t-1) for i,t in fields])
        elif group.startswith('joint-'):groups.setdefault(group[6:],set()).update(i-1 for i,t in fields)
v=np.array(vs)
for name,amount in [('caucasian-male-young',.68),('african-male-young',.21),('asian-male-young',.11),
                    ('universal-male-young-maxmuscle-averageweight',.74),('universal-male-young-maxmuscle-maxweight',.26)]:
    with gzip.open(source/(name+'.target.gz')) as stream:
        target=np.loadtxt(stream)
    v[target[:,0].astype(int)]+=amount*target[:,1:]
joints={key:v[sorted(values)].mean(axis=0) for key,values in groups.items()}
weights=json.loads((source/'weights.game_engine.json').read_text())['weights']
import zipfile
archive=zipfile.ZipFile(source/'core.zip')
parts={}
blob=bytearray()
joints['face']=np.array([0,8.03,.59])
names=['pelvis','spine_01','spine_02','spine_03','neck_01','head']
for side in 'rl':
    names.extend([part+'_'+side for part in ['clavicle','upperarm','lowerarm','hand']])
W=np.zeros((len(v),len(names)))
for j,name in enumerate(names):
    for i,w in weights[name]:W[i,j]=w
for i in np.where(W.sum(axis=1)<.9999)[0]:
    x=v[i,0]
    W[i,0 if abs(x)<3 else (9 if x<0 else 13)]+=1-W[i].sum()
def mesh(key,points,coords,polys,skin=False):
    ids={};tri=[]
    for f in polys:
        ids_f=[ids.setdefault(x,len(ids)) for x in f]
        for j in range(2,len(ids_f)):tri.append([ids_f[0],ids_f[j-1],ids_f[j]])
    normals=np.zeros_like(points)
    vi,ti=np.array(list(ids)).T
    ti3=vi[tri]
    n=np.cross(points[ti3[:,1]]-points[ti3[:,0]],points[ti3[:,2]]-points[ti3[:,0]])
    for k in range(3):np.add.at(normals,ti3[:,k],n)
    normals/=np.maximum(.000001,np.linalg.norm(normals,axis=1))[:,None]
    parts[key]=[len(blob),len(ids),len(tri)*3]
    assert len(ids)<65536
    if skin:
        assert W[vi].sum(axis=1).min()>.8
    for i,t in ids:
        blob.extend(struct.pack('<3h3bx2H',*np.round(points[i]*3000).astype(int),*np.round(normals[i]*127).astype(int),
                                *np.clip(np.round(np.array(coords[t])*65535),0,65535).astype(int)))
        if skin:
            idx=np.argsort(-W[i])[:4]
            amt=np.round(W[i,idx]/sum(W[i,idx])*255).astype(int)
            amt[0]+=255-amt.sum()
            blob.extend(bytes(idx.tolist()+amt.tolist()))
    blob.extend(np.array(tri,dtype='<u2').tobytes())
    blob.extend(bytes((-len(blob))%4))
# The runtime never ships geometry underneath the trunks, nor fingers that
# would pass through a closed boxing glove.
# Define the pectoral fold, deltoid and oblique landmarks in bind space.
x,y,z=abs(v[:,0]),v[:,1],v[:,2]
bell=lambda t,w:np.exp(-(t/w)**2)
front=np.clip((z-.52)*2,0,1)*np.clip((1.91-x)*4,0,1)
pec=bell(x-.74,.65)*(bell(y-4.96,.55)-.54*bell(y-4.31-.14*x,.135))
absline=bell(x-.36,.34)*bell(y-3.3,.94)*(.64+.36*np.cos((y-3.37)*10))
v[:,2]+=front*(.215*pec+.119*absline-.063*bell(x,.12)*bell(y-4.8,.61))
v[:,0]*=1+.048*bell(y-5.23,.61)*bell(x-1.51,.66)
def keep(f):
    p=v[[i for i,t in f]].mean(axis=0)
    if p[1]<1.48:return False
    s='l-' if p[0]>0 else 'r-'
    u=joints[s+'hand']-joints[s+'elbow']
    return abs(p[0])<3.3 or (p-joints[s+'hand'])@u<-.16
mesh('body',v,uv,[f for f in faces if keep(f)],True)

def accessory(name,folder):
    base=folder+'/'+folder.split('/')[-1]
    lines=archive.read(base+'.mhclo').decode(errors='replace').splitlines()
    scale=np.ones(3);points=[];start=False
    for line in lines:
        f=line.split()
        if not f:continue
        if f[0].endswith('_scale'):
            j='xyz'.index(f[0][0])
            scale[j]=abs(v[int(f[1]),j]-v[int(f[2]),j])/float(f[3])
        if f[0]=='verts':start=True;continue
        if not start or f[0]=='material':continue
        if not f[0].isdigit():break
        if len(f)==1:points.append(v[int(f[0])])
        else:
            p=np.array(f[3:6],float)@v[np.array(f[:3],int)]
            points.append(p+scale*np.array(f[6:9],float))
    coords=[];polys=[]
    for line in archive.read(base+'.obj').decode(errors='replace').splitlines():
        if line.startswith('vt '):coords.append(list(map(float,line.split()[1:3])))
        if line.startswith('f '):polys.append([tuple(int(i)-1 for i in x.split('/')[:2]) for x in line.split()[1:]])
    mesh(name,np.array(points),coords,polys)
accessory('eyes','eyes/high-poly')
accessory('brow','eyebrows/eyebrow008')
for j in [1,2,4]:accessory('crop'+str(j),'hair/short0'+str(j))
needed=['face','pelvis','neck','spine-2','spine-3','head','mouth','l-eye','r-eye']
needed.extend(s+'-'+n for s in 'rl' for n in ('shoulder','elbow','hand','clavicle'))
meta=json.dumps(dict(parts=parts,joints={k:joints[k].round(5).tolist() for k in needed})).encode()
meta+=b' '*((-len(meta))%4)
(dest/'ring.bin').write_bytes(struct.pack('<I',len(meta))+meta+blob)
print(parts)
textures={'body':'skins/young_caucasian_male2/young_lightskinned_male_diffuse2.png',
          'eyes':'eyes/materials/brown_eye.png','brow':'eyebrows/eyebrow008/eyebrow008.png'}
for j in [1,2,4]:textures['crop'+str(j)]=f'hair/short0{j}/short0{j}_diffuse.png'
for k,f in textures.items():(source/(k+'.png')).write_bytes(archive.read(f))
