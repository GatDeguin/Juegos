"""BRAVA | blender -b --factory-startup -P 10_traction.py -- out --blend

Read parts.json beside this script or in the enclosing project. Mesh positions
are in deck coordinates (Y up) in both the Blender file and the web export.
"""
import argparse
import json
import math
from pathlib import Path
import sys

import bpy


def resin(x, z):
    u = (1 - z) / 2.18
    r = 0.292 * math.sin((0.13 + 0.87 * u) * math.pi) ** 0.64
    return 0.043 * math.sqrt(1 - (x / r) ** 2) + 0.148 * u**6 + 0.044 * (1 - u)**4


def ease(a, b, z):
    t = min(1, max(0, (z - a) / (b - a)))
    return t * t * (3 - 2 * t)


def rows(p):
    profile = p['width_profile_z_halfwidth']
    start, end = profile[0][0], profile[-1][0]
    stops = sorted({z for z, _ in profile} | {
        start + p['bevel_width'], end - p['bevel_width'],
        p['kick_start'], p['kick_ramp_end'], p['kick_slope_end']})
    result = [start]
    for a, b in zip(stops, stops[1:]):
        # Add resolution at the front flare and both changes in kick slope.
        step = 0.020
        if a < profile[1][0] or a >= p['kick_start']:
            step = 0.007
        if a >= p['kick_ramp_end']:
            step = 0.0035
        n = math.ceil((b - a) / step)
        result.extend(a + (b - a) * i / n for i in range(1, n))
        result.append(b)
    assert len(result) >= p['minimum_long_samples']
    return result


def panel(p, left, right):
    profile = p['width_profile_z_halfwidth']
    zs = rows(p)
    nx = 17 if left < 0 < right else 10
    assert nx >= p['minimum_cross_samples_per_panel']
    top, base, faces = [], [], []
    for j, z in enumerate(zs):
        for (a, wa), (b, wb) in zip(profile, profile[1:]):
            if a <= z <= b:
                w = wa + (wb - wa) * (z - a) / (b - a)
                break
        kick = p['kick_height'] * ease(p['kick_start'], p['kick_ramp_end'], z)
        kick += (p['kick_end_height'] - p['kick_height']) * ease(
            p['kick_ramp_end'], p['kick_slope_end'], z)
        lo, hi = left * w, right * w
        inset = p['bevel_width']
        xs = [lo] + [lo + inset + (hi - lo - 2 * inset) * i / (nx - 3)
                     for i in range(nx - 2)] + [hi]
        for i, x in enumerate(xs):
            edge = i in (0, nx - 1) or j in (0, len(zs) - 1)
            arch = p['arch_height'] * max(0, 1 - (x / p['arch_halfwidth'])**2)**2
            y = resin(x, z)
            h = y + p['thickness'] + arch + kick - (p['bevel_depth'] if edge else 0)
            top.append((x, h, z, 0.5 if edge else 1))
            base.append((x, y - p['adhesive_overlap'], z, 0.5))

    # Upper faces wind toward +Y. Choose the shorter transverse diagonal
    # on flared rows, then reverse the same triangles on the adhesive side.
    offset = len(top)
    for j in range(len(zs) - 1):
        for i in range(nx - 1):
            a = j * nx + i
            b, c, d = a + nx, a + nx + 1, a + 1
            if abs(top[a][0] - top[c][0]) > abs(top[b][0] - top[d][0]):
                a, b, c, d = b, c, d, a
            faces.extend(((a, b, c), (a, c, d)))
    faces += [(c + offset, b + offset, a + offset) for a, b, c in faces]
    rim = (list(range(0, offset, nx)) + list(range(offset - nx + 1, offset))
           + list(range(offset - nx - 1, 0, -nx)) + list(range(nx - 2, 0, -1)))
    for a, b in zip(rim, rim[1:] + rim[:1]):
        faces.extend(((b, a, a + offset), (b, a + offset, b + offset)))
    verts = [(round(x, 6), round(y, 6), round(z, 6), shade) for x, y, z, shade in top + base]
    assert len(faces) == 2 * len(verts) - 4
    return verts, faces


def create(spec, collection):
    p = spec['parts']['10_traction']['items'][0]
    mat = bpy.data.materials.new('Graphite EVA')
    mat.use_nodes = True
    mat.diffuse_color = (0.044, 0.047, 0.052, 1)
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = mat.diffuse_color
    bsdf.inputs['Roughness'].default_value = 0.79
    objects, vertices, faces = [], [], []
    for k, interval in enumerate(p['normalized_x_intervals']):
        v, f = panel(p, *interval)
        mesh = bpy.data.meshes.new('EVA.%02d' % (k + 1))
        mesh.from_pydata([row[:3] for row in v], [], f)
        mesh.update()
        if mesh.validate():
            raise ValueError('Invalid panel mesh')
        attr = mesh.attributes.new('shade', 'FLOAT', 'POINT')
        attr.data.foreach_set('value', [row[3] for row in v])
        mesh.materials.append(mat)
        obj = bpy.data.objects.new(mesh.name, mesh)
        collection.objects.link(obj)
        objects.append(obj)
        offset = len(vertices)
        faces.extend([[idx + offset for idx in face] for face in f])
        vertices.extend(v)
    assert len(vertices) <= 4500
    print(f'[report] {len(objects)} panels, {len(rows(p))} rows, '
          f'{len(vertices)} vertices, {len(faces)} triangles')
    return objects, dict(vertices=vertices, faces=faces)


def build(ctx):
    objects, _ = create(ctx.P, ctx.col())
    ctx.kit.adopt(objects)
    ctx.kit.report(ctx.part)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('output_dir', type=Path, nargs='?', default=Path('out'))
    parser.add_argument('--blend', action='store_true')
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    folder = Path(__file__).resolve().parent
    config = folder / 'parts.json'
    if not config.exists():
        config = folder.parent / 'parts.json'
    spec = json.loads(config.read_text(encoding='utf-8-sig'))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    collection = bpy.data.collections.new('10_traction')
    bpy.context.scene.collection.children.link(collection)
    _, data = create(spec, collection)
    out = args.output_dir.resolve()
    out.mkdir(parents=True, exist_ok=True)
    (out / 'traction.json').write_text(json.dumps(data, separators=(',', ':')), encoding='utf-8')
    if args.blend:
        bpy.ops.wm.save_as_mainfile(filepath=str(out / 'traction.blend'))


if __name__ == '__main__':
    main()
