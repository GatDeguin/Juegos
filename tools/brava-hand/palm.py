"""Build the BRAVA palm with Blender 5.3 and its bundled NumPy.

Run from the repository root with an output directory after the separator.

    blender -b --factory-startup --python-exit-code 1 -P tools/brava-hand/palm.py -- build/hand --blend

The script reads parts.json next to this file and writes palm.json in the
chosen directory. Add --blend for an editable mesh with named vertex groups.
"""
import argparse
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np


def ease(a, b, x):
    t = np.clip((x-a)/(b-a), 0., 1.)
    return t*t*(3-2*t)


def bell(x):
    return np.exp(-x*x)


def merge(a, b, width):
    return np.minimum(a, b) - .25/width * np.maximum(width - np.abs(a-b), 0.)**2


def volume(p, k, w, x, y, z):
    """Distances and coordinates here in mm. Round the loft ends beneath cuff and fingers."""
    rx, ry, rz = 1000*np.array(p['rows_xradius_ydepth_z'][::-1]).T
    zx = z - 1000*p['outer_z_shift'] * np.minimum(1., (x/rx.max())**2) * ease(0, -40, z)
    a = np.interp(zx, rz, rx)
    b = np.interp(zx, rz, ry)
    u = x/a
    arch = -1000*p['arch'] * np.minimum(1, u*u) * ease(52, 3, z) * ease(-46, -16, z)
    # Extensors converge at the wrist. Leave shallow valleys between the rays.
    ridges = 0.
    for cx, cz in zip(k['mcp_x'], k['mcp_z']):
        t = ease(1000*cz, 51, z)
        ridges += bell((x - 1000*cx*(1-.49*t) - 2*t) / (5.0-1.4*t)) * bell((z+19)/34)
    depth = b + 1000*p['dorsal_tendon_relief']*ridges*ease(-1, 6, y)
    n = 2.45 + .46*ease(37, -29, z)
    field = b * ((np.abs(u)**n + (np.abs(y-arch)/depth)**n)**(1/n) - 1)
    field = np.maximum(field, np.maximum(zx-rz[-1], rz[0]-zx))

    def ellipsoid(center, radii):
        return min(radii)*(np.sqrt(sum(((v-c)/r)**2 for v,c,r in zip((x,y,z),center,radii)))-1.)

    for name in ('thenar', 'hypothenar'):
        c = 1000*np.array(p[name+'_center'])
        r = 1000*np.array(p[name+'_radii'])
        field = merge(field, ellipsoid(c, r), 9)
    for cx, cz in zip(k['mcp_x'], k['mcp_z']):
        center = 1000*np.array((cx, k['dorsal_center_y'], cz))
        radii = 1000*np.array((k['radius_x'], k['relief_radius_y'], k['radius_z']))
        field = merge(field, ellipsoid(center, radii), 5)
    for cx, tip in zip(w['x'], w['end_z']):
        lo, hi = 1000*tip, 1000*w['start_z']
        t = ease(hi, lo, z)
        qx = (x-1000*cx)/(1000*w['radius_x']*(1-.18*t))
        qy = (y+3*t)/(1000*w['depth_y']*(1-.28*t))
        qz = (z-(hi+lo)*.5)/((hi-lo)*.5)
        field = merge(field, 1000*w['depth_y']*(np.sqrt(qx*qx+qy*qy+qz*qz)-1), 5.3)
    return field


def extract(field, origin, pitch):
    """Surface nets: position a quad junction at the mean of its edge crossings."""
    shape = np.array(field.shape)
    totals = np.zeros((*shape,4))
    faces = []
    for axis in range(3):
        d, u, v = np.roll(np.eye(3,dtype=int), -axis, axis=0)
        a = np.array(np.nonzero(np.diff(field < 0, axis=axis))).T
        b = a+d
        fa, fb = field[tuple(a.T)], field[tuple(b.T)]
        points = a + (fa/(fa-fb))[:,None]*d
        ring = np.stack([a,a-u,a-u-v,a-v], axis=1)
        for corner in ring.transpose(1,0,2):
            totals[tuple(corner.T)] += np.column_stack([points,np.ones(len(a))])
        faces.append(ring)
    used = totals[...,3]>0
    ids = np.full(shape,-1)
    ids[used] = np.arange(used.sum())
    sums = totals[used]
    xyz = origin + pitch * sums[:,:3]/sums[:,3:]
    loops = ids[tuple(np.concatenate(faces).transpose(2,0,1))]
    return xyz.tolist(), loops.tolist()


def simplify(obj):
    bpy.context.view_layer.objects.active = obj
    for kind, options in (
            ('SMOOTH', dict(factor=.82, iterations=4)),
            ('DECIMATE', dict(ratio=3700/len(obj.data.vertices), use_collapse_triangulate=True)),
            ('SMOOTH', dict(factor=.37, iterations=2))):
        mod = obj.modifiers.new(kind, kind)
        for key, value in options.items():
            setattr(mod,key,value)
        bpy.ops.object.modifier_apply(modifier=mod.name)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    assert all(e.is_manifold and e.is_contiguous for e in bm.edges)
    assert bm.calc_volume(signed=True)>0 and len(bm.faces)==2*len(bm.verts)-4
    for e in bm.edges:
        e.smooth = True
    bm.to_mesh(obj.data)
    bm.free()


