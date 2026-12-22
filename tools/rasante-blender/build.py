"""Rebuild the game meshes in a new background Blender process, no add-ons.

blender -b --factory-startup --python-exit-code 1 -P tools/rasante-blender/build.py
"""
import json
import math
from pathlib import Path
from types import SimpleNamespace
import runpy
import bpy
import bmesh

if not bpy.app.background:
    raise RuntimeError("Use a new background process with --factory-startup")

folder = Path(__file__).resolve().parent
spec = json.loads((folder / 'parts.json').read_text(encoding='utf8'))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
root = bpy.data.objects.new(spec["root"], None)
scene.collection.objects.link(root)
root.location.z = spec["origin_height"]


# Only geometry and material IDs go into WebGL. Give the editable .blend
# simple matching swatches without requiring the studio preview shaders.
def material(name, base, metallic, rough, **_):
    mat = bpy.data.materials.new(name)
    rgb = [(int(base[i:i+2], 16) / 255) ** 2.2 for i in (1, 3, 5)]
    mat.diffuse_color = (*rgb, 1.)
    mat.roughness, mat.metallic = rough, metallic
    if mat.node_tree:
        surface = mat.node_tree.nodes.get("Principled BSDF")
        if surface:
            surface.inputs["Base Color"].default_value = (*rgb, 1.)
            surface.inputs["Roughness"].default_value = rough
            surface.inputs["Metallic"].default_value = metallic
    return mat


def finish(name, bm, col, mat, smooth):
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    for face in bm.faces:
        face.smooth = smooth
    geo = bpy.data.meshes.new(name)
    bm.to_mesh(geo)
    bm.free()
    geo.update()
    if smooth:
        geo.set_sharp_from_angle(angle=math.radians(35))
    geo.materials.append(mat)
    obj = bpy.data.objects.new(name, geo)
    col.objects.link(obj)
    return obj


def mesh(name, points, faces, col, mat, smooth=False):
    bm = bmesh.new()
    vertices = [bm.verts.new(point) for point in points]
    for face in faces:
        bm.faces.new([vertices[i] for i in face])
    return finish(name, bm, col, mat, smooth)


def box(name, sizes, col, mat, centre):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=sizes, verts=list(bm.verts))
    ob = finish(name, bm, col, mat, False)
    ob.location = centre
    return ob


def bevel(ob, width, segments):
    mod = ob.modifiers.new("Trim", "BEVEL")
    mod.width, mod.segments = width, segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(40)
    mod.harden_normals = True
    return ob


def adopt(ob):
    ob.parent = root


api = SimpleNamespace(worn_metal=material, box=box, mesh=mesh, bevel=bevel, adopt=adopt, report=print)
for unit in spec["parts"]:
    collection = bpy.data.collections.new(unit)
    scene.collection.children.link(collection)
    builder = runpy.run_path(str(folder / "parts" / (unit + ".py")))
    builder['build'](SimpleNamespace(kit=api, P=spec, part=unit, col=lambda: collection))
bpy.context.view_layer.update()
dest = folder.parents[1] / ".work" / "rasante" / "blender"
dest.mkdir(parents=True, exist_ok=True)
runpy.run_path(str(folder / "export.py"), init_globals={"destination": dest})
bpy.ops.wm.save_as_mainfile(filepath=str(dest / "RASANTE.blend"))
for filename in ("equipment.json", "pov.json"):
    (folder.parents[1] / "src" / "rasante" / filename).write_bytes((dest / filename).read_bytes())
