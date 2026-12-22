"""Called by build.py in the background Blender process.
Pack per-corner normals and pivot-relative coordinates in WebGL order.
"""
import base64
import json
from pathlib import Path
import struct
import bpy
from mathutils import Vector

project = Path(__file__).resolve().parent
spec = json.loads((project / "parts.json").read_text(encoding="utf8"))
graph = bpy.context.evaluated_depsgraph_get()
root = bpy.data.objects[spec["root"]].matrix_world.inverted()
palette = "shell glass rubber nylon leather plate steel amber chalk".split()
assets = {}


def pack(p, n):
    # X right, Y forward, Z up in Blender. Game looks down -Z.
    return struct.pack("<3h3bB", *(round(x * 10000) for x in (p.x, p.z, -p.y)),
                       *(round(x * 127) for x in (n.x, n.z, -n.y)), 0)


def encode(buffer):
    return base64.b64encode(buffer).decode("ascii")


for key, unit in spec["parts"].items():
    pivot = Vector(unit["pivot"])
    buffers = {}
    count = 0
    section = bpy.data.collections[key]
    for obj in sorted(section.all_objects, key=lambda ob: ob.name):
        if obj.type != "MESH":
            continue
        token = obj.name.split("_", 1)[0]
        assert token in palette, obj.name
        ob = obj.evaluated_get(graph)
        m = ob.to_mesh()
        matrix = root @ ob.matrix_world
        normal = matrix.to_3x3().inverted().transposed()
        flip = matrix.determinant() < 0
        vertices, indices = buffers.setdefault(token, ({}, []))
        m.calc_loop_triangles()
        for tri in m.loop_triangles:
            corners = []
            for corner in (tuple(reversed(tri.loops)) if flip else tri.loops):
                pos = matrix @ m.vertices[m.loops[corner].vertex_index].co
                n = (normal @ m.corner_normals[corner].vector).normalized()
                assert n.length > .99, obj.name
                for axis, value in enumerate(pos):
                    assert unit["envelope"]["min"][axis] - spec["tolerance"] <= value <= unit["envelope"]["max"][axis] + spec["tolerance"], (obj.name, pos)
                v = pack(pos - pivot, n)
                corners.append(v)
            # Quantization can collapse submillimetric cap edges. Reject
            # zero-area faces using the actual coordinates sent to the GPU.
            a, b, c = (Vector(struct.unpack_from("<3h", v)) for v in corners)
            if (b - a).cross(c - a).length_squared == 0:
                continue
            for v in corners:
                indices.append(vertices.setdefault(v, len(vertices)))
            count += 1
        ob.to_mesh_clear()
    assert 0 < count <= 4800, (key, count)
    print("[web]", key, count, "triangles", list(buffers))
    assets[key] = {mat: [encode(b"".join(verts)), encode(struct.pack("<%dH" % len(ids), *ids))]
                   for mat, (verts, ids) in buffers.items()}

assert "glass" in assets["10_shell"]
(destination / "equipment.json").write_text(json.dumps(assets, separators=(",", ":")) + "\n", encoding="ascii")
