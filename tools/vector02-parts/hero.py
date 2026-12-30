"""Ajuste de las piezas de Vector en Blender para el encuadre de la portada.

Tras el montaje, en la escena temporal de exportación. Cada componente
sigue siendo una malla con profundidad, pivote local y normales partidas.
Las marcas son parejas de píxeles en la vista de taller (1600x900) y en
el arte original incluido en ve.html (1672x941).
"""
import bpy
import numpy as np
from math import atan
from mathutils import Matrix, Vector

helmet=[
 [951,263,985,290],[976,302,993,361],[994,337,1026,393],[1032,342,1061,370],
 [1033,374,1049,391],[1076,401,1072,419],[1085,419,1084,439],
 [1107,474,1103,501],[1176,467,1172,487],[1230,389,1220,392],
 [1186,229,1221,222],[1192,256,1203,262],[1192,294,1207,308],
 [1313,214,1360,225],[1251,176,1294,184],[1244,274,1250,278],
 [1469,117,1553,127],[1466,214,1535,226],[1413,293,1498,322],
 [1446,316,1525,346],[1407,369,1468,377],[1330,345,1360,364],
 [1040,95,1061,143],[1143,0,1158,72],[1267,-38,1283,23],
 [1370,-10,1452,-12],[1128,231,1137,228],[1296,33,1342,69]
]
mantle=[
 [887,889,786,944],[865,793,860,816],[905,704,959,717],
 [1018,599,1091,628],[1131,568,1213,604],[1190,595,1322,630],
 [1168,736,1378,741],[1330,646,1513,620],[1507,614,1672,540],
 [1422,876,1620,913],[1135,905,1318,910],[1280,780,1488,814],
 [1173,448,1149,466],[1340,356,1405,347],[1370,441,1382,445]
]
scarf=[
 [1089,546,1068,534],[1096,583,1064,610],[1198,474,1159,458],
 [1238,494,1229,480],[1340,422,1389,393],[1424,372,1489,360],
 [1190,559,1206,573],[1360,587,1422,531],[1433,599,1539,612],
 [1490,378,1539,362],[1570,564,1649,640],[1600,90,1676,5],
 [1561,174,1560,135],[1678,350,1740,349]
]


def turn(x, y, z):
    return Matrix.Rotation(y, 4, "Y") @ Matrix.Rotation(x, 4, "X") @ Matrix.Rotation(z, 4, "Z")


# Blender Z arriba, Three Y arriba. La pose coincide con la de portrait.js.
suit = Matrix.Translation((.248, -.150, 0)) @ turn(0, -1.927, .004)
neck = Matrix.Translation((0, .268, .022)) @ turn(.249, .778, -.003)
camera = turn(-atan(.021/1.6), 0, 0)
axes = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))


def sculpt(controls, xy):
    # Deformación de placa delgada. Mismos controles para el casco y la cara.
    pins = np.asarray(controls)
    a = pins[:, :2]/900
    b = pins[:, 2:]/(1672, 941)*(16/9, 1)
    def basis(points):
        d = points[:, None, :]-a[None, :, :]
        d = np.sum(d*d, axis=2)
        return np.column_stack((d*np.log(np.maximum(d, 1e-14)), np.ones(len(points)), points))
    n = len(a)
    system = np.zeros((n+3, n+3))
    system[:n] = basis(a)
    system[n:, :n] = system[:n, n:].T
    system[:n, :n] += .0016*np.eye(n)
    coef = np.linalg.solve(system, np.vstack((b, np.zeros((3, 2)))))
    return basis(xy) @ coef


def unit(a):
    lens = np.linalg.norm(a, axis=1, keepdims=True)
    assert lens.min() > 1e-14
    return a/lens


def surface(vertices, triangles):
    a, b, c = vertices[triangles].transpose(1, 0, 2)
    return unit(np.cross(b-a, c-a))


