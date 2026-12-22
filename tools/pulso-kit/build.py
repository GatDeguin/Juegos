"""Blender 5.3, run in the repository with -b --factory-startup -P tools/pulso-kit/build.py.
The three joint origins are independent. Save a fitted stand in Blender,
pack each piece separately for the in-game skeleton, in local millimeters.
"""
import bpy, json, math, runpy, struct
from pathlib import Path
from types import SimpleNamespace

source = Path(__file__).resolve().parent
dest = source.parents[1] / 'src' / 'props'
spec = json.loads((source/'parts.json').read_text())
colors = dict(club='852533', dark='162032', gold='deb065', cream='ebe3cf',
              ink='070c15', rubber='242329', shadow='611a24', light='aa3c49')
poses = [(0, 0, 0), (143, -48, 0), (234, -839, 204)]
bpy.ops.wm.read_factory_settings(use_empty=True)
materials = {}
for name, tint in colors.items():
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*(pow(i/255, 2.2) for i in bytes.fromhex(tint)), 1)
    m.roughness = .43 if name != 'rubber' else .81
    materials[name] = m
block = bytearray()
summary = {}
for number, (key, part) in enumerate(spec['parts'].items()):
    verts, polygons, surface = [], [], []

    def mesh(pigment, vertices, faces):
        vertices, faces = list(vertices), list(faces)
        start = len(verts)
        for v in vertices:
            assert all(math.isfinite(x) and part['envelope']['min'][i]-.01 <= x <= part['envelope']['max'][i]+.01 for i,x in enumerate(v)), (key, v)
        verts.extend(vertices)
        for f in faces:
            assert len(set(f)) == len(f) and min(f) >= 0 and max(f) < len(vertices)
            polygons.append(tuple(start+i for i in f))
        pigments = [pigment]*len(faces) if isinstance(pigment, str) else list(pigment)
        assert len(pigments) == len(faces)
        surface.extend(list(colors).index(k) for k in pigments)

    runpy.run_path(str(source/(key+'.py')))['build'](SimpleNamespace(mesh=mesh, items=part['items']))
    name = key.split('_')[1]
    geo = bpy.data.meshes.new(name)
    geo.from_pydata(verts, [], polygons)
    assert not geo.validate(verbose=True), key
    for m in materials.values():
        geo.materials.append(m)
    for f, code in zip(geo.polygons, surface):
        f.material_index = code
        f.use_smooth = True
    geo.update()
    geo.calc_loop_triangles()
    count = len(geo.loop_triangles)
    assert 0 < count <= part['items']['triangles_max'], (key, count)
    print('SECTION', name, count, 'tris', len(verts), 'vertices', flush=True)
    ids = {}
    indices = []
    for tri in geo.loop_triangles:
        assert tri.area > 1e-6, (key, tri.index, 'zero area')
        for vi in tri.vertices:
            indices.append(ids.setdefault((vi, tri.material_index), len(ids)))
    assert len(ids) < 65536
    summary[name] = [len(block),len(ids),len(indices)]
    for vi, code in ids:
        v = geo.vertices[vi]
        assert v.normal.length > .95, (key, vi)
        block.extend(struct.pack('<3h3bB', *(round(x*16) for x in v.co), *(round(n*127) for n in v.normal), code))
    block.extend(struct.pack('<%dH'%len(indices), *indices))
    obj = bpy.data.objects.new(key, geo)
    bpy.context.collection.objects.link(obj)
    obj.rotation_euler.x = math.pi/2
    obj.scale = (.001,)*3
    x,y,z = poses[number]
    obj.location = (x*.001,-z*.001,y*.001)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(dest/'esquina.blend'), compress=True)
header = json.dumps(dict(mesh=summary, tints=colors)).encode()
header += b' ' * (-len(header) % 4)
(dest/'esquina.bin').write_bytes(struct.pack('<I',len(header))+header+block)
