"""Offline venue geometry review. Approximate lighting/sign fonts; shared crowd/props and game UI excluded."""
import bpy, json
from pathlib import Path
from mathutils import Matrix, Vector

root = Path(__file__).resolve().parent.parent
folder = root / 'assets-source/venues/preview/bills-smoke'
data = json.loads((folder / 'venue.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
materials = []
for source in data['materials']:
    mat = bpy.data.materials.new('Venue material')
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*source['color'], 1)
    shader.inputs['Roughness'].default_value = source['roughness']
    shader.inputs['Metallic'].default_value = source['metalness']
    shader.inputs['Alpha'].default_value = source['opacity']
    shader.inputs['Emission Color'].default_value = (*source['emissive'], 1)
    shader.inputs['Emission Strength'].default_value = source['emission']
    if source['texture']:
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(str(folder / source['texture']), check_existing=True)
        uv = nodes.new('ShaderNodeTexCoord')
        mapping = nodes.new('ShaderNodeVectorMath')
        mapping.operation = 'MULTIPLY'
        mapping.inputs[1].default_value = (*source['repeat'], 1)
        links.new(uv.outputs['UV'], mapping.inputs[0])
        links.new(mapping.outputs['Vector'], tex.inputs['Vector'])
        tint = nodes.new('ShaderNodeMixRGB')
        tint.blend_type = 'MULTIPLY'
        tint.inputs[0].default_value = 1
        tint.inputs[2].default_value = (*source['color'], 1)
        links.new(tex.outputs['Color'], tint.inputs[1])
        links.new(tint.outputs[0], shader.inputs['Base Color'])
    materials.append(mat)
for source in data['meshes']:
    mesh = bpy.data.meshes.new(source['name'])
    mesh.from_pydata([(v[0], -v[2], v[1]) for v in source['positions']], [], source['faces'])
    mesh.update()
    # Linked mesh instances retain the same transforms without duplicating tyre vertices.
    convert = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
    for values in source['transforms']:
        obj = bpy.data.objects.new(source['name'], mesh)
        bpy.context.collection.objects.link(obj)
        transform = Matrix([values[i::4] for i in range(4)])
        obj.matrix_world = convert @ transform @ convert.inverted()
    for index in source['materials']:
        mesh.materials.append(materials[index])
    uv = mesh.uv_layers.new(name='UVMap')
    for polygon in mesh.polygons:
        for loop in polygon.loop_indices:
            uv.data[loop].uv = source['uvs'][mesh.loops[loop].vertex_index]
    for group in source['groups']:
        for i in range(group['start']//3, (group['start']+group['count'])//3):
            mesh.polygons[i].material_index = group['materialIndex']
for source in data.get('lines', []):
    curve = bpy.data.curves.new(source['name'], type='CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = 1
    curve.bevel_depth = .012
    curve.bevel_resolution = 0
    for i in range(0, len(source['positions']), 2):
        spline = curve.splines.new('POLY')
        spline.points.add(1)
        for j in range(2):
            v = source['positions'][i+j]
            spline.points[j].co = (v[0], -v[2], v[1], 1)
    curve.materials.append(materials[source['material']])
    obj = bpy.data.objects.new(source['name'], curve)
    bpy.context.collection.objects.link(obj)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 12
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1440, 900
scene.render.resolution_percentage = 100
world = bpy.data.worlds.new('Approximate warm daylight')
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (.65, .73, .85, 1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value = .5
scene.world = world
bpy.ops.object.light_add(type='SUN', location=(-35, -28, 16))
sun = bpy.context.object
sun.rotation_euler = (-sun.location).to_track_quat('-Z', 'Y').to_euler()
sun.data.energy = 3.5
sun.data.color = (1, .83, .63)
sun.data.angle = .08
bpy.ops.object.camera_add()
camera = bpy.context.object
camera.location = (144, -175, 142)
camera.rotation_euler = (Vector((0, 12, 2))-camera.location).to_track_quat('-Z', 'Y').to_euler()
camera.data.lens = 39
camera.data.clip_end = 1500
scene.camera = camera
scene.render.filepath = str(folder / 'bills-smoke.png')
bpy.ops.render.render(write_still=True)
