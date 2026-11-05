"""Rebuild Manuel in his neutral bind pose for procedural acting.
The original animated asset remains the dance donor; source files are untouched.
"""
import bpy
from pathlib import Path
from mathutils import Matrix
ROOT = Path(__file__).resolve().parent.parent
source = ROOT / 'assets-source/expansion/manuel'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(source/'rp_manuel_animated_001_dancing.fbx'), use_anim=False)
arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
arm.data.pose_position = 'REST'
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in bpy.context.scene.objects:
    o.animation_data_clear()
for o in meshes:
    o.matrix_parent_inverse = Matrix.Identity(4)
    o.matrix_basis = Matrix.Identity(4)
    # A subdivision ahead of skinning improves shoulders, elbows and knees while
    # interpolating the artist's weights and retaining UVs and twist helpers.
    sub = o.modifiers.new('Performer surface refinement', 'SUBSURF')
    sub.levels = sub.render_levels = 1
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_move_up(modifier=sub.name)
    bpy.ops.object.modifier_apply(modifier=sub.name)
    for face in o.data.polygons:
        face.use_smooth = True
mat = bpy.data.materials.new('manuel_neutral_PBR')
mat.use_nodes = True
nodes, links = mat.node_tree.nodes, mat.node_tree.links
shader = nodes.get('Principled BSDF')
shader.inputs['Specular IOR Level'].default_value = .3
def texture(suffix, color=False):
    im = bpy.data.images.load(str(source/'tex'/('rp_manuel_animated_001_'+suffix+'.jpg')))
    im.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
    if max(im.size) > 2048:
        factor = 2048/max(im.size)
        im.scale(round(im.size[0]*factor), round(im.size[1]*factor))
    node = nodes.new('ShaderNodeTexImage')
    node.image = im
    return node
base = texture('dif', True)
links.new(base.outputs['Color'], shader.inputs['Base Color'])
normal = texture('norm')
nm = nodes.new('ShaderNodeNormalMap')
nm.inputs['Strength'].default_value = .5
links.new(normal.outputs['Color'], nm.inputs['Color'])
links.new(nm.outputs['Normal'], shader.inputs['Normal'])
gloss = texture('gloss')
inv = nodes.new('ShaderNodeMath')
inv.operation = 'SUBTRACT'
inv.inputs[0].default_value = 1
links.new(gloss.outputs['Color'], inv.inputs[1])
links.new(inv.outputs[0], shader.inputs['Roughness'])
for o in meshes:
    o.data.materials.clear()
    o.data.materials.append(mat)
bpy.context.view_layer.update()
points = [o.matrix_world@v.co for o in meshes for v in o.data.vertices]
low, high = min(p.z for p in points), max(p.z for p in points)
root = bpy.data.objects.new('Character', None)
bpy.context.collection.objects.link(root)
for o in list(bpy.context.scene.objects):
    if o != root and o.parent is None:
        o.parent = root
root.scale = (1.72/(high-low),)*3
root.location.z = -low*root.scale.z
root['sourceCharacter'] = 'rp_manuel_animated_001_dancing'
root['performerProfile'] = 'neutral-refined-pbr'
root['referenceHeight'] = 1.72
out = ROOT/'assets-source/performers/prepared/performer-manuel.glb'
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_animations=False,
    export_skins=True, export_extras=True, export_tangents=True, export_yup=True,
    export_cameras=False, export_lights=False)
print('Prepared neutral Manuel',len(arm.data.bones),'bones',sum(len(m.data.vertices) for m in meshes),'vertices')
