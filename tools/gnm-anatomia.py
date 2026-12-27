"""Conversión sin conexión de Google GNM OpenXR v4.0 para los avatares del arcade.

blender -b --factory-startup --python-exit-code 1 -P tools/gnm-anatomia.py -- CARPETA_NPZ
Se usa el BVH de Blender para hornear la oclusión. No requiere una escena abierta.
"""
from pathlib import Path
from hashlib import sha256
from math import cos, sin, sqrt, pi
import base64
import json
import sys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

source = Path(sys.argv[sys.argv.index('--')+1]) / 'gnm_openxr_head.npz'
if sha256(source.read_bytes()).hexdigest() != '92b12b276fa9612c529ff58ff68847691ba31ec3551f498f8f7e32a5dc544229':
    raise ValueError('Se requiere el modelo oficial google/gnm-v4, v4_0/gnm_openxr_head.npz')
data = np.load(source, allow_pickle=False)
base = data['template_vertex_positions']
triangles = data['triangles']
group = dict(zip(data['vertex_group_names'], data['vertex_groups'] > .5))
expression = dict(zip(data['expression_names'], data['expression_basis']))
def pair(name):
    return expression[name+'_l'] + expression[name+'_r']

# El cuello termina dentro del cuello de la prenda. Se conserva el cierre
# completo de los labios, la dentadura, la lengua y el exterior de los ojos.
keep = ((group['skin'] & (base[:, 1] > .115)) | group['eye_exteriors'] |
        group['upper_teeth_and_gums'] | group['lower_teeth_and_gums'] | group['tongue'])
sel = keep[triangles].all(axis=1)
remap = np.full(len(base), -1, dtype=np.int32)
remap[keep] = np.arange(keep.sum())
idx = remap[triangles[sel]]
vertices = base[keep].copy()
assert idx.min() == 0 and idx.max() == len(vertices) - 1
interior = group['tongue'] | group['gums'] | group['teeth']
materials = np.where(group['eye_exteriors'], 1, np.where(interior, 2, 0))[keep]
assert (np.ptp(materials[idx], axis=1) == 0).all()
flags = sum(group[name].astype(np.uint8) << i for i, name in enumerate(
    ['upper_lip', 'lower_lip', 'ears', 'eye_exteriors', 'teeth', 'gums', 'tongue', 'skin_exterior']))[keep]

# Integrar direcciones sobre un hemisferio con distribución cosenoidal.
# La proyección ortográfica de la superficie conserva oclusión bajo el arco
# superciliar, el borde del labio y la nariz, y en el pliegue de las orejas.
bvh = BVHTree.FromPolygons(vertices.tolist(), idx.tolist(), all_triangles=True)
a,b,c = vertices[idx].transpose(1,0,2)
normals = np.zeros_like(vertices)
for ids in idx.T:
    np.add.at(normals, ids, np.cross(b-a, c-a))
length = np.linalg.norm(normals, axis=1, keepdims=True)
normals /= np.maximum(1.e-12, length)
n = 96
rays = []
for k in range(n):
    r = sqrt((k+.5)/n)
    a = pi * (3.-sqrt(5.))*k
    rays.append(Vector((r*cos(a),r*sin(a),sqrt(1.-r*r))))
ao = np.zeros(len(vertices), np.float32)
up = Vector((0,0,1))
for i,(p,normal) in enumerate(zip(vertices,normals)):
    if length[i,0] < 1e-12:
        continue
    axis = Vector(normal)
    q = up.rotation_difference(axis)
    origin = Vector(p)+axis*.00016
    acc = 0.
    for ray in rays:
        _,_,_,d = bvh.ray_cast(origin, q @ ray, .038)
        if d is not None:
            acc += 1. - (d/.038)**1.4
    ao[i] = acc/n

def encode(array):
    return base64.b64encode(array.tobytes()).decode('ascii')
def pack(values):
    # Escalas locales por eje y bloques ralos. El parpadeo se concentra en
    # la órbita. No almacenar matrices de ceros para el resto del cráneo.
    axes = np.maximum(np.abs(values).max(axis=0), 1.e-10)/127
    x = np.rint(values/axes).astype('i1')
    alive = np.any(x != 0,axis=1)
    return [axes.tolist(), encode(np.flatnonzero(alive).astype('<u2')), encode(x[alive])]
def encode_v(values):
    return encode(np.rint(values * 64000.).astype('<i2'))

motions = [
    pair('eyes_closed'),
    .53*expression['jaw_drop'] + .16*pair('lower_lip_depressor'),
    .79*pair('brow_lowerer') + .37*pair('lid_tightener') + .22*pair('lip_pressor'),
    .66*pair('lip_corner_puller') + .44*pair('cheek_raiser'),
    .43*pair('cheek_raiser') + .54*pair('nose_wrinkler') + .43*pair('upper_lip_raiser') + .31*pair('inner_brow_raiser'),
]
# Los primeros diez modos de identidad afectan tanto al cráneo como a los ojos.
# Trasladar el punto de anclaje ocular con la misma combinación que los vértices.
identities = data['vertex_identity_basis'][:10,keep]
pivots = np.concatenate((data['template_joint_positions'][None,2:4],
                          data['joint_identity_basis'][:10,2:4]))
packed = dict(p=encode_v(vertices), pivots=pivots.round(7).tolist(), flags=encode(flags),
              shade=encode(np.rint(ao*255).astype('u1')),
              tri=[encode(idx[materials[idx[:,0]] == i].astype('<u2')) for i in range(3)],
              morph=[pack(d[keep]) for d in motions], shape=[pack(x) for x in identities])
out = Path(__file__).resolve().parents[1] / 'src' / 'gnm' / 'anatomia.js'
out.write_text('// Google GNM OpenXR Head 4.0, Apache-2.0. Derivado con tools/gnm-anatomia.py.\n' +
               'export default '+json.dumps(packed,separators=(',',':'))+'\n', encoding='utf-8')
print(out, out.stat().st_size, 'bytes', len(vertices), 'vértices', len(idx), 'caras', 'AO', round(float(ao.mean()),3))
