"""Pulso · anatomía de repetición. Blender 5.3, ejecución sin interfaz.

    blender -b --factory-startup --disable-autoexec --python-exit-code 1 \
        --python tools/pulso-rx/anatomia.py -- --atlas /path/isa_BP3D_4.0_obj_99.zip \
        --raw /tmp/pulso.rxa --blend src/props/pulso-rx.blend
    node tools/pulso-rx/empacar.mjs /tmp/pulso.rxa

Source identifiers, license, size limits and rig space are in parts.json.
Meshes and their pivot weights remain editable in the Blender file. The
browser computes the optical section and the time-dependent soft response.
"""
import argparse
import io
import json
import struct
import sys
import zipfile
from math import atan2, cos, isfinite, pi, sin, sqrt
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))
import faz

SPEC = json.loads((HERE / 'parts.json').read_text('utf8'))
NAMES = SPEC['surfaces']
SOFT = {'musculo', 'tendon', 'fascia', 'intercostal'}
TINT = [(.75,.57,.37),(.91,.82,.68),(.58,.64,.56),(.38,.044,.023),(.59,.31,.17),
        (.78,.58,.39),(.69,.51,.34),(.27,.026,.013)]
MM = .001
V = Vector


def smooth(a,b,x):
    t=min(1,max(0,(x-a)/(b-a)))
    return t*t*(3-2*t)


def clamp(x):
    return max(0.,min(1.,x))


def atlas(path):
    if path.is_file():
        return zipfile.ZipFile(path)
    # A sparse download is sufficient. The end record points at the central
    # directory. Python checks each selected entry's CRC on decompression.
    tail=(path/'contents.zipend').read_bytes()
    entry=tail.rfind(b'PK\x05\x06')
    size,offset=struct.unpack_from('<II',tail,entry+12)
    buf=io.BytesIO()
    for f in path.glob('atlas-*.zipcut'):
        buf.seek(int(f.stem.split('-')[1]))
        buf.write(f.read_bytes())
    buf.seek(offset+size-entry)
    buf.write(tail)
    return zipfile.ZipFile(buf)


def register(region,point):
    x,d,h=point
    if region=='head':
        # Eye centre, nose, incisor line and chin landmark registration.
        x,y,z=(x+.88)*1.438,1129+1.9*(h-1422)-.53*max(0,h-1531),-1.51*d-51.5
        # Shorten the vault behind the ear without moving the tooth rows.
        return (x*(1-.035*smooth(1260,1360,y)*(1-smooth(0,117,z))),
                y-12*smooth(1340,1465,y),
                z+22*smooth(1200,1320,y)*(1-smooth(-67,90,z)))
    belt=smooth(1195,1320,h)
    y=706+1.56*(h-1164)
    z=-1.55*d-102+21*smooth(1230,1320,h)
    # Leave a continuous surface over the costal arch at the lower
    # insertion of pectoralis. Remap the cage and its insertions together.
    z-=smooth(95,182,z)*(7.+10.*(1.-smooth(1062,1194,h)))
    return x*(1.41+.31*belt),y,z


def blender(v):
    return (v[0]*MM,-v[2]*MM,v[1]*MM)


def game(v):
    return (v.x/MM,v.z/MM,-v.y/MM)


def obj_data(z,code,region):
    # Numeric data only. No external MTL, textures or scripts are followed.
    blob=z.read('isa_BP3D_4.0_obj_99/FJ'+str(code)+'.obj')
    points,faces=[],[]
    for line in blob.splitlines():
        if line.startswith(b'v '):
            points.append(register(region,tuple(map(float,line.split()[1:4]))))
        elif line.startswith(b'f '):
            faces.append(tuple(int(x.split(b'/')[0])-1 for x in line.split()[1:]))
    assert points and faces and all(0<=j<len(points) for f in faces for j in f)
    # BP3D splits identical positions for hard OBJ normals. Reconnect them
    # inside each structure before collapse, never across adjacent bones.
    unique={}
    index=[unique.setdefault(p,len(unique)) for p in points]
    return list(unique),[tuple(index[j] for j in f) for f in faces]


def velocity_uv(p,kind,label):
    # Fiber directions are different for each sheet of the pectoralis.
    # Anchor the angular coordinate near the insertion on the humerus.
    x,y,z=abs(p[0]),p[1],p[2]
    if label.startswith('pectoral'):
        across=atan2(y-902,370-x+.31*(z-68))
        return clamp((x+10)/364),clamp(.52+.59*across)
    if label.startswith('intercostal'):
        a=atan2(x,z-31)
        direction=1 if label.endswith('externo') else -1
        return clamp((y-410)/720),clamp(.49+.231*(a-1.59)+direction*.27*(y-744)/540)
    if label.startswith('serrato'):
        return clamp(.5+(z-93)/343),clamp(.5+(y-788+.36*z)/580)
    return (x/425,y/1600)


