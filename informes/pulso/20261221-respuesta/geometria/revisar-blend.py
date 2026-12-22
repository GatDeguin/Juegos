"""Ejecutar desde revisar-kit.mjs. Lee la escena y contrasta el archivo exportado."""
import bpy, json, math, struct, hashlib
from pathlib import Path

out=Path(__file__).resolve().parent
root=out.parents[3]
spec=json.loads((root/'tools/pulso-kit/parts.json').read_text())['parts']
binary=(root/'src/props/esquina.bin').read_bytes()
size=struct.unpack_from('<I',binary)[0]
data=json.loads(binary[4:4+size])
scene=Path(bpy.data.filepath).resolve()
assert scene.samefile(root/'src/props/esquina.blend')
report=dict(blender=bpy.app.version_string,scene=hashlib.sha256(scene.read_bytes()).hexdigest(),
            binary=hashlib.sha256(binary).hexdigest(),secciones={})
for key,section in spec.items():
    obj=bpy.data.objects[key]
    name=key.split('_')[1]
    g=obj.data
    g.calc_loop_triangles()
    env=section['envelope']
    limit=section['items']['triangles_max']
    start,count,length=data['mesh'][name]
    base=4+size+start
    vertices=[struct.unpack_from('<3h3bB',binary,base+10*i) for i in range(count)]
    index=struct.unpack_from('<%dH'%length,binary,base+10*count)
    vi={}
    errors=dict(vertice=0,normal=0,material=0,indice=0)
    delta=0
    for face in g.loop_triangles:
        for j,id in enumerate(face.vertices):
            expected=vi.setdefault((id,face.material_index),len(vi))
            actual=index[face.index*3+j]
            v=g.vertices[id]
            b=vertices[actual]
            errors['vertice']+=tuple(round(x*16) for x in v.co)!=b[:3]
            errors['normal']+=tuple(round(x*127) for x in v.normal)!=b[3:6]
            errors['material']+=g.materials[face.material_index].name!=list(data['tints'])[b[6]]
            errors['indice']+=expected!=actual
            delta=max(delta,*(abs(b[i]/16-v.co[i]) for i in range(3)))
    outside=sum(any(v.co[i]<env['min'][i]-1e-5 or v.co[i]>env['max'][i]+1e-5 for i in range(3)) for v in g.vertices)
    normbad=sum(not all(math.isfinite(x) for x in v.normal) or v.normal.length < .95 for v in g.vertices)
    area=min(f.area for f in g.loop_triangles)
    stats=dict(vertices=len(g.vertices),verticesColor=len(vi),poligonos=len(g.polygons),triangulos=len(g.loop_triangles),
               presupuesto=limit,origenXYZmm=[round(x*1000,5) for x in (obj.location.x,obj.location.z,-obj.location.y)],
               caja=[[op(v.co[i] for v in g.vertices) for op in (min,max)] for i in range(3)],
               fuera=outside,normalesInvalidas=normbad,areaMinimaMM2=area,errorMaxEjeMM=delta,
               esquinasConErrorDeExportacion=errors)
    if name=='Satin':
        stats['costuraX']=min(v.co.x for v in g.vertices if v.co.y>=-110)
        stats['anchoBandaMM']=[op(g.vertices[80*k+3].co.z-g.vertices[80*k+77].co.z for k in range(2,26)) for op in (min,max)]
    elif name=='Cintura':
        n=section['items']['pleats']
        dist=[(g.vertices[10*n+i].co-g.vertices[9*n+i].co).length for i in range(n)]
        stats['retornoCinturaMM']=[min(dist),max(dist)]
    elif name=='Bota':
        # Seis aros de suela, dos centros y quince aros de caña.
        first=32*(6+15)+2
        radii=[math.hypot(v.co.x,v.co.z) for v in list(g.vertices)[first:first+32]]
        stats['radioBocaMM']=[min(radii),max(radii)]
        stats['verticesEnSuela']=sum(v.co.y==section['items']['sole_y'] for v in g.vertices)
    stats['conformeMallaYExportacion']=not (outside or normbad or any(errors.values()) or len(vi)!=count or
        3*len(g.loop_triangles)!=length or len(g.loop_triangles)>limit or area<=1e-6 or delta>.031251)
    print(name,stats)
    report['secciones'][name]=stats
(out/'control-blend.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
