"""Build the right leg for BRAVA with Blender 5.3.

    blender -b --factory-startup --python-exit-code 1 -P tools/brava-leg/10_leg.py -- qa/brava/rsi10-blender --views

The browser mirrors the profile and bends the rings in the surfer's pose.
"""
import argparse
import json
import math
import sys
from pathlib import Path
from time import perf_counter

import bpy


def build(spec, output):
    n = spec["angular_samples"]
    stations = []
    vertices = []
    faces = []
    for u, width, front, rear, offset in spec["rings"]:
        stations.append(u)
        start = len(vertices)
        z = -.433 * min(u, 1) - .430 * max(u - 1, 0)
        for j in range(n):
            angle = math.tau * j / n
            radius = 1.
            for _, u0, du, a0, da, amount in spec["lobes"]:
                delta = math.remainder(math.degrees(angle) - a0, 360.)
                radius += amount * math.exp(-((u - u0) / du)**2 - (delta / da)**2)
            c = math.cos(angle)
            x = offset + radius * width * math.sin(angle)
            y = radius * (rear if c >= 0 else front) * c
            vertices.append((x, y, z))
            if start:
                # At j=0 the tangent is +X and the next ring is below (-Z).
                # Traversing the upper edge first puts the normal toward +Y.
                a, b = start + j, start + (j + 1) % n
                faces.append((a - n, b - n, b, a))

    mesh = bpy.data.meshes.new("BRAVA leg.R")
    mesh.from_pydata(vertices, [], faces, shade_flat=False)
    mesh.update()
    obj = bpy.data.objects.new(mesh.name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    mat = bpy.data.materials.new("Wet neoprene")
    mat.diffuse_color = (.008, .018, .026, 1.)
    mat.roughness = .34
    bsdf = next(node for node in mat.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = mat.diffuse_color
    bsdf.inputs["Roughness"].default_value = mat.roughness
    mesh.materials.append(mat)

    assert all(lo <= p[i] <= hi for i, key in enumerate("xyz")
               for lo, hi in [spec["envelope"][key]] for p in vertices)
    assert all(face.normal.xy.dot(face.center.xy) > 0 for face in mesh.polygons)
    profile = [[round(x, 6), round(y, 6)] for x, y, _ in vertices]
    dst = output / "leg.json"
    dst.write_text(json.dumps(dict(stations=stations, profile=profile),
                              separators=(",", ":"), allow_nan=False), encoding="utf8")
    bpy.ops.wm.save_as_mainfile(filepath=str(output / "leg.blend"))
    print("[report]", len(stations), "rings", n, "samples", len(mesh.vertices), "vertices",
          len(mesh.edges), "edges", len(mesh.polygons), "quads", dst.stat().st_size, "JSON bytes")
    return obj


def preview(obj, output):
    """Render front, lateral, rear and medial views together after saving the asset."""
    scene = bpy.context.scene
    for i, degrees in enumerate((0, -90, 180, 90)):
        view = obj if i == 0 else obj.copy()
        if i:
            scene.collection.objects.link(view)
        view.location.x = (i - 1.5) * .31
        view.rotation_euler.z = math.radians(degrees)
    camera = bpy.data.cameras.new("Orthographic")
    camera.type = "ORTHO"
    camera.ortho_scale = 1.28
    scene.camera = bpy.data.objects.new(camera.name, camera)
    scene.collection.objects.link(scene.camera)
    scene.camera.location = (0., -2., -.47)
    scene.camera.rotation_euler.x = math.pi / 2
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.render.resolution_x = 1024
    scene.render.resolution_y = 736
    scene.render.resolution_percentage = 100
    shading = scene.display.shading
    shading.light = "STUDIO"
    shading.color_type = "SINGLE"
    shading.single_color = (.64, .64, .64)
    shading.show_specular_highlight = False
    scene.world = bpy.data.worlds.new("Charcoal")
    scene.world.color = (.055, .055, .055)
    shading.background_type = "WORLD"
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(output / "leg-views.png")
    bpy.ops.render.render(write_still=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--views", action="store_true", help="Render four orthographic views")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    if not bpy.app.background:
        parser.error("Use Blender in background mode (-b).")
    start = perf_counter()
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    parts = json.loads(Path(__file__).with_name("parts.json").read_text(encoding="utf8"))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    obj = build(parts["sections"]["10_leg"], output)
    print(f"[report] export {perf_counter() - start:.3f} s", flush=True)
    if args.views:
        start = perf_counter()
        preview(obj, output)
        print(f"[report] views {perf_counter() - start:.3f} s")


if __name__ == "__main__":
    main()