def material(kind):
    mat=bpy.data.materials.get(kind)
    if mat:
        return mat
    mat=bpy.data.materials.new(kind)
    mat.diffuse_color=(*TINT[NAMES.index(kind)],1)
    nodes,links=mat.node_tree.nodes,mat.node_tree.links
    skin=nodes.get('Principled BSDF')
    skin.inputs['Base Color'].default_value=mat.diffuse_color
    skin.inputs['Roughness'].default_value=.314 if kind in SOFT else .53
    skin.inputs['Subsurface Weight'].default_value=.18 if kind in SOFT else .047
    skin.inputs['Subsurface Scale'].default_value=.002
    coords=nodes.new('ShaderNodeTexCoord')
    coords.location=(-970,210)
    noise=nodes.new('ShaderNodeTexNoise')
    noise.location=(-518,132)
    noise.inputs['Scale'].default_value=1 if kind in SOFT else 197.
    noise.inputs['Detail'].default_value=4.
    if kind in SOFT:
        mapping=nodes.new('ShaderNodeMapping')
        mapping.location=(-780,186)
        mapping.inputs['Scale'].default_value=(4.,192.,1.)
        links.new(coords.outputs['UV'],mapping.inputs['Vector'])
        links.new(mapping.outputs['Vector'],noise.inputs['Vector'])
    else:
        links.new(coords.outputs['Object'],noise.inputs['Vector'])
    bump=nodes.new('ShaderNodeBump')
    bump.location=(-199,134)
    bump.inputs['Distance'].default_value=.00052
    bump.inputs['Strength'].default_value=.42
    links.new(noise.outputs['Fac'],bump.inputs['Height'])
    links.new(bump.outputs['Normal'],skin.inputs['Normal'])
    return mat


def groups():
    for region in SPEC['focus']:
        parent=bpy.data.collections.new(region)
        bpy.context.scene.collection.children.link(parent)
        for role in ['skeleton','soft']:
            col=bpy.data.collections.new(region+'-'+role)
            parent.children.link(col)
            yield (region,role),col


def create(collection,name,kind,points,faces,target=None):
    assert kind in NAMES
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([blender(p) for p in points],[],faces)
    mesh.validate()
    mesh.update()
    ob=bpy.data.objects.new(name,mesh)
    ob['surface']=kind
    collection.objects.link(ob)
    if target and len(mesh.polygons)>target:
        # Preserve articulation and variation of cross-section. In particular,
        # don't replace adjacent ribs or the individual teeth by a single hull.
        mod=ob.modifiers.new('Reducción local','DECIMATE')
        mod.ratio=target/len(mesh.polygons)
        mod.use_collapse_triangulate=True
        dep=bpy.context.evaluated_depsgraph_get()
        reduced=bpy.data.meshes.new_from_object(ob.evaluated_get(dep))
        ob.modifiers.clear()
        ob.data=reduced
        bpy.data.meshes.remove(mesh)
        mesh=reduced
    bm=bmesh.new()
    bm.from_mesh(mesh)
    # Discard any vertices left unused by collapse.
    if target:
        unused=[v for v in bm.verts if not v.link_faces]
        if unused:
            bmesh.ops.delete(bm,geom=unused,context='VERTS')
        if len(bm.faces)>target*1.3:
            print('REVISAR',name,len(bm.verts),len(bm.faces),target,flush=True)
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    mesh.materials.append(material(kind))
    mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))
    return ob


def attributes(ob,uv,pivot):
    mesh=ob.data
    count=len(mesh.vertices)
    assert count==len(uv)==len(pivot),ob.name
    uvs=mesh.uv_layers.new(name='Fascículos')
    flat=[a for loop in mesh.loops for a in uv[loop.vertex_index]]
    uvs.data.foreach_set('uv',flat)
    for label,v in (('u',[p[0] for p in uv]),('v',[p[1] for p in uv]),('mandibula',pivot)):
        attr=mesh.attributes.new(label,'FLOAT','POINT')
        attr.data.foreach_set('value',v)


def prepare(z):
    cols=dict(groups())
    def emit(name,kind,points,faces,uv,pivot):
        ob=create(cols[('head','soft')],name,kind,points,faces)
        attributes(ob,uv,pivot)
    for region in SPEC['focus']:
        for label,kind,limit,ids in SPEC[region]:
            # The septum retreats with the superficial layers. Keeping
            # cartilage in the bone pass would fill the nasal aperture.
            tissue=kind in SOFT or region=='head' and kind=='cartilago'
            col=cols[(region,'soft' if tissue else 'skeleton')]
            for code in ids:
                points,faces=obj_data(z,code,region)
                name=label+' · FJ'+str(code)
                ob=create(col,name,kind,points,faces,limit)
                ob['BodyParts3D']='FJ'+str(code)
                uv=[velocity_uv(game(v.co),kind,label) for v in ob.data.vertices]
                jaw=1. if label in ['mandíbula','arcada inferior'] else 0.
                attributes(ob,uv,[jaw]*len(uv))
        print('REGISTRO',region,'listo',flush=True)
    faz.build(emit)
    return cols


