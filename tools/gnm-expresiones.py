"""GNM Head v4, google/gnm-v4. Procesar una vez con NumPy o con Blender.
python tools/gnm-expresiones.py directorio-con-npz
blender -b --factory-startup -P tools/gnm-expresiones.py -- directorio-con-npz archivo.blend
"""
import base64
import hashlib
from pathlib import Path
import sys
import numpy as np

args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:]
path = Path(args[0]) / 'gnm_openxr_head.npz'
if hashlib.sha256(path.read_bytes()).hexdigest() != '92b12b276fa9612c529ff58ff68847691ba31ec3551f498f8f7e32a5dc544229':
    raise ValueError('Se requiere el modelo oficial google/gnm-v4, v4_0/gnm_openxr_head.npz')
raw = np.load(path, allow_pickle=False)
v = raw['template_vertex_positions']
basis = raw['expression_basis']
names = list(raw['expression_names'])
deltas = dict(zip(names, basis))
def pair(prefix):
    return deltas[prefix + '_l'] + deltas[prefix + '_r']

# Movimientos relativos en metros. Sin lengua, órbitas ni geometría dental
# en el mapa que se aplica a la piel de los personajes.
moves = {
    'blink': pair('eyes_closed'),
    'breath': .46*deltas['jaw_drop'] + .14*pair('lower_lip_depressor'),
    'focus': .78*pair('brow_lowerer') + .32*pair('lid_tightener') + .26*pair('lip_pressor'),
    'strain': .54*pair('cheek_raiser') + .56*pair('nose_wrinkler') + .34*pair('upper_lip_raiser') + .26*pair('inner_brow_raiser'),
    'smile': .72*pair('lip_corner_puller') + .42*pair('cheek_raiser'),
}
center = raw['template_joint_positions'][2:4].mean(0)
skin = raw['vertex_groups'][list(raw['vertex_group_names']).index('skin_exterior')] > .5
mask = skin & (v[:,2] > .061) & (v[:,1] > .173)
xy = (v[mask,:2] - center[:2]) * 1000.
field = np.stack(list(moves.values()),axis=1)[mask]
# Proyectar sobre un atlas frontal en reposo. Ponderar los vecinos evita
# saltos al pasar de un vértice del modelo fuente al siguiente.
rows = []
for y in np.linspace(-126.,66.,65):
    x = np.linspace(-78.,78.,53)
    dist = (xy[:,0][None,:] - x[:,None])**2 + (xy[:,1][None,:]-y)**2
    ids = np.argpartition(dist, 6, axis=1)[:,:6]
    weights = (1.35 + np.take_along_axis(dist, ids, axis=1))**-1.54
    weights /= weights.sum(axis=1)[:,None]
    rows.append(np.einsum('nk,nkcd->ncd', weights, field[ids]))
grid = np.stack(rows)
assert grid.shape == (65,53,5,3) and np.isfinite(grid).all()
limits = np.max(np.abs(grid),axis=(0,1,3))
bits = np.rint(grid*127/limits[None,None,:,None]).astype(np.int8)
encoded = base64.b64encode(bits.tobytes()).decode('ascii')
source = Path(__file__).resolve().parents[1] / 'src' / 'gnm'
source.mkdir(exist_ok=True)
(source / 'campo.js').write_text(
    '// Google GNM OpenXR Head 4.0, Apache-2.0. Derivado con tools/gnm-expresiones.py.\n'
    + 'export const gnmScale=' + repr((limits/127).tolist()) + '\n'
    + "export const gnmField='" + encoded + "'\n", encoding='utf-8')
print('Expresiones', list(moves), 'máximos en mm', limits*1000)
if len(args)>1:
    import bpy
    # Solo se usa el proceso de trabajo con inicio limpio, nunca la escena abierta.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mesh = bpy.data.meshes.new('GNM Head 4.0')
    def coords(x):
        return np.column_stack((x[:,0],-x[:,2],x[:,1])).astype('f')
    mesh.from_pydata(coords(v).tolist(), [], raw['triangles'].tolist())
    mesh.update()
    mesh.polygons.foreach_set('use_smooth', np.ones(len(mesh.polygons),dtype=bool))
    layer = mesh.uv_layers.new(name='GNM')
    layer.data.foreach_set('uv', raw['triangle_uvs'].astype('f').ravel())
    obj = bpy.data.objects.new('GNM Head · OpenXR',mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    obj.shape_key_add(name='Base')
    for name, delta in [*moves.items(),*deltas.items()]:
        key=obj.shape_key_add(name=str(name),from_mix=False)
        key.data.foreach_set('co',coords(v+delta).ravel())
        key.value=0.
    obj.active_shape_key_index=1
    bpy.context.view_layer.update()
    assert not any(k.value for k in mesh.shape_keys.key_blocks[1:])
    bpy.context.preferences.filepaths.save_version=0
    obj['fuente']='https://huggingface.co/google/gnm-v4/tree/main/v4_0'
    obj['licencia']='Apache-2.0 · Google · GNM Head OpenXR v4.0. Se agregaron cinco expresiones.'
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_distance=.63
            area.spaces.active.region_3d.view_location=(0,0,.26)
            area.spaces.active.region_3d.view_rotation=(.70710678,.70710678,0,0)
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(args[1]).resolve()), compress=True)
