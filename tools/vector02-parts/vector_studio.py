"""Escena editable de Vector, sin planos de imagen. VZ_STUDIO apunta al archivo .blend.
tools/bl.py --extra vector_studio.py -- --views none --parts 25,26
"""
import bpy
import os
import math
import random
import bmesh
import runpy
import kit
from pathlib import Path
from mathutils import Vector,Matrix

folder=Path(__file__).resolve().parent
dest=Path(os.environ["VZ_STUDIO"])
assert dest.suffix==".blend" and not dest.exists(), dest
scene=bpy.context.scene
h=runpy.run_path(str(folder/"hero.py"))
camera,suit,neck,axes=[h[k] for k in ("camera","suit","neck","axes")]
for stage in ("trim","patina"):
    runpy.run_path(str(folder/(stage+".py")))["build_"+stage](camera,suit,neck,axes)
collection=scene.collection
def group(name):
    obj=bpy.data.objects.new(name,None)
    collection.objects.link(obj)
    obj.empty_display_size=.05
    return obj

body=group("Vector")
joint=group("Cuello")
joint.parent=body
body.matrix_basis=axes.inverted()@suit@axes
joint.matrix_basis=axes.inverted()@neck@axes
for prefix in ("vhelm","vface","vhinge","vnick","vchest","vscarf","vrivet","vwear"):
    obj=bpy.data.objects[prefix+"_assembly"]
    obj.parent=body if prefix in ("vchest","vscarf","vrivet","vwear") else joint
    obj.matrix_parent_inverse=Matrix.Identity(4)
    obj.matrix_basis=Matrix.Identity(4)
    obj.select_set(False)