def write_group(out,region,col):
    indices=[]
    vertices=[]
    faces=[]
    info=[]
    for part,ob in enumerate(col.objects):
        mesh=ob.data
        kind=NAMES.index(ob['surface'])
        base=len(vertices)
        for poly in mesh.polygons:
            f=tuple(base+i for i in poly.vertices)
            assert len(f)==3
            faces.append(f)
            indices.extend(f)
        specs=[mesh.attributes[k].data for k in ('u','v','mandibula')]
        for v in mesh.vertices:
            vertices.append(v.co.copy())
            info.append((v.normal.copy(),kind,*[q[v.index].value for q in specs],part))
    assert 64<len(vertices)<65535 and max(indices)<len(vertices),(len(vertices),len(indices),max(indices))
    bounds=SPEC['focus'][region]
    low=[min(game(p)[k] for p in vertices) for k in range(3)]
    high=[max(game(p)[k] for p in vertices) for k in range(3)]
    print(col.name,len(col.objects),'v',len(vertices),'t',len(faces),'box mm',
          [round(a,1) for a in low],[round(a,1) for a in high],flush=True)
    assert all(a<=x<=y<=b for a,x,y,b in zip(bounds['lo'],low,high,bounds['hi'])),col.name
    tree=BVHTree.FromPolygons(vertices,faces,all_triangles=True)
    # Low discrepancy cosine hemisphere. Bone must keep its own shadows
    # after the superficial layer dissolves, so bake the two groups apart.
    samples=[]
    for i in range(26):
        r=sqrt((i+.43)/26)
        a=i*2.39996322973
        samples.append((r*cos(a),r*sin(a),sqrt(1-r*r)))
    def ambient(p,n):
        bitangent=n.orthogonal().normalized()
        tangent=bitangent.cross(n)
        origin=p+n*.000145
        occluded=0.
        for x,y,z in samples:
            _,_,_,d=tree.ray_cast(origin,x*tangent+y*bitangent+z*n,.033)
            if d is not None:
                occluded+=clamp(1.-d/.04)**1.56
        return 1-.9*occluded/len(samples)
    out.write(struct.pack('<II',len(vertices),len(indices)))
    byte=lambda x:round(clamp(x)*255)
    for p,(n,kind,u,v,jaw,part) in zip(vertices,info):
        if n.length_squared<.6:
            n=V((0,-1,0))
        n.normalize()
        pos=game(p)
        assert all(isfinite(a) for a in [*pos,*n,u,v,jaw])
        ao=ambient(p,n)
        out.write(struct.pack('<3h3b7B',*(round(q*20) for q in pos),
                              round(n.x*127),round(n.z*127),round(-n.y*127),
                              kind,byte(u),byte(v),byte(jaw),byte(ao),part,0))
    out.write(struct.pack('<'+str(len(indices))+'H',*indices))
    return len(faces)


def main(args):
    parser=argparse.ArgumentParser()
    parser.add_argument('--atlas',type=Path)
    parser.add_argument('--blend',type=Path)
    parser.add_argument('--raw',type=Path,required=True)
    opt=parser.parse_args(args)
    if opt.atlas:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        with atlas(opt.atlas) as z:
            cols=prepare(z)
        s=bpy.context.scene
        s['Fuente']=SPEC['source']
        s['Créditos']=SPEC['credit']
        s['Licencia']=SPEC['license']
        s['Adaptación']=SPEC['version']
        s.unit_settings.system='METRIC'
        s.name='Pulso · Estudio de impacto'
        # Hide the default floor and arrange a useful initial view in Blender.
        for screen in bpy.data.screens:
            for area in screen.areas:
                if area.type=='VIEW_3D':
                    space=area.spaces.active
                    space.overlay.show_floor=False
                    space.shading.color_type='MATERIAL'
                    r=space.region_3d
                    r.view_location=(0,-.053,.92)
                    r.view_distance=1.625
                    r.view_rotation=(.705,.685,.131,.129)
                    r.view_perspective='ORTHO'
    else:
        cols={(r,k):bpy.data.collections[r+'-'+k] for r in SPEC['focus'] for k in ('skeleton','soft')}
    out=io.BytesIO()
    out.write(b'RXA2')
    for region,body in SPEC['focus'].items():
        total=sum(write_group(out,region,cols[(region,role)]) for role in ('skeleton','soft'))
        assert total<=body['maxTriangles'],(region,total)
    opt.raw.write_bytes(out.getvalue())
    if opt.blend:
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(opt.blend.resolve()),compress=True,check_existing=False)


if __name__=='__main__':
    main(sys.argv[sys.argv.index('--')+1:])
