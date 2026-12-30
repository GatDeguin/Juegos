"""Blender 5.3: tools/bl.py --extra export.py -- --views none [--parts 47 | --parts 25,26 | --parts 76]
Export split normals and material IDs in rigid, independently mounted batches.
"""
import bpy
import json
import runpy
import struct
import sys
from base64 import b64encode
from pathlib import Path
from mathutils import Vector

folder = Path(__file__).resolve().parent
dest = folder.parents[1] / "src/vector02/parts.json"
spec = json.loads((folder / "parts.json").read_text(encoding="utf8"))
parts = spec["parts"]
pivots = dict(optic=parts["10_sensor"]["origin"], station=parts["30_station"]["origin"])
for item in (i for group in parts.values() for i in group.get("items", [])):
    if "pivot" in item:
        pivots[item["prefix"]] = item["pivot"]
architecture = {item["prefix"] for k, group in parts.items() if 41 <= int(k[:2]) <= 46 for item in group["items"]}
# Las juntas de la sien y los desconchados dependen de la envolvente de
# Vector. Exportar ese conjunto sin rehornear otra familia de piezas.
args = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
subset = args[args.index("--parts")+1] if "--parts" in args else None
groups = {
    "76": ("76_bastion",),
    "47": ("47_servo",),
    "25,26": ("25_vector_head", "26_vector_mantle", "28_vector_hardware", "29_vector_patina"),
}
if subset is not None:
    selected = {i["prefix"] for group in groups[subset] for i in parts[group]["items"]}
    original = dest.read_bytes()
    out = json.loads(original)
    assert set(out)-selected == {"palette", *pivots}-selected
    palette = out["palette"]
if subset in (None, "25,26"):
    hero = runpy.run_path(str(folder / "hero.py"))
    for stage in ("trim", "patina"):
        runpy.run_path(str(folder / (stage+".py")))["build_"+stage](*(hero[k] for k in ("camera","suit","neck","axes")))
if subset is None:
    palette = []
    out = {"palette": palette}
dg = bpy.context.evaluated_depsgraph_get()
dg.update()
inv = bpy.data.objects[spec["root"]].matrix_world.inverted()


def encode(block):
    return b64encode(block).decode("ascii")


def xyz(v, scale):
    return tuple(round(scale * k) for k in (v.x, v.z, -v.y))


for key, origin in pivots.items():
    if subset is not None and key not in selected:
        continue
    # Tres metros de luz en la cercha. Los elementos del avatar conservan
    # la resolución de captura anterior, incluso en una recompilación.
    scale = 18000 if key in architecture else 60000
    indices = bytearray()
    table = {}
    pivot = Vector(origin)
    for ob in sorted(bpy.context.scene.objects, key=lambda obj: obj.name):
        if ob.type != 'MESH' or not ob.name.startswith(key + "_"):
            continue
        obj = ob.evaluated_get(dg)
        mesh = obj.to_mesh()
        mesh.calc_loop_triangles()
        mw = inv @ obj.matrix_world
        nm = mw.to_3x3().inverted().transposed()
        assert mw.determinant() > 0, ob.name
        for tri in mesh.loop_triangles:
            mat = mesh.materials[tri.material_index].name.removeprefix("kit_")
            if mat not in palette:
                assert subset is None, "Material nuevo: ejecutar la exportación completa"
                palette.append(mat)
            face = []
            coords = []
            for i in tri.loops:
                local = mw @ mesh.vertices[mesh.loops[i].vertex_index].co - pivot
                normal = (nm @ mesh.corner_normals[i].vector).normalized()
                pos = xyz(local, scale)
                coords.append(pos)
                packed = struct.pack("<hhhbbbB", *pos, *xyz(normal, 127), palette.index(mat))
                face.append(table.setdefault(packed, len(table)))
            a,b,c = (Vector(p) for p in coords)
            if (b - a).cross(c - a).length_squared == 0:
                raise ValueError(f"Collapsed face after quantization in {ob.name}: {coords}")
            indices.extend(struct.pack("<3H", *face))
        obj.to_mesh_clear()
    print("PART", key, len(table), "vertices", len(indices)//6, "triangles")
    assert table and len(indices) <= 14000*6, key
    out[key] = {"v": encode(b"".join(table)), "i": encode(indices)}
    if key in architecture:
        out[key]["scale"] = scale
assert sum(len(out[k]["i"]) for k in ("vnick", "vwear")) <= 2700*8
assert sum(len(out[k]["i"]) for k in ("vhinge", "vrivet")) <= 5200*8
assert sum(len(out[k]["i"]) for k in ("cuff", "sight")) <= 14000*8
assert sum(len(out[k]["i"]) for k in ("keel", "brake", "knuckle")) <= 13000*8
for section, group in parts.items():
    items = [i["prefix"] for i in group["items"] if "pivot" in i]
    if items:
        assert sum(len(out[k]["i"]) for k in items) <= group.get("budget", 14000)*8, section
for k, budget in (("scute", 1600), ("stator", 3300)):
    assert len(out[k]["i"]) <= budget*8, k
print("PALETTE", palette)
if subset is not None:
    assert dest.read_bytes() == original, "Cambió parts.json mientras se exportaba el subconjunto"
    out = {key:out[key] for key in ("palette", *pivots)}
dest.write_text(json.dumps(out, separators=(",", ":")) + "\n", encoding="utf8")
