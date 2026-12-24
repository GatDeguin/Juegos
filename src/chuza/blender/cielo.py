from sedes import *
import cv2
P='/home/claude/work/pack/'
reset(); 
import lib
salina(pins=False,posts=False); sc=bpy.context.scene
for o in list(sc.objects):
    if not o.name.startswith('cerro'): bpy.data.objects.remove(o)
c=bpy.data.cameras.new('p'); c.type='PANO'
try: c.panorama_type='EQUIRECTANGULAR'
except Exception: c.cycles.panorama_type='EQUIRECTANGULAR'
c.clip_end=9999; o=bpy.data.objects.new('p',c); o.location=(0,0,1.5); o.rotation_euler=(math.pi/2,0,0); sc.collection.objects.link(o); sc.camera=o
sc.render.engine='CYCLES'; sc.cycles.samples=6; sc.cycles.use_denoising=False; sc.render.resolution_x=4096; sc.render.resolution_y=2048; sc.view_settings.view_transform='Raw'; sc.render.image_settings.file_format='OPEN_EXR'; sc.render.filepath=O+'cielo.exr'; bpy.ops.render.render(write_still=True)
im=bpy.data.images.load(O+'cielo.exr'); a=np.empty(4096*2048*4,'f'); im.pixels.foreach_get(a); a=a.reshape(2048,4096,4)[::-1,:,:3][:1064]
print(a.max(),a.mean()); e=np.sqrt(np.clip(a/2,0,1)); e=cv2.resize(e,(4096,1064)); cv2.imwrite(P+'salina-cielo.webp',(e[...,::-1]*255+np.random.rand(*e.shape)).clip(0,255).astype('uint8'),[cv2.IMWRITE_WEBP_QUALITY,86])
