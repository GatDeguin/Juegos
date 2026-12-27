"""Render de control. Abrir el .blend de GNM en segundo plano con
-P tools/gnm-muestra.py -- carpeta-del-modelo carpeta-de-salida
"""
import sys
from pathlib import Path
import bpy
from mathutils import Vector
import numpy as np

src, dest = map(Path, sys.argv[sys.argv.index('--')+1:])
dest.mkdir(exist_ok=True,parents=True)
raw = np.load(src/'gnm_openxr_head.npz',allow_pickle=False)
scene=bpy.context.scene
obj=bpy.context.object
mesh=obj.data
assert mesh.name=='GNM Head 4.0' and len(mesh.vertices)==len(raw['template_vertex_positions'])
def color(name, rgb, rough):
    mat = bpy.data.materials.new(name)
    if mat.node_tree is None: mat.use_nodes=True
    node=mat.node_tree.nodes.get('Principled BSDF')
    node.inputs['Base Color'].default_value=(*rgb,1.)
    node.inputs['Roughness'].default_value=rough
    mesh.materials.append(mat)
color('Arcilla',(.54,.46,.39),.69)
for idx, (group,rgb,rough) in enumerate([
        ('scleras',(.76,.73,.65),.29),('irises',(.051,.122,.133),.23),
        ('pupils',(.004,.008,.01),.12),('teeth',(.81,.76,.68),.34)],1):
    color(group,rgb,rough)
    weights=raw['vertex_groups'][list(raw['vertex_group_names']).index(group)]
    for poly in mesh.polygons:
        if sum(weights[v] for v in poly.vertices)>.99:
            poly.material_index=idx

# Los seis gestos comparten cámara, materiales e iluminación.
# Hornear copias de inspección sin guardar cambios en la fuente de Blender.
# La cubierta transparente del ojo no debe tapar las pupilas en arcilla.
eye=raw['vertex_groups'][list(raw['vertex_group_names']).index('eye_exteriors')]
for p in mesh.polygons:
    if sum(eye[k] for k in p.vertices)>1.5:
        x,y,z=p.center
        r=((abs(x)-.03083)**2+(z-.30316)**2)**.5
        p.material_index=3 if r<.0025 else 2 if r<.0061 else 1
step=.217
keys=mesh.shape_keys.key_blocks
assert not any(k.value for k in keys[1:])
for i in range(6):
    if i: keys[i].value=1
    graph=bpy.context.evaluated_depsgraph_get()
    instance=bpy.data.meshes.new_from_object(obj.evaluated_get(graph))
    indices=np.array([p.material_index for p in mesh.polygons],dtype=np.int32)
    instance.materials.clear()
    for mat in mesh.materials:
        instance.materials.append(mat)
    instance.polygons.foreach_set('material_index',indices)
    assert len(instance.materials)==5
    head=bpy.data.objects.new(keys[i].name,instance)
    scene.collection.objects.link(head)
    head.location.x=(i-2.5)*step
    head.rotation_euler.z=-.11
    if i: keys[i].value=0
obj.hide_render=True
def face(o,t=(0,0,.283)):
    o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
def light(name,position,energy,tint,size):
    data=bpy.data.lights.new(name,'AREA')
    data.energy=energy
    data.shape='RECTANGLE'
    data.size=2.1
    data.size_y=size
    data.color=tint
    lamp=bpy.data.objects.new(name,data)
    scene.collection.objects.link(lamp)
    lamp.location=position
    face(lamp)
light('Principal',(-.63,-.76,1.24),51,(1,.9,.78),.39)
light('Relleno',(.5,-.76,.22),11,(.65,.81,1),.72)
light('Contorno',(.31,.44,.8),44,(.62,.83,1),.28)
data=bpy.data.cameras.new('Frente')
camera=bpy.data.objects.new('Frente',data)
scene.collection.objects.link(camera)
camera.location=(0,-1.4,.285)
face(camera,(0,0,.285))
data.type='ORTHO'
data.ortho_scale=step*6
scene.camera=camera
scene.world=bpy.data.worlds.new('Fondo')
scene.world.color=(.009,.015,.022)
scene.render.engine='CYCLES'
scene.cycles.samples=10
scene.cycles.max_bounces=3
scene.cycles.use_denoising=True
scene.render.threads_mode='FIXED'
scene.render.threads=4
scene.render.resolution_x=2100
scene.render.resolution_y=440
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.filepath=str((dest/'gestos.png').resolve())
bpy.ops.render.render(write_still=True)
