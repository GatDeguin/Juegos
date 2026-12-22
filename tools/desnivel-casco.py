"""Exportar la malla estática de las dos secciones del casco desde Blender."""
from pathlib import Path
import struct
import bpy

root = Path(__file__).resolve().parent.parent
out = root / 'src/desnivel/casco.bin'
graph = bpy.context.evaluated_depsgraph_get()
unique, verts, faces = {}, [], []
for section, limit in [('10_shell', 7600), ('20_guard', 5200)]:
    start = len(faces)
    for obj in bpy.data.collections[section].all_objects:
        if obj.type != 'MESH':
            continue
        ob = obj.evaluated_get(graph)
        mesh = ob.to_mesh()
        mat = ob.matrix_world
        normal_matrix = mat.to_3x3().inverted().transposed()
        mesh.calc_loop_triangles()
        for tri in mesh.loop_triangles:
            paint = mesh.materials[tri.material_index]
            # El cuadrado de la muestra recupera el valor lineal. Así se
            # conserva variación en grafito y caucho con sólo 8 bits.
            values = [v ** .5 for v in paint.diffuse_color[:3]] + [paint.roughness, paint.metallic]
            for i in tri.loops:
                v = mat @ mesh.vertices[mesh.loops[i].vertex_index].co
                n = (normal_matrix @ mesh.corner_normals[i].vector).normalized()
                key = struct.pack('<3h3b5B', *(round(x*60000) for x in (v.x,v.z,-v.y)),
                                  *(round(x*127) for x in (n.x,n.z,-n.y)),
                                  *(round(max(0,min(1,x))*255) for x in values))
                if key not in unique:
                    unique[key] = len(verts)
                    verts.append(key)
                faces.append(unique[key])
        ob.to_mesh_clear()
    count = (len(faces) - start) // 3
    print('[web]', section, count, 'triangles')
    assert 0 < count <= limit
assert 0 < len(verts) < 65536
out.write_bytes(struct.pack('<II', len(verts),len(faces)) + b''.join(verts) +
                struct.pack(f'<{len(faces)}H', *faces))
print('[web]',len(verts),'vertices',len(faces)//3,'triangles',out.stat().st_size,'bytes')
