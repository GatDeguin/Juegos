"""Exportar la geometría evaluada a Pack con las normales partidas de Blender."""
import bpy, json, gzip, struct, math
from pathlib import Path
from collections import defaultdict
from mathutils import Matrix

base=Path(__file__).resolve().parent.parent
deps=bpy.context.evaluated_depsgraph_get()
root=bpy.data.objects["LIZA"].matrix_world.inverted()
buffers=defaultdict(lambda: ({},[],[],[]))
sections=("10_pomo","20_puno","30_cruz")
mats={"kit_steel_bare":"steel2","kit_steel_dark":"dark","kit_leather":"leather","kit_brass":"brass"}
for name in sections:
    for obj in bpy.data.collections[name].all_objects:
        if obj.type!='MESH' or obj.hide_render: continue
        ev=obj.evaluated_get(deps)
        mesh=ev.to_mesh()
        mesh.calc_loop_triangles()
        transform=root @ ev.matrix_world
        normal=transform.to_3x3().inverted().transposed()
        # Conversión de Z vertical a Y vertical con giro propio.
        for tri in mesh.loop_triangles:
            mat=mesh.materials[tri.material_index].name
            table,positions,normals,indices=buffers[(name,mats[mat])]
            for li in (tri.loops if transform.to_3x3().determinant()>0 else tuple(reversed(tri.loops))):
                co=transform @ mesh.vertices[mesh.loops[li].vertex_index].co
                n=(normal @ mesh.corner_normals[li].vector).normalized()
                assert all(math.isfinite(x) for x in (*co,*n)) and n.length>.95
                p=tuple(round(x*250000) for x in (co.x,co.z,-co.y))
                v=tuple(round(x*32767) for x in (n.x,n.z,-n.y))
                if (p,v) not in table:
                    table[(p,v)]=len(table)
                    positions.extend(p)
                    normals.extend(v)
                indices.append(table[(p,v)])
        ev.to_mesh_clear()
blob=bytearray()
def append(data,fmt):
    result=[len(blob),len(data),"int16" if fmt=="h" else "uint16"]
    blob.extend(struct.pack("<"+str(len(data))+fmt,*data))
    return result
groups=[]
total=0
for (section,mat),(_,p,n,idx) in sorted(buffers.items()):
    total+=len(idx)//3
    groups.append(dict(section=section,material=mat,p=append(p,'h'),n=append(n,'h'),i=append(idx,'H')))
    print("[web]",section,mat,len(p)//3,'verts',len(idx)//3,'triangles')
assert {g["section"] for g in groups}==set(sections)
assert 0<total<=30000,total
header=json.dumps(dict(groups=groups,scale=250000,triangles=total),separators=(',',':')).encode()
header+=b' '*(-len(header)%4)
data=gzip.compress(struct.pack("<I",len(header))+header+blob,mtime=0)
(base/'out'/'forja.bin.gz').write_bytes(data)
print('[web]',total,'triangles',len(data),'bytes')
