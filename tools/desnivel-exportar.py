"""Desde Blender, con la jardinera montada en colecciones 10_balcon y 20_geranios.
Blender --background jardinera.blend --python tools/desnivel-exportar.py
"""
from pathlib import Path
import struct
import bpy

root = Path(__file__).resolve().parent.parent
target = root / "src/desnivel/jardinera.bin"
graph = bpy.context.evaluated_depsgraph_get()
index, vertices, faces = {}, [], []
for section in ("10_balcon", "20_geranios"):
    objects = bpy.data.collections[section].all_objects
    for obj in objects:
        if obj.type != "MESH":
            continue
        instance = obj.evaluated_get(graph)
        mesh = instance.to_mesh()
        matrix = instance.matrix_world
        normal_matrix = matrix.to_3x3().inverted().transposed()
        mesh.calc_loop_triangles()
        for tri in mesh.loop_triangles:
            rgba = mesh.materials[tri.material_index].diffuse_color
            for loop in tri.loops:
                xyz = matrix @ mesh.vertices[mesh.loops[loop].vertex_index].co
                n = (normal_matrix @ mesh.corner_normals[loop].vector).normalized()
                xyz = (xyz.x, xyz.z, -xyz.y)
                # 0,1 mm de precisión en posición, normales firmadas y RGB lineal.
                row = struct.pack("<3h3b3B", *(round(v * 10000) for v in xyz),
                                  *(round(v * 127) for v in (n.x, n.z, -n.y)),
                                  *(round(min(1, max(0, c)) * 255) for c in rgba[:3]))
                if row not in index:
                    index[row] = len(vertices)
                    vertices.append(row)
                faces.append(index[row])
        instance.to_mesh_clear()
assert 0 < len(vertices) < 65536 and 0 < len(faces) <= 7800 * 3
target.write_bytes(struct.pack("<II", len(vertices), len(faces)) +
                   b"".join(vertices) + struct.pack(f"<{len(faces)}H", *faces))
print("[web]", len(vertices), "vertices,", len(faces)//3, "triangles,", target.stat().st_size, "bytes")
