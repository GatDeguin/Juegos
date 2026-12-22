"""Exportar la dirección desde arte/desnivel/potencia.blend al formato del casco.
blender -b arte/desnivel/potencia.blend --python-exit-code 1 -P tools/desnivel-potencia.py
"""
from pathlib import Path
import json
from math import cos, sin, sqrt
import struct
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parent.parent
spec = json.loads((root / 'arte/desnivel/potencia.json').read_text(encoding='utf-8-sig'))
out = root / 'src/desnivel/potencia.bin'
graph = bpy.context.evaluated_depsgraph_get()
unique, vertices, indices = {}, [], []
for section, group in spec['parts'].items():
    count = len(indices)
    for ob in bpy.data.collections[section].all_objects:
        if ob.type != 'MESH':
            continue
        inst = ob.evaluated_get(graph)
        mesh = inst.to_mesh()
        matrix = inst.matrix_world
        normals = matrix.to_3x3().inverted().transposed()
        mesh.calc_loop_triangles()
        for tri in mesh.loop_triangles:
            mat = mesh.materials[tri.material_index]
            paint = (*mat.diffuse_color[:3], mat.roughness, mat.metallic)
            for k in tri.loops:
                p = matrix @ mesh.vertices[mesh.loops[k].vertex_index].co
                n = (normals @ mesh.corner_normals[k].vector).normalized()
                key = (tuple(p), tuple(round(v * 127) for v in n), paint)
                if key not in unique:
                    unique[key] = len(vertices)
                    vertices.append((p, n, paint))
                indices.append(unique[key])
        inst.to_mesh_clear()
    tris = (len(indices) - count) // 3
    print('[web]', section, tris, '/', group['budget'])
    assert 0 < tris <= group['budget']
assert 0 < len(vertices) < 65536

# Oclusión de corta distancia en las ranuras de los diales y bajo las cabezas
# de los tornillos. No se almacena otro mapa ni se hace un pase extra en WebGL.
tree = BVHTree.FromPolygons([v[0] for v in vertices],
    [indices[i:i+3] for i in range(0, len(indices), 3)], all_triangles=True)
samples = 28
rays = []
for i in range(samples):
    a, r = i * 2.39996323, sqrt((i + .5) / samples)
    rays.append((r*cos(a), r*sin(a), sqrt(1-r*r)))
def shade(p, n):
    u = n.orthogonal().normalized()
    v = n.cross(u)
    q = p + n * .000085
    occ = 0
    for x,y,z in rays:
        d = tree.ray_cast(q,u*x+v*y+n*z,.029)[3]
        if d is not None:
            occ += (1-d/.029)**2
    return max(.32, 1 - 1.12 * occ / samples)

buf = bytearray(struct.pack('<II',len(vertices),len(indices)))
for p,n,paint in vertices:
    ao = shade(p,n)
    data = [sqrt(max(0,c*ao)) for c in paint[:3]] + list(paint[3:])
    buf.extend(struct.pack('<3h3b5B', *(round(x*60000) for x in (p.x,p.z,-p.y)),
        *(round(x*127) for x in (n.x,n.z,-n.y)), *(round(max(0,min(1,x))*255) for x in data)))
buf.extend(struct.pack(f'<{len(indices)}H', *indices))
out.write_bytes(buf)
print('[web]', len(vertices), 'vertices', len(indices)//3, 'triangles',len(buf),'bytes')
