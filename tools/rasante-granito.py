"""Blender -b --factory-startup --python-exit-code 1 -P tools/rasante-granito.py -- qa/granito"""
import json
import math
from pathlib import Path
import random
import sys
import bpy
import bmesh
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
out.mkdir(parents=True, exist_ok=True)
randomizer = random.Random(429)
uniform = randomizer.uniform
variants = {}
scene = bpy.context.scene
source = bpy.data.collections.new("La Aguja")
scene.collection.children.link(source)
stone = bpy.data.materials.new("Granito")
stone.diffuse_color = (.23, .25, .28, 1)
stone.roughness = .91

# Intersect planes from two families of rock joints, then break the exposed corners.
for index, name in enumerate(["Laja", "Arista", "Bloque", "Espolon"]):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2)
    n = 6 + index % 2
    cuts = []
    for j in range(n):
        a = (j + uniform(-.26, .26)) * math.tau / n
        cuts.append(((math.cos(a), math.sin(a), uniform(-.41,.41)), uniform(.65,.97)))
    for j in range(5 + index):
        a = uniform(0, math.tau)
        cuts.append(((math.cos(a), math.sin(a), uniform(.38,1.6) * (-1 if j % 3 == 1 else 1)), uniform(.78,1.03)))
    cuts.append(((.17 * (index-1.5), uniform(-.28,.28), 1), uniform(.51,.88)))
    for direction, distance in cuts:
        normal = Vector(direction).normalized()
        cut = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:],
                                     dist=.00001, plane_co=normal * distance, plane_no=normal, clear_outer=True)
        rim = [e for e in cut["geom_cut"] if isinstance(e,bmesh.types.BMEdge) and e.is_boundary]
        if rim:
            bmesh.ops.holes_fill(bm, edges=rim)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.045)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.normal_update()
    edges = [e for e in bm.edges if e.calc_length() > .42 and e.calc_face_angle(0) > .63]
    bmesh.ops.bevel(bm, geom=edges, offset=.035, segments=1, affect='EDGES', clamp_overlap=True)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.verts.index_update()
    assert all(e.is_manifold for e in bm.edges)
    # Y up, positive Z towards the chase camera. Signed millimetres.
    coords = [round(c*1000) for v in bm.verts for c in (v.co.x,v.co.z,-v.co.y)]
    faces = [v.index for face in bm.faces for v in face.verts]
    assert len(faces) // 3 <= 160
    variants[name] = [coords, faces]
    data = bpy.data.meshes.new(name)
    bm.to_mesh(data)
    bm.free()
    ob = bpy.data.objects.new(name, data)
    source.objects.link(ob)
    ob.location = ((index-1.5)*2.42, 0, 0)
    ob.data.materials.append(stone)
    print(name, len(faces)//3)

dest = root / "src/rasante/granite.json"
dest.write_text(json.dumps(variants, separators=(',', ':')) + '\n', encoding='utf-8')
# Leave the original meshes in an editable standalone asset scene.
for ob in scene.objects:
    if ob.name not in variants:
        ob.hide_render = True
        ob.hide_set(True)
bpy.ops.wm.save_as_mainfile(filepath=str(out / "granito.blend"), compress=True)

# Test a fresh import of the quantized export rather than rendering the source.
source.hide_render = True
for i, (name, (p, f)) in enumerate(json.loads(dest.read_text()).items()):
    mesh = bpy.data.meshes.new(name + ".runtime")
    mesh.from_pydata([(x*.001,-z*.001,y*.001) for x,y,z in zip(p[::3],p[1::3],p[2::3])],
                     [], list(zip(f[::3],f[1::3],f[2::3])))
    assert not mesh.validate()
    item = bpy.data.objects.new(name + ".runtime", mesh)
    scene.collection.objects.link(item)
    item.location.x=(i-1.5)*2.42
    item.data.materials.append(stone)
scene.render.engine='CYCLES'
scene.cycles.samples=3
scene.render.resolution_x,scene.render.resolution_y=800,246
scene.render.resolution_percentage=100
scene.camera.hide_render=False
scene.camera.data.type='ORTHO'
scene.camera.data.ortho_scale=10
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.38,.47,.62,1)
bpy.ops.object.light_add(type='SUN')
bpy.context.object.data.energy=3
bpy.context.object.rotation_euler=(.84,-.6,-.5)
for label,pos in [('superior',(0,-7,8)),('lateral',(1,-9,1.8))]:
    scene.camera.location=pos
    scene.camera.rotation_euler=(-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath=str(out / (label+'.png'))
    bpy.ops.render.render(write_still=True)
