"""Offline render of the final decoded Three.js vertices; not browser verification."""
import bpy, json, sys
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parent.parent
kind = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'cast'
folder = root / 'assets-source/characters/preview' / kind
data = json.loads((folder / f'{kind}.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
materials = []
for m in data['materials']:
    mat = bpy.data.materials.new(m['name'])
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*m['color'], 1)
    shader.inputs['Roughness'].default_value = m['roughness']
    shader.inputs['Metallic'].default_value = m['metalness']
    shader.inputs['Alpha'].default_value = m['opacity']
    if m['texture']:
        tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(str(folder / m['texture']), check_existing=True)
        mat.node_tree.links.new(tex.outputs['Color'], shader.inputs['Base Color'])
        if m['alphaTest']:
            cut = mat.node_tree.nodes.new('ShaderNodeMath')
            cut.operation = 'GREATER_THAN'
            cut.inputs[1].default_value = m['alphaTest']
            mat.node_tree.links.new(tex.outputs['Alpha'], cut.inputs[0])
            mat.node_tree.links.new(cut.outputs[0], shader.inputs['Alpha'])
    if m.get('normal'):
        tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(str(folder / m['normal']), check_existing=True)
        tex.image.colorspace_settings.name = 'Non-Color'
        normal = mat.node_tree.nodes.new('ShaderNodeNormalMap')
        normal.inputs['Strength'].default_value = (m.get('normalScale') or [1])[0]
        mat.node_tree.links.new(tex.outputs['Color'], normal.inputs['Color'])
        mat.node_tree.links.new(normal.outputs['Normal'], shader.inputs['Normal'])
    if m.get('roughnessMap'):
        tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(str(folder / m['roughnessMap']), check_existing=True)
        tex.image.colorspace_settings.name = 'Non-Color'
        split = mat.node_tree.nodes.new('ShaderNodeSeparateColor')
        mat.node_tree.links.new(tex.outputs['Color'], split.inputs['Color'])
        mat.node_tree.links.new(split.outputs['Green'], shader.inputs['Roughness'])
    materials.append(mat)
for source in data['meshes']:
    mesh = bpy.data.meshes.new(source['name'])
    mesh.from_pydata([(v[0], -v[2], v[1]) for v in source['positions']], [], source['faces'])
    mesh.update()
    obj = bpy.data.objects.new(source['name'], mesh)
    bpy.context.collection.objects.link(obj)
    for i in source['materials']:
        mesh.materials.append(materials[i])
    uv = mesh.uv_layers.new(name='UVMap')
    for polygon in mesh.polygons:
        polygon.use_smooth = True
        for loop in polygon.loop_indices:
            uv.data[loop].uv = source['uvs'][mesh.loops[loop].vertex_index]
    for group in source['groups']:
        for i in range(group['start']//3, (group['start']+group['count'])//3):
            mesh.polygons[i].material_index = group['materialIndex']
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 16
scene.cycles.use_denoising = True
scene.render.resolution_x = 1440 if kind == 'cast' else 1000
scene.render.resolution_y = 600 if kind == 'cast' else 800
scene.render.resolution_percentage = 100
world = bpy.data.worlds.new('Preview environment')
world.use_nodes = True
env = world.node_tree.nodes.new('ShaderNodeTexEnvironment')
env.image = bpy.data.images.load(str(root/'public/assets/surfaces/afternoon.hdr'))
world.node_tree.links.new(env.outputs['Color'], world.node_tree.nodes['Background'].inputs['Color'])
world.node_tree.nodes['Background'].inputs['Strength'].default_value = .65
scene.world = world
bpy.ops.mesh.primitive_plane_add(size=200)
floor = bpy.context.object
floor.location.z = -.006
mat = bpy.data.materials.new('Preview floor')
mat.diffuse_color = (.10,.12,.13,1)
floor.data.materials.append(mat)
bpy.ops.object.light_add(type='AREA', location=(1,-3,6))
bpy.context.object.data.energy = 600
bpy.context.object.data.size = 5
bpy.ops.object.camera_add()
camera = bpy.context.object
if data.get('camera'):
    p, t = data['camera']['position'], data['camera']['target']
    camera.location = (p[0], -p[2], p[1])
    target = (t[0], -t[2], t[1])
    camera.data.lens = 48
elif kind == 'cast':
    camera.location = (0,-11,3)
    target = (0,0,.95)
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = 10.3
elif kind.startswith(('crew', 'fall')):
    camera.location = (4,-7,3.6)
    target = (0,-.5,.8)
    camera.data.lens = 42
elif kind.startswith('friend'):
    camera.location = (-8,-6,4)
    target = (-2,0,.85)
    camera.data.lens = 42
else:
    camera.location = (3.8,-3.5,2.3)
    target = (.3,0,.85)
    camera.data.lens = 48
camera.rotation_euler = (Vector(target)-camera.location).to_track_quat('-Z','Y').to_euler()
scene.camera = camera
scene.render.filepath = str(folder / f'{kind}.png')
bpy.ops.render.render(write_still=True)
