"""Called by build.py in the background Blender process.
Pack per-corner normals and pivot-relative coordinates in WebGL order.
"""
import base64
import json
from pathlib import Path
import struct
import math
import re
from mathutils.bvhtree import BVHTree
import bpy
from mathutils import Vector

project = Path(__file__).resolve().parent
spec = json.loads((project / "parts.json").read_text(encoding="utf8"))
graph = bpy.context.evaluated_depsgraph_get()
root = bpy.data.objects[spec["root"]].matrix_world.inverted()
palette = "shell glass rubber nylon leather plate steel amber chalk".split()
assets = {}
pov = {}
palette += "suede thread textile webbing kevlar lining binding stitch".split()


def ambient_tree():
    # Only the high-detail POV pair is present. The legacy chase mesh sits
    # at exactly the same pivot and must never contribute occlusion here.
    points, triangles = [], []
    for key in ("40_hand", "50_sleeve"):
        for obj in bpy.data.collections[key].all_objects:
            if obj.type != "MESH":
                continue
            ob = obj.evaluated_get(graph)
            m = ob.to_mesh()
            matrix = root @ ob.matrix_world
            start = len(points)
            points.extend(matrix @ v.co for v in m.vertices)
            m.calc_loop_triangles()
            triangles.extend(tuple(start+i for i in t.vertices) for t in m.loop_triangles)
            ob.to_mesh_clear()
    return BVHTree.FromPolygons(points, triangles, all_triangles=True)


tree = ambient_tree()
rays = []
for i in range(48):
    z = (i+.5)/24-1
    r, a = math.sqrt(1-z*z), i*2.3999632297
    rays.append(Vector((math.cos(a)*r, math.sin(a)*r, z)))
cache = {}


def occlusion(pos, normal):
    # Cosine-weighted hemisphere, ray distances in metres. A short falloff
    # keeps dark seams and digit contacts, without baking directional light.
    key = tuple(round(x, 5) for x in (*pos, *normal))
    if key not in cache:
        origin = pos + normal*.00028
        visible = weight = 0.
        for ray in rays:
            w = normal.dot(ray)
            if w <= 0:
                continue
            d = tree.ray_cast(origin, ray, .032)[3]
            weight += w
            visible += w if d is None else w*math.sqrt(d/.032)
        cache[key] = round(31*visible/weight)
    return cache[key]


def pack(p, n, extra):
    # X right, Y forward, Z up in Blender. Game looks down -Z.
    return struct.pack("<3h3bB", *(round(x * 10000) for x in (p.x, p.z, -p.y)),
                       *(round(x * 127) for x in (n.x, n.z, -n.y)), extra)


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
        digit = re.search(r"_D([1-5])$", obj.name)
        joint = int(digit[1]) if digit else 0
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
                extra = (occlusion(pos, n) << 3) | joint if "maxTriangles" in unit else 0
                v = pack(pos - pivot, n, extra)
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
    assert 0 < count <= unit.get("maxTriangles", 4800), (key, count)
    print("[web]", key, count, "triangles", list(buffers))
    target = pov if "maxTriangles" in unit else assets
    target[key] = {mat: [encode(b"".join(verts)), encode(struct.pack("<%dH" % len(ids), *ids))]
                   for mat, (verts, ids) in buffers.items()}

assert "glass" in assets["10_shell"]
(destination / "pov.json").write_text(json.dumps(pov, separators=(",", ":")) + "\n", encoding="ascii")
(destination / "equipment.json").write_text(json.dumps(assets, separators=(",", ":")) + "\n", encoding="ascii")