for m in bpy.data.materials:
    props=kit.LIBRARY.get(m.name.removeprefix("kit_"))
    if not props:continue
    m.diffuse_color=kit.srgb(props["base"])
    m.roughness=props.get("rough",.5)
    m.metallic=props.get("metallic",.65)
    bsdf=next(n for n in m.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
    if m.name in ("kit_vermilion","kit_garnet"):
        bsdf.inputs["Sheen Weight"].default_value=.35
        bsdf.inputs["Sheen Tint"].default_value=kit.srgb("#ff453d")
        bsdf.inputs["Sheen Roughness"].default_value=.54
    if m.name in ("kit_pearl","kit_carmine","kit_lens"):
        bsdf.inputs["Coat Weight"].default_value=.38
        bsdf.inputs["Coat Roughness"].default_value=.156
    if m.name=="kit_red":
        bsdf.inputs["Emission Color"].default_value=(1,.002,.001,1)
        bsdf.inputs["Emission Strength"].default_value=1.28
    if m.name=="kit_complexion":
        bsdf.inputs["Subsurface Weight"].default_value=.13
        bsdf.inputs["Subsurface Scale"].default_value=.002

# Perlas de agua sobre la geometría real, con la normal de la placa.
# Se pueden ocultar independientemente del casco y la armadura.
from mathutils.bvhtree import BVHTree
water=bpy.data.materials.new("Agua")
_,drop,_=kit._bsdf(water)
drop.inputs["Base Color"].default_value=(.7,.82,.94,1)
drop.inputs["Transmission Weight"].default_value=.96
drop.inputs["Roughness"].default_value=.062
drop.inputs["IOR"].default_value=1.333
water.diffuse_color=(.16,.32,.46,1)
rng=random.Random(3329)
for part,count in (("vhelm",79),("vchest",94)):
    source=bpy.data.objects[part+"_assembly"]
    tree=BVHTree.FromPolygons([v.co for v in source.data.vertices],
        [p.vertices[:] for p in source.data.polygons],all_triangles=True)
    bm=bmesh.new()
    for i in range(count):
        heading=Vector((rng.uniform(.4,1.3),rng.uniform(-.85,.77),rng.uniform(.25,1.4))).normalized()
        pos,n,face,_=tree.ray_cast(heading,-heading)
        if pos is None or n.z<-.12:continue
        r=.00039+.00116*rng.random()**2
        m=Matrix.Translation(pos+n*r*.09)@n.to_track_quat("Z","Y").to_matrix().to_4x4()
        m=m@Matrix.Diagonal((1,rng.uniform(1,1.63),.67,1))
        bmesh.ops.create_icosphere(bm,subdivisions=1,radius=r,matrix=m)
    mesh=bpy.data.meshes.new("Agua "+part)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(water)
    for f in mesh.polygons:f.use_smooth=True
    rain=bpy.data.objects.new("Rocío "+part,mesh)
    collection.objects.link(rain)
    rain.parent=source

# Tres modos de deformación de la tela, con desfase progresivo hacia el extremo libre.
cloth=bpy.data.objects["vscarf_assembly"]
cloth.shape_key_add(name="Reposo")
soft=cloth.modifiers.new("Bordes de tela","SUBSURF")
soft.levels=1
soft.render_levels=1
for i in range(3):
    key=cloth.shape_key_add(name=("Ráfaga","Retorno","Aleteo")[i])
    key.slider_min=-1
    for v in key.data:
        x,y,z=v.co
        d=max(0,min(1,(y-.102)/.32))
        f=(i+1)*d*3.75+i+z*7
        v.co+=Vector((.018*math.sin(f),.006*math.sin(f+.6),.024*math.cos(f)))*d/(1+.6*i)
    for frame in range(1,146,4):
        key.value=math.sin((frame-1)*math.tau*(i+2)/144+i)
        key.keyframe_insert(data_path="value",frame=frame)
for obj,amount in ((body,.117),(joint,.072)):
    rot=obj.rotation_euler.copy()
    for frame in range(1,146,6):
        t=(frame-1)*math.tau/144
        obj.rotation_euler.z=rot.z+amount*math.sin(t)
        obj.rotation_euler.x=rot.x+amount*.15*math.sin(t*2)
        obj.keyframe_insert(data_path="rotation_euler",frame=frame)
scene.frame_start=1
scene.frame_end=144
scene.render.fps=30
scene.frame_set(1)
# Tres luces de estudio y dos cámaras reales. La segunda muestra los espesores.
target=Vector((.244,0,-.014))
for name,pos,color,power,size in [
    ("Principal",(-.32,-.69,.78),(1,.79,.7),9,.52),
    ("Contraluz",(-.31,.44,.42),(.11,.58,1),24,.33),
    ("Rebote",(.87,-.12,.2),(1,.069,.057),7,.23)]:
    data=bpy.data.lights.new(name,"AREA")
    data.energy=power;data.color=color;data.size=size
    lamp=bpy.data.objects.new(name,data);collection.objects.link(lamp)
    lamp.location=pos
    lamp.rotation_euler=(target-lamp.location).to_track_quat("-Z","Y").to_euler()
    lamp.hide_set(True)
for name,angle in [("Perfil",0),("Tres cuartos",-.68)]:
    lens=bpy.data.cameras.new(name)
    lens.type="ORTHO";lens.ortho_scale=.625
    cam=bpy.data.objects.new(name,lens);collection.objects.link(cam)
    cam.location=target+Vector((1.6*math.sin(angle),-1.6*math.cos(angle),-.021))
    cam.rotation_euler=(target-cam.location).to_track_quat("-Z","Y").to_euler()
    cam.hide_set(True)
    if not angle:scene.camera=cam
scene.render.resolution_x=scene.render.resolution_y=1024
scene.render.resolution_percentage=100
scene.render.film_transparent=False
scene.render.filepath="//Vector"
scene.render.engine="CYCLES"
scene.cycles.samples=48
scene.cycles.use_denoising=True
scene.world=bpy.data.worlds.new("Noche")
scene.world.color=(.018,.039,.087)
scene.world.use_nodes=True
sky=scene.world.node_tree.nodes.get("Background")
sky.inputs["Color"].default_value=(.022,.054,.117,1)
sky.inputs["Strength"].default_value=.52
scene.view_settings.view_transform="AgX"
bpy.context.view_layer.update()
scene.view_settings.look="AgX - Medium High Contrast"
for area in bpy.context.screen.areas:
    if area.type=="VIEW_3D":
        space=area.spaces.active
        space.overlay.show_overlays=False
        space.shading.color_type="MATERIAL"
        space.shading.show_cavity=True
        space.shading.cavity_type="BOTH"
        space.region_3d.view_location=target
        space.region_3d.view_distance=.7
        space.region_3d.view_rotation=scene.camera.matrix_world.to_quaternion()
        space.region_3d.view_perspective="CAMERA"
bpy.context.view_layer.objects.active=body
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True,check_existing=False)
if os.environ.get("VZ_STILL"):
    scene.render.filepath=os.environ["VZ_STILL"]
    scene.render.image_settings.file_format='PNG'
    scene.cycles.samples=10
    scene.cycles.max_bounces=3
    scene.render.resolution_percentage=84
    bpy.ops.render.render(write_still=True)