def skin(points, k, w):
    x,y,z = points.T
    volar = ease(0,-8,y)
    dorsal = ease(0,8,y)
    # The transverse and thenar creases taper into the softer parts of the palm.
    fold = bell((z+20-.14*x-.005*x*x)/2.3)*bell((x-8)/30)
    fold += .7*bell((z+6+.27*x)/2.2)*bell((x+9)/28)
    fold += .82*bell((x+4+.011*(z-7)**2)/2.6)*bell((z-9)/23)
    fold *= volar
    y += .94*fold
    warmth = volar*(.15+.19*bell((x+24)/17)+.28*fold)
    tone = .993+.026*dorsal-.14*fold+.027*volar
    mcp = np.zeros((len(x),4))
    cx, cz = 1000*np.array(k['mcp_x']), 1000*np.array(k['mcp_z'])
    for i in range(4):
        joint = bell((x-cx[i])/9.3)*bell((z-cz[i])/12.)
        warmth += .47*joint
        tone += .056*dorsal*joint
        mcp[:,i] = .34*ease(cz[i]+13,cz[i]-7,z)*bell((x-cx[i])/10)
    for i, (xc, tip) in enumerate(zip(w['x'],w['end_z'])):
        u = np.clip((x-cx[i])/(cx[i+1]-cx[i]),0,1)
        t = ease(1000*w['start_z'],1000*tip,z)
        a = ease(1000*w['radius_x'],4,np.abs(x-1000*xc))
        warmth += .32*a*t
        tone -= .068*a*t
        for j, part in ((i,1-u),(i+1,u)):
            mcp[:,j] = (1-a)*mcp[:,j] + a*.92*t*part
    thumb = .39*bell((x+39)/15)*bell((z-12)/22)*ease(15,-6,y)
    # Quantise first, then assign the exact remainder to the wrist.
    thumb *= ease(-17,-5,z)
    other = np.rint(1e5*np.column_stack([mcp,thumb])).astype(int)
    other[other<100] = 0
    weights = np.column_stack([100000-other.sum(axis=1), other])/1e5
    assert weights.min() >= 0 and np.count_nonzero(weights,axis=1).max()<=4
    return np.column_stack([np.round(points/1000,6), np.round(np.clip(tone,.8,1.12),4),
                            np.round(np.clip(warmth,0,.9),4), weights])


def create_mesh(verts, faces):
    """Keep surface-net ordering through BMesh cleanup and normal calculation."""
    bm = bmesh.new()
    try:
        vertices = [bm.verts.new(v) for v in verts]
        for face in faces:
            bm.faces.new([vertices[i] for i in face])
        mesh = bpy.data.meshes.new('BRAVA palm')
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(mesh)
    finally:
        bm.free()
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    mesh.set_sharp_from_angle(angle=math.radians(35))
    obj = bpy.data.objects.new(mesh.name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def build(spec, output):
    items = {part['id']:part for part in spec['items']}
    k, w = items['knuckles'], items['webs']
    origin = np.array(spec['envelope']['min'])*1000-3
    end = np.array(spec['envelope']['max'])*1000+3
    pitch = .89
    grid = np.meshgrid(*(np.arange(a,b,pitch) for a,b in zip(origin,end)), indexing='ij',sparse=True)
    verts, faces = extract(volume(items['palm'], k, w, *grid), origin,pitch)
    obj = create_mesh(verts, faces)
    mat = bpy.data.materials.new('Wet skin')
    tree = mat.node_tree
    bsdf = next(node for node in tree.nodes if node.type == 'BSDF_PRINCIPLED')
    color = tree.nodes.new("ShaderNodeVertexColor")
    color.layer_name = 'Skin'
    tree.links.new(color.outputs['Color'],bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = .42
    obj.data.materials.append(mat)
    simplify(obj)
    mesh = obj.data
    data = skin(np.array([v.co[:] for v in mesh.vertices]),k,w)
    assert len(data)<=3800
    for v, row in zip(mesh.vertices,data):
        v.co = row[:3]
    for j,name in enumerate(('wrist','mcp-0','mcp-1','mcp-2','mcp-3','opposition')):
        group = obj.vertex_groups.new(name=name)
        for i,weight in enumerate(data[:,j+5]):
            if weight:
                group.add([i],float(weight),'REPLACE')
    colors = mesh.color_attributes.new('Skin','FLOAT_COLOR','POINT')
    # Convert the game's sRGB skin swatch to linear RGB.
    base = ((np.array([0xb5, 0x6b, 0x47])/255 + .055)/1.055)**2.4
    for attr, (_,_,_,tone,warm,*_) in zip(colors.data,data):
        attr.color = (*base*tone*np.array([1+.16*warm,1-.16*warm,1-.10*warm]),1.)
    mesh.update()
    dst = output / 'palm.json'
    dst.write_text(json.dumps(dict(vertices=data.tolist(),faces=[list(p.vertices) for p in mesh.polygons]),
                              separators=(',',':'),allow_nan=False),encoding='utf8')
    print('[part] palm vertices',len(data),'triangles',len(mesh.polygons),'bytes',dst.stat().st_size)


def main():
    parser = argparse.ArgumentParser(description='Generate the BRAVA palm in hand coordinates.')
    parser.add_argument('output', type=Path, help='Directory for palm.json')
    parser.add_argument('--blend', action='store_true', help='Also save palm.blend')
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    if not bpy.app.background:
        parser.error('Run Blender in background mode with -b.')
    parts = json.loads(Path(__file__).with_name('parts.json').read_text(encoding='utf8'))
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build(parts['parts']['10_palm'], output)
    if args.blend:
        bpy.ops.wm.save_as_mainfile(filepath=str(output / 'palm.blend'))


if __name__ == '__main__':
    main()