def fit(ob, controls):
    model = ob.data
    model.calc_loop_triangles()
    origin = np.asarray(ob.location, dtype=np.float32)
    source = np.array([v.co[:] for v in model.vertices])
    idx = np.array([t.vertices[:] for t in model.loop_triangles], dtype=int)
    weights = np.array([model.corner_normals[j].vector[:] for t in model.loop_triangles for j in t.loops])
    materials = [t.material_index for t in model.loop_triangles]
    matrix = np.array(camera @ suit @ (neck if controls is helmet else Matrix.Identity(4)) @ axes)
    forward = matrix[:3, :3]
    offset = matrix[:3, 3]
    shift,scale = (8/9, .5), (1/.48, -1/.48)
    # Conservar la simetría de las dos hemicarcasas y la línea media del
    # rostro. Sólo la tela y los mechones tienen caída asimétrica.
    guide = source.copy()
    mirror = controls is not scarf
    if mirror:
        guide[:,0] = np.abs(guide[:,0])
    view = guide @ forward.T + offset
    base = view[:, :2]*scale + shift
    view[:, :2] = (sculpt(controls, base) - shift)/scale
    verts = (view-offset) @ forward
    if mirror:
        verts[:,0] = guide[:,0]+(verts[:,0]-guide[:,0])*np.minimum(1,guide[:,0]/.067)
        verts[:,0] *= np.sign(source[:,0])
    ref = surface(source, idx)

    def packed():
        # Misma precisión local y mundial que al exportar desde la escena.
        raw = (verts.astype('f') + origin - origin).astype('d')
        return np.rint(raw*60000)/60000

    # En cierres largos y angostos, la curvatura del ajuste puede superar
    # el espesor de la placa. Conservar la orientación de los biseles.
    for step in range(120):
        tested = surface(packed(),idx)
        alignment = np.sum(ref*tested,axis=1)
        if alignment.min() >= .26:
            break
        for face in np.where(alignment < .26)[0]:
            row = idx[face]
            a,b,c = verts[row]
            n = ref[face]
            area = np.cross(b-a,c-a)
            # Distribuir la corrección del área proyectada entre los tres
            # vértices. El del medio recibe la mayor parte en cierres finos.
            grad = np.cross(np.array([b-c,c-a,a-b]),n)
            target = max(np.linalg.norm(area)*.57, np.linalg.norm(grad)*.000055)
            verts[row] += (target-area@n)*grad / np.sum(grad*grad)
    print("[fit]",ob.name,step,alignment.min(),idx[alignment.argmin()])
    assert alignment.min() >= .26, (ob.name,alignment.min())
    assert np.max(np.abs(verts)) < .546
    # No recalcular las diagonales de las placas cóncavas al cambiar la forma.
    mesh = bpy.data.meshes.new(ob.name+"_perfil")
    mesh.from_pydata(verts.tolist(), [], idx.tolist())
    for material in model.materials:
        mesh.materials.append(material)
    for poly, material in zip(mesh.polygons, materials):
        poly.material_index = material
        poly.use_smooth = True
    # Transportar las normales de esquina conservando los biseles originales.
    new = surface(verts, idx)
    axis = np.repeat(np.cross(ref, new), 3, axis=0)
    angle = np.repeat(np.sum(ref*new, axis=1), 3)[:, None]
    rot = np.cross(axis, weights)
    # Conservar las islas de suavizado. Las caras de un mismo bisel
    # comparten la media de sus normales transportadas tras el ajuste.
    key = np.column_stack((idx.ravel(),np.rint(127*weights))).astype('i')
    _,group = np.unique(key,axis=0,return_inverse=True)
    group = group.ravel()
    total = np.zeros((group.max()+1,3))
    np.add.at(total,group,weights+rot+np.cross(axis,rot)/(1+angle))
    mesh.normals_split_custom_set(unit(total)[group].tolist())
    mesh.update()
    ob.data = mesh
    print("[perfil]",ob.name,len(idx),"triángulos, alineación mínima",round(alignment.min(),4))


for key,controls in (("vhelm",helmet),("vface",helmet),("vchest",mantle),("vscarf",scarf)):
    fit(bpy.data.objects[key+"_assembly"], controls)
bpy.context.view_layer.update()
